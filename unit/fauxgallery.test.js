// Unit tests for Fauxgallery: the three scoring functions, the stroke sanitiser
// (the only place untrusted pixel data enters the host), and the prompt bank.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROOT, 'fauxgallery.html'), 'utf8');

// ── pull the real source out of the page, so the tests cannot drift from it ──
function grab(name, env) {
    const start = HTML.indexOf('function ' + name + '(');
    assert.ok(start >= 0, `could not find ${name} in fauxgallery.html`);
    let i = HTML.indexOf('{', start), depth = 0;
    for (; i < HTML.length; i++) {
        if (HTML[i] === '{') depth++;
        else if (HTML[i] === '}') { depth--; if (depth === 0) break; }
    }
    const src = HTML.slice(start, i + 1) + `\nreturn ${name};`;
    const keys = Object.keys(env || {});
    return new Function(...keys, src)(...keys.map(k => env[k]));
}

const CV = HTML.match(/const CV_W = (\d+), CV_H = (\d+);/);
assert.ok(CV, 'could not read the canvas space');
const CV_W = Number(CV[1]), CV_H = Number(CV[2]);
const PENS = (() => {
    const m = HTML.match(/const PENS = \[([^\]]+)\]/);
    assert.ok(m, 'could not read PENS');
    return m[1].split(',').map(s => s.trim().replace(/^'|'$/g, ''));
})();

// the three scorers close over their rate constants, so read those from the page too
const RATES = (() => {
    const m = HTML.match(/const TRUTH_PTS = (\d+), LIE_PER_VOTE = (\d+), ART_PER_VOTE = (\d+);/);
    assert.ok(m, 'could not read the scoring rates');
    return { TRUTH_PTS: Number(m[1]), LIE_PER_VOTE: Number(m[2]), ART_PER_VOTE: Number(m[3]) };
})();
const truthPoints = grab('truthPoints', RATES);
const liePoints = grab('liePoints', RATES);
const artistPoints = grab('artistPoints', RATES);
// sanitizeStrokes closes over PENS and CV_* — hand it the same values the page has
const sanitise = raw => {
    const fn = new Function('PENS', 'CV_W', 'CV_H',
        HTML.slice(HTML.indexOf('function sanitizeStrokes('),
            HTML.indexOf('function drawStrokes(')) + '\nreturn sanitizeStrokes;')(PENS, CV_W, CV_H);
    return fn(raw);
};

const PROMPTS = [...HTML.matchAll(/\{ p: '([^']+)',\s*cat: '([^']+)',\s*date: '([^']+)',\s*med: '([^']+)' \}/g)]
    .map(m => ({ p: m[1], cat: m[2], date: m[3], med: m[4] }));

test('the page really has a canvas space and a pen list to sanitise against', () => {
    assert.strictEqual(CV_W, 1000);
    assert.strictEqual(CV_H, 750);
    assert.ok(PENS.length >= 4, 'expected several pens');
});

// ── scoring ──────────────────────────────────────────────────────────────────
test('finding the real entry pays a flat 100', () => {
    assert.strictEqual(truthPoints(), 100);
});

test('a lie pays per fool, and zero votes pays nothing', () => {
    assert.strictEqual(liePoints(0), 0);
    assert.strictEqual(liePoints(1), 60);
    assert.strictEqual(liePoints(3), 180);
});

test('the artist is paid for confusion, at a lower rate than the liar', () => {
    assert.strictEqual(artistPoints(0), 0);
    assert.strictEqual(artistPoints(3), 120);
    assert.ok(artistPoints(2) < liePoints(2),
        'drawing something confusing should be worth less than writing the line that fooled them');
});

test('scoring rejects junk rather than producing NaN', () => {
    for (const bad of [undefined, null, NaN, -1, 'two', {}, []]) {
        assert.strictEqual(liePoints(bad), 0, `liePoints(${String(bad)})`);
        assert.strictEqual(artistPoints(bad), 0, `artistPoints(${String(bad)})`);
    }
    // floors rather than rounds, so a fractional vote can never inflate the payout
    assert.strictEqual(liePoints(2.9), 120);
});

test('a full exhibit can pay the liar and the artist independently', () => {
    // 3 voters, one lie gets 2 of them, the truth catches the third
    const liar = liePoints(2) + truthPoints();     // they also voted correctly
    const artist = artistPoints(2);
    assert.strictEqual(liar, 220);
    assert.strictEqual(artist, 80);
});

// ── the stroke sanitiser (untrusted input from phones) ───────────────────────
test('a well-formed drawing survives untouched', () => {
    const raw = [{ c: 2, p: [10, 20, 30, 40] }, { c: -1, p: [5, 6] }];
    assert.deepStrictEqual(sanitise(raw), raw);
});

test('coordinates are clamped into the canvas, not merely rounded', () => {
    const out = sanitise([{ c: 0, p: [-500, 99999, 500, 375] }]);
    assert.deepStrictEqual(out[0].p, [0, CV_H, 500, 375]);
});

test('a bad pen index falls back to ink instead of breaking the painter', () => {
    const out = sanitise([{ c: 99, p: [1, 1] }, { c: -7, p: [2, 2] }, { c: 1.5, p: [3, 3] }]);
    assert.deepStrictEqual(out.map(s => s.c), [0, 0, 0]);
});

test('the eraser index survives, because it is meaningful', () => {
    const out = sanitise([{ c: -1, p: [10, 10, 20, 20] }]);
    assert.strictEqual(out[0].c, -1);
});

test('nonsense strokes are dropped, not thrown', () => {
    assert.deepStrictEqual(sanitise('nope'), []);
    assert.deepStrictEqual(sanitise(null), []);
    assert.deepStrictEqual(sanitise([null, {}, { p: 'x' }, { p: [] }, { p: [1] }]), []);
});

test('stroke count and total points are capped, so one phone cannot flood the host', () => {
    const many = Array.from({ length: 400 }, () => ({ c: 0, p: [1, 1, 2, 2] }));
    const capped = sanitise(many);
    assert.ok(capped.length <= 220, `expected <=220 strokes, got ${capped.length}`);

    const huge = [{ c: 0, p: Array.from({ length: 20000 }, (_, i) => i % CV_W) }];
    const clamped = sanitise(huge);
    const pts = clamped.reduce((s, st) => s + st.p.length / 2, 0);
    assert.ok(pts <= 4200, `expected <=4200 points, got ${pts}`);
    assert.ok(clamped[0].p.length % 2 === 0, 'an odd coordinate list must be trimmed to whole points');
});

test('a single-point stroke is padded so the painter always draws something', () => {
    // sanitizeStrokes keeps it (2 numbers = 1 point); drawStrokes is what pads the dot
    const out = sanitise([{ c: 0, p: [42, 43] }]);
    assert.deepStrictEqual(out[0].p, [42, 43]);
});

// ── the casing tell ──────────────────────────────────────────────────────────
const capTitle = (() => {
    const start = HTML.indexOf('function capTitle(');
    assert.ok(start >= 0, 'capTitle is missing');
    const end = HTML.indexOf('\n}', start);
    return new Function(HTML.slice(start, end + 2) + '\nreturn capTitle;')();
})();

test('the catalogue title is capitalised for display, so casing carries no information', () => {
    // playtest bug: the bank is lower case, so the real entry was the only lower-case line on
    // a wall of capitalised lies — readable straight off the board
    assert.strictEqual(capTitle('a cow on a trampoline'), 'A cow on a trampoline');
    assert.strictEqual(capTitle('an owl in a hurry'), 'An owl in a hurry');
    assert.strictEqual(capTitle(''), '');
    assert.strictEqual(capTitle(null), '');
    // an already-capitalised or non-letter start is left exactly as it was
    assert.strictEqual(capTitle('The Queue'), 'The Queue');
    assert.strictEqual(capTitle('2 crabs arguing'), '2 crabs arguing');
});

test('the wall and the reveal both use the capitalised title', () => {
    const uses = (HTML.match(/capTitle\(pr\.p\)/g) || []).length;
    assert.strictEqual(uses, 2, 'the vote wall and the reveal must agree, or the casing changes mid-game');
});

// ── the prompt bank ──────────────────────────────────────────────────────────
test('the prompt bank is big enough that a session does not repeat itself', () => {
    assert.ok(PROMPTS.length >= 36, `expected a wide bank, got ${PROMPTS.length}`);
});

test('no prompt appears twice', () => {
    const seen = new Set(PROMPTS.map(p => p.p));
    assert.strictEqual(seen.size, PROMPTS.length);
});

test('every prompt is short enough to read on a phone and draw in two minutes', () => {
    for (const p of PROMPTS) {
        assert.ok(p.p.length <= 48, `too long: ${p.p}`);
        assert.ok(p.p.trim() === p.p, `stray whitespace: "${p.p}"`);
        // one subject, one impossible verb — no scene-setting
        assert.ok(!/,/.test(p.p), `prompts are one clause, not a scene: ${p.p}`);
    }
});

test('every prompt carries a catalogue label, date and medium', () => {
    for (const p of PROMPTS) {
        assert.match(p.cat, /^Catalogue No\. \d+$/, `bad catalogue number: ${p.cat}`);
        assert.match(p.date, /^\d{4}$/, `bad date: ${p.date}`);
        assert.ok(p.med.length >= 6, `bad medium: ${p.med}`);
    }
});

test('catalogue numbers are unique — the wall must not hang two No. 44s', () => {
    const nums = PROMPTS.map(p => p.cat);
    assert.strictEqual(new Set(nums).size, nums.length);
});

test('the label never gives away the title', () => {
    // the whole game rests on the prompt being secret until the reveal
    for (const p of PROMPTS) {
        assert.ok(!p.cat.includes(p.p) && !p.med.includes(p.p) && !p.date.includes(p.p),
            `the label leaks the prompt: ${p.p}`);
    }
});

test('fauxgallery links the shared scripts with the current cache-busting token', () => {
    const record = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'shared-token.json'), 'utf8'));
    const used = [...HTML.matchAll(/src="(common|fx|ambient|p2p)\.js\?v=([^"]+)"/g)].map(m => m[2]);
    assert.strictEqual(used.length, 4, 'expected all four shared scripts to be loaded');
    for (const v of used) {
        assert.strictEqual(v, record.token,
            `fauxgallery.html is stamped ${v} but shared-token.json says ${record.token} — run: node scripts/stamp-shared-token.js`);
    }
});

test('the game keeps to its own storage keys and prefixes', () => {
    assert.ok(HTML.includes("const PFX = 'FGAL-'"), 'room prefix changed');
    assert.ok(HTML.includes("localStorage.getItem('fgl-music')"), 'music preference key changed');
    // one audio profile only: ambient.js. Loading audio.js as well would redefine ac()/tone().
    assert.ok(!/src="audio\.js/.test(HTML), 'fauxgallery must not also load audio.js');
});

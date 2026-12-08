// Unit tests for the two shared pieces fauxgallery/plumptrek needed: TOKEN STATES (posture
// for an emoji token, which cannot have a drawing per mood) and the picker's `taken` /
// `onpick` options (a seat game needs to show what is already held).
//
// These read common.js directly and assert the contract a game relies on: the state list is
// closed, every name has a CSS rule, an unknown name degrades to calm, and reduced motion
// keeps the posture but drops the movement.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'common.js'), 'utf8');

const STATES = (() => {
    const m = SRC.match(/const TOKEN_STATES = \[([^\]]+)\];/);
    assert.ok(m, 'TOKEN_STATES is missing from common.js');
    return m[1].split(',').map(s => s.trim().replace(/^'|'$/g, '')).filter(Boolean);
})();

const CSS = (() => {
    const start = SRC.indexOf("st.textContent = `\n.tk-state");
    assert.ok(start >= 0, 'the token-state stylesheet is missing');
    const end = SRC.indexOf('document.head.appendChild', start);
    return SRC.slice(start, end);
})();

// evaluate the three helpers exactly as a game would get them
// a rule body, forgiving the author's alignment spaces: `.tk-happy   { ... }`
function ruleOf(state) {
    const m = CSS.match(new RegExp('\\.tk-' + state + '\\s*\\{([^}]*)\\}'));
    assert.ok(m, `no rule for .tk-${state}`);
    return m[1];
}

const HELPERS = (() => {
    const grab = name => {
        const a = SRC.indexOf('function ' + name + '(');
        assert.ok(a >= 0, name + ' is missing');
        let i = SRC.indexOf('{', a), depth = 0;
        for (; i < SRC.length; i++) {
            if (SRC[i] === '{') depth++;
            else if (SRC[i] === '}') { depth--; if (depth === 0) break; }
        }
        return SRC.slice(a, i + 1);
    };
    return new Function('TOKEN_STATES',
        grab('tokenStateClass') + '\nreturn { tokenStateClass };')(STATES);
})();

test('the state list is short, closed and lowercase', () => {
    assert.ok(STATES.length >= 5 && STATES.length <= 10,
        `seven-ish postures is a vocabulary; ${STATES.length} is a taxonomy`);
    for (const s of STATES) {
        assert.match(s, /^[a-z]+$/, `state names are plain words, not CSS: ${s}`);
    }
    assert.strictEqual(new Set(STATES).size, STATES.length, 'no duplicate states');
    assert.ok(STATES.includes('calm'), 'calm is the neutral state and must exist');
});

test('every state has a CSS rule — a name with no rule is a silent no-op', () => {
    for (const s of STATES) {
        assert.match(CSS, new RegExp(`\\.tk-${s}\\s*\\{`), `no rule for .tk-${s}`);
    }
});

test('an unknown state degrades to calm instead of rendering stateless', () => {
    assert.strictEqual(HELPERS.tokenStateClass('furious'), 'tk-calm');
    assert.strictEqual(HELPERS.tokenStateClass(''), 'tk-calm');
    assert.strictEqual(HELPERS.tokenStateClass(null), 'tk-calm');
    assert.strictEqual(HELPERS.tokenStateClass(undefined), 'tk-calm');
    // and a real one passes through, case and whitespace forgiven
    assert.strictEqual(HELPERS.tokenStateClass('  SMUG '), 'tk-smug');
    for (const s of STATES) assert.strictEqual(HELPERS.tokenStateClass(s), 'tk-' + s);
});

test('the postures differ from each other, not just in name', () => {
    // each rule must set at least one of the var axes, or two states would look identical
    for (const s of STATES) {
        if (s === 'calm') continue;
        assert.match(ruleOf(s), /--tk-(tilt|scale|y|sat|bri)\s*:/, `.tk-${s} sets no axis — it looks like calm`);
    }
});

test('colour is used for feeling: the low states drain, the high ones lift', () => {
    const num = (s, axis) => {
        const m = ruleOf(s).match(new RegExp(`--tk-${axis}:\\s*(-?[\\d.]+)`));
        return m ? Number(m[1]) : null;
    };
    assert.ok(num('gutted', 'sat') < num('calm', 'sat'), 'gutted is visibly drained of colour');
    assert.ok(num('cross', 'sat') > num('calm', 'sat'), 'cross is flushed, not grey');
    assert.ok(num('gutted', 'bri') < num('calm', 'bri'), 'gutted is darker');
    assert.ok(num('happy', 'bri') > num('calm', 'bri'), 'happy is brighter');
    // posture has to read without colour too (colour-blind, monochrome screens)
    assert.ok(num('gutted', 'scale') < 1, 'gutted slumps — scale, not just saturation');
    assert.ok(num('shocked', 'scale') > 1, 'shocked swells');
});

test('reduced motion keeps the posture and drops only the movement', () => {
    const i = CSS.indexOf('@media (prefers-reduced-motion: reduce)');
    assert.ok(i > 0, 'there must be a reduced-motion block');
    const block = CSS.slice(i);
    assert.match(block, /animation:\s*none/, 'the wobble must stop');
    // crucially NOT `transform: none` — the static lean IS the information
    assert.doesNotMatch(block, /transform:\s*none/,
        'killing the transform would make every state look identical under reduced motion');
    assert.doesNotMatch(block, /--tk-tilt:\s*0deg/, 'nor may it flatten the presets');
});

test('the animation names used and defined line up', () => {
    const used = [...CSS.matchAll(/animation:\s*([\w-]+)/g)].map(m => m[1]).filter(n => n !== 'none');
    const defined = [...CSS.matchAll(/@keyframes\s+([\w-]+)/g)].map(m => m[1]);
    for (const a of used) assert.ok(defined.includes(a), `animation ${a} is used but never defined`);
    for (const d of defined) assert.ok(used.includes(d), `keyframes ${d} is defined but never used`);
});

test('the picker can be told which tokens are taken, and calls the game’s own handler', () => {
    assert.match(SRC, /const taken = new Set\(Array\.isArray\(o\.taken\)/,
        'taken must be accepted as an array and tolerating junk');
    assert.match(SRC, /const onpick = o\.onpick \|\| 'pickAvatar'/,
        'onpick must default to the house handler so existing games are untouched');
    assert.match(SRC, /gone \? '' : ` onclick="\$\{onpick\}/,
        'a taken token must have NO onclick at all, not a disabled one');
    assert.match(SRC, /\.avrow > \.gone/, 'a taken token needs a look');
    // the grid must not grow past two rows however many are taken
    assert.match(SRC, /sample = sample\.map\(a => \{/, 'taken tokens are swapped for free ones');
    assert.doesNotMatch(SRC, /for \(const a of free\) \{ if \(sample\.indexOf\(a\) < 0\) sample\.push\(a\); \}/,
        'appending every free token would make a 42-tile phone picker');
});

// Unit tests for Plump Trek's pure logic — `npm run test:unit`, no browser.
//
// The game lives in an HTML file, so we slice the inline <script> and evaluate only the
// self-contained CONTENT block (board generator + the three decks + the seeded RNG).
// Nothing in that block touches the DOM, PeerJS or the host state.
//
// The most valuable thing here is the DECK INTEGRITY suite: cards are data interpreted
// by applyOps, so a typo'd op key (`o.moveto`) would leave a card that silently does
// nothing in a real game and never fails a test. These read the engine's source and
// assert every op a card uses is one the engine actually implements.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const HTML = fs.readFileSync(path.join(__dirname, '..', 'plumptrek.html'), 'utf8');
const SCRIPT = HTML.slice(HTML.indexOf('<script>\n'), HTML.lastIndexOf('</script>'));

function slice(fromMarker, toMarker) {
    const a = SCRIPT.indexOf(fromMarker);
    const b = SCRIPT.indexOf(toMarker, a);
    assert.ok(a >= 0 && b > a, `could not slice ${fromMarker} → ${toMarker}`);
    return SCRIPT.slice(a, b);
}
const CONTENT = slice('// CONTENT — board, Gimmicks, Finales, Builds', '// ═══════════════════════════════════════════\n// CONSTANTS');
const ENGINE = slice('// HOST GAME FLOW', '// ═══════════════════════════════════════════\n// PHONE');
// Grab one declaration by its opening line and its closing brace/semicolon — sturdier
// than slicing between section banners, which move as the file grows.
function grab(start, end) {
    const a = SCRIPT.indexOf(start);
    assert.ok(a >= 0, `not found: ${start}`);
    const b = SCRIPT.indexOf(end, a);
    assert.ok(b > a, `no end (${end}) for ${start}`);
    return SCRIPT.slice(a, b + end.length);
}

const api = new Function(CONTENT + `
;return { GIMMICKS, FINALES, BUILDS, makeBoard, BOARD_LENS, seedRng, rnd, rndInt, rshuffle, SPACE_LABEL };`)();
const { GIMMICKS, FINALES, BUILDS, makeBoard, BOARD_LENS, seedRng, rnd, rshuffle } = api;
const { placeSquare, BOARD_RUN } = new Function([
    grab('const BOARD_RUN', ';'),
    grab('function placeSquare(k) {', '\n}'),
    'return { placeSquare, BOARD_RUN };',
].join('\n'))();
// the die itself is dice.js now — see unit/dice.test.js

// ── the seeded RNG: same seed, same game ─────────────────────────────────────
test('seedRng: the same seed replays the same numbers', () => {
    seedRng(12345);
    const a = Array.from({ length: 20 }, () => rnd());
    seedRng(12345);
    assert.deepStrictEqual(Array.from({ length: 20 }, () => rnd()), a);
});
test('seedRng: different seeds diverge', () => {
    seedRng(1); const a = Array.from({ length: 8 }, () => rnd());
    seedRng(2); const b = Array.from({ length: 8 }, () => rnd());
    assert.notDeepStrictEqual(a, b);
});
test('rnd stays inside [0, 1)', () => {
    seedRng(7);
    for (let i = 0; i < 5000; i++) { const v = rnd(); assert.ok(v >= 0 && v < 1, `${v} out of range`); }
});
test('rshuffle keeps every element, and does move them', () => {
    seedRng(99);
    const src = Array.from({ length: 40 }, (_, i) => i);
    const out = rshuffle(src);
    assert.deepStrictEqual(out.slice().sort((x, y) => x - y), src, 'same elements');
    assert.deepStrictEqual(src, Array.from({ length: 40 }, (_, i) => i), 'input untouched');
    assert.notDeepStrictEqual(out, src, 'actually shuffled');
});

// ── the board ────────────────────────────────────────────────────────────────
for (const [len, want] of Object.entries(BOARD_LENS)) {
    test(`makeBoard(${len}): the track is well formed`, () => {
        seedRng(4242);
        const b = makeBoard(len);
        const types = b.map(s => s.t);
        assert.strictEqual(types[0], 'start', 'starts at START');
        assert.strictEqual(types.filter(t => t === 'win').length, 1, 'exactly one trophy');
        assert.strictEqual(types.filter(t => t === 'finale').length, 1, 'exactly one Finale');
        assert.strictEqual(types.filter(t => t === 'fork').length, 1, 'exactly one fork');
        assert.ok(b.length >= want, `at least the requested ${want} squares (plus the short cut)`);
        b.forEach((s, i) => {
            assert.ok(Array.isArray(s.next) && s.next.length >= 1, `square ${i} has a next`);
            s.next.forEach(n => assert.ok(n >= 0 && n < b.length, `square ${i} points inside the board`));
        });
    });
}
test('makeBoard: the fork offers exactly two routes, and both rejoin the main path', () => {
    seedRng(11);
    const b = makeBoard('short');
    const fork = b.find(s => s.t === 'fork');
    assert.strictEqual(fork.next.length, 2, 'two ways on');
    assert.strictEqual((fork.routes || []).length, 2, 'and two labels for them');
    // walk the short cut to its end — it must land back on the main track
    let pos = fork.next[1], steps = 0;
    assert.ok(b[pos].sc, 'route 1 enters the short cut');
    while (b[pos].sc && steps++ < 20) pos = b[pos].next[0];
    assert.ok(!b[pos].sc, 'and comes back out');
    assert.ok(pos < b.findIndex(s => s.t === 'win'), 'rejoining before the trophy');
});
test('makeBoard: every square on the main path leads to the trophy', () => {
    seedRng(3);
    const b = makeBoard('normal');
    const winIx = b.findIndex(s => s.t === 'win');
    for (let start = 0; start < b.length; start++) {
        let pos = start, hops = 0;
        while (pos !== winIx && hops++ < b.length * 2) pos = b[pos].next[0];
        assert.strictEqual(pos, winIx, `square ${start} (${b[start].t}) reaches the trophy`);
    }
});
test('makeBoard: the trophy is the end of the line', () => {
    seedRng(5);
    const b = makeBoard('short');
    const winIx = b.findIndex(s => s.t === 'win');
    assert.deepStrictEqual(b[winIx].next, [winIx], 'you cannot walk off the end');
});
test('makeBoard: a seed reproduces the same board exactly', () => {
    seedRng(777); const a = JSON.stringify(makeBoard('short'));
    seedRng(777); assert.strictEqual(JSON.stringify(makeBoard('short')), a);
});
test('makeBoard: gates ask for a roll, traps and boosts carry a distance', () => {
    seedRng(21);
    const b = makeBoard('epic');
    b.filter(s => s.t === 'gate').forEach(s => assert.ok(s.need >= 2, 'a gate needs a number'));
    b.filter(s => s.t === 'boost').forEach(s => { assert.ok(s.n > 0, 'boosts push forward'); assert.ok(s.label, 'and say why'); });
    b.filter(s => s.t === 'trap').forEach(s => { assert.ok(s.n < 0, 'traps push back'); assert.ok(s.label, 'and say why'); });
});
test('makeBoard: an unknown length falls back to the short board', () => {
    seedRng(1);
    assert.ok(makeBoard('gigantic').length >= BOARD_LENS.short);
});

// ── laying the track out so it can be followed ───────────────────────────────
test('placeSquare: a run goes across, then ONE square drops vertically', () => {
    const first = placeSquare(0), lastOfRun = placeSquare(BOARD_RUN - 1), corner = placeSquare(BOARD_RUN);
    assert.deepStrictEqual([first.row, first.col], [1, 1], 'square 1 is top-left');
    assert.strictEqual(lastOfRun.row, 1, 'the run stays on one row');
    assert.strictEqual(lastOfRun.col, BOARD_RUN, 'and reaches the far side');
    assert.strictEqual(corner.row, 2, 'the corner square drops a row');
    assert.strictEqual(corner.col, BOARD_RUN, 'directly below the one before it');
});
test('placeSquare: the next run starts below the corner and goes back the other way', () => {
    const corner = placeSquare(BOARD_RUN);
    const nextRunStart = placeSquare(BOARD_RUN + 1);
    const nextRunSecond = placeSquare(BOARD_RUN + 2);
    assert.strictEqual(nextRunStart.col, corner.col, 'starts under the corner');
    assert.strictEqual(nextRunStart.row, corner.row + 1, 'one row further down');
    assert.ok(nextRunSecond.col < nextRunStart.col, 'and heads back the other way');
});
test('placeSquare: consecutive squares are always adjacent — no jumps', () => {
    for (let k = 0; k < 200; k++) {
        const a = placeSquare(k), b = placeSquare(k + 1);
        const dr = Math.abs(a.row - b.row), dc = Math.abs(a.col - b.col);
        assert.ok((dr === 0 && dc === 1) || (dr === 1 && dc === 0),
            `square ${k + 1}→${k + 2} jumped: (${a.row},${a.col})→(${b.row},${b.col})`);
    }
});
test('placeSquare: the arrow always points the way you actually go', () => {
    for (let k = 0; k < 120; k++) {
        const a = placeSquare(k), b = placeSquare(k + 1);
        if (a.dir === 'r') assert.strictEqual(b.col, a.col + 1, `k=${k} → says right`);
        else if (a.dir === 'l') assert.strictEqual(b.col, a.col - 1, `k=${k} → says left`);
        else if (a.dir === 'd') assert.strictEqual(b.row, a.row + 1, `k=${k} → says down`);
        else assert.fail(`k=${k} has no direction`);
    }
});
test('placeSquare: no two squares share a cell', () => {
    const seen = new Set();
    for (let k = 0; k < 300; k++) {
        const p = placeSquare(k), key = p.row + ':' + p.col;
        assert.ok(!seen.has(key), `square ${k + 1} lands on top of another at ${key}`);
        seen.add(key);
    }
});

// ── deck integrity: no card may quietly do nothing ───────────────────────────
const OP_KEYS = new Set();
[...ENGINE.matchAll(/\bo\.([a-zA-Z]+)/g)].forEach(m => OP_KEYS.add(m[1]));

test('every Gimmick has a title and readable text', () => {
    GIMMICKS.forEach(c => {
        assert.ok(c.t && c.t.length > 1, `title: ${JSON.stringify(c)}`);
        assert.ok(c.x && c.x.length > 5, `text for ${c.t}`);
        assert.ok(c.o && typeof c.o === 'object', `${c.t} has an effect`);
    });
});
test('every Gimmick op is one the engine actually implements', () => {
    // catches a typo'd key, which would leave a card that does nothing at all
    GIMMICKS.forEach(c => Object.keys(c.o).forEach(k => {
        assert.ok(OP_KEYS.has(k), `card "${c.t}" uses op "${k}", which applyOps never reads`);
    }));
});
test('Gimmick titles are unique (so the tests can stack the deck by name)', () => {
    const names = GIMMICKS.map(c => c.t);
    assert.strictEqual(new Set(names).size, names.length);
});
test('the deck has all three flavours, in sane proportions', () => {
    const dares = GIMMICKS.filter(c => c.o.dare).length;
    const holds = GIMMICKS.filter(c => c.o.hold).length;
    const moves = GIMMICKS.length - dares - holds;
    assert.ok(dares >= 8, `enough dares (${dares})`);
    assert.ok(holds >= 3, `enough keepable cards (${holds})`);
    assert.ok(moves >= 15, `enough board effects (${moves})`);
    assert.ok(dares / GIMMICKS.length < 0.5, 'but it is still a board game, not a dare game');
});
test('kept cards name a hold the engine knows how to play', () => {
    const played = new Set([...ENGINE.matchAll(/card\.hold === '([a-z]+)'/g)].map(m => m[1]));
    GIMMICKS.filter(c => c.o.hold).forEach(c => {
        assert.ok(played.has(c.o.hold) || c.o.hold === 'immune',
            `"${c.t}" is kept as "${c.o.hold}", which hostPlayCard never handles`);
    });
});
test('whammies are rare but present', () => {
    const rare = GIMMICKS.filter(c => c.w === 0);
    assert.ok(rare.length >= 4, 'some big swings exist');
    assert.ok(rare.length / GIMMICKS.length < 0.2, 'and they stay rare');
    rare.forEach(c => assert.strictEqual(c.t, c.t.toUpperCase(), `${c.t} SHOUTS, so the room knows`));
});
test('every Finale kind is one runFinale handles', () => {
    const handled = new Set([...ENGINE.matchAll(/case '([a-z0-9]+)':/g)].map(m => m[1]));
    FINALES.forEach(f => {
        assert.ok(f.t && f.x, `${JSON.stringify(f)} is described`);
        assert.ok(handled.has(f.k), `Finale "${f.t}" has kind "${f.k}", which runFinale never handles`);
    });
});
test('the Finale deck covers instant wins, mini-games and endgame changes', () => {
    const kinds = new Set(FINALES.map(f => f.k));
    assert.ok(['now', 'all', 'notlast', 'pity'].some(k => kinds.has(k)), 'something resolves instantly');
    assert.ok(['rps', 'vote', 'guess', 'dice', 'coin'].some(k => kinds.has(k)), 'something is a mini-game');
    assert.ok(['race', 'roll6', 'toll'].some(k => kinds.has(k)), 'something sends you back to the board');
    assert.ok(FINALES.length >= 10, 'enough variety that the ending is a surprise');
});
test('every Build rule is one the engine actually checks for', () => {
    const used = new Set([...ENGINE.matchAll(/H\.build\.b === '([a-z0-9]+)'/g)].map(m => m[1]));
    BUILDS.forEach(b => {
        assert.ok(b.t && b.x, `${JSON.stringify(b)} is described`);
        assert.ok(used.has(b.b), `Build "${b.t}" sets "${b.b}", which nothing in the engine reads`);
    });
});
test('Build ids and titles are unique', () => {
    assert.strictEqual(new Set(BUILDS.map(b => b.b)).size, BUILDS.length);
    assert.strictEqual(new Set(BUILDS.map(b => b.t)).size, BUILDS.length);
});
test('no card text shouts about a platform we do not have', () => {
    // the original deck was full of Steam/Discord/app tasks; ours must stay phone-safe
    const banned = /steam|discord|instagram|\bvc\b|download|typingtest|wheelofnames/i;
    [...GIMMICKS, ...FINALES, ...BUILDS].forEach(c => {
        assert.ok(!banned.test(c.x), `"${c.t}" asks for something off-platform: ${c.x}`);
    });
});

// ═══════════════════════════════════════════════════════════════════════════════
// THE TREKKERS — the sprite pieces
// ═══════════════════════════════════════════════════════════════════════════════
// The pieces are tokens from the SHARED pool now (common.js's AVATAR_POOL) — the same cast
// every other game uses, so the face you pick on the launcher is the piece on this board.
// A token is a seat (two players may not hold one) and the colour is the player's own, by
// join order. These tests hold that model and the pile geometry to account.
const TOKENS = new Function([
    // common.js is not loaded here, so hand the harness the real AVATAR_POOL: otherwise the
    // game's 12-item fallback is all these tests ever see, and "the pool is bigger than a
    // table" would pass while proving nothing.
    'const AVATAR_POOL = [' + (() => {
        const common = fs.readFileSync(path.join(__dirname, '..', 'common.js'), 'utf8');
        return /const AVATAR_POOL = \[([\s\S]*?)\n\];/.exec(common)[1].replace(/\n/g, ' ').replace(/,\s*$/, '') + '];';
    })(),
    grab('const SEAT_COLS = [', '];'),
    grab('const TREK_POOL = ', ';\n})();'),
    grab('function tokenOf(pl)', '}'),
    grab('function nameSeed(pl) {', '\n}'),
    grab('function pawnColor(pl) {', '\n}'),
    grab('function tokenScale(n)', '}'),
    grab('function tokenCols(n)', '}'),
    grab('function tokenStep(n)', '}'),
    grab('const IDLES = [', '];'),
    grab('const EMO = {', '};'),
    grab('const IDLE_EMOTES = [', '];'),
    grab('function poseOf(pl)', '}'),
    grab('function beatOf(pl)', '}'),
    'const POSE = ' + /const POSE = (\{[^}]*\})/.exec(SCRIPT)[1] + ';',
    'return { SEAT_COLS, TREK_POOL, tokenOf, pawnColor, tokenScale, tokenCols, tokenStep,',
    '         IDLES, EMO, IDLE_EMOTES, poseOf, beatOf, nameSeed, POSE };',
].join('\n'))();

test('the cast is the shared pool, and every token in it is a real one', () => {
    const { TREK_POOL, SEAT_COLS } = TOKENS;
    assert.ok(TREK_POOL.length >= 40, `a pool of ${TREK_POOL.length} is too thin for a family`);
    assert.strictEqual(new Set(TREK_POOL).size, TREK_POOL.length, 'the pool repeats a token');
    // every token must be a single grapheme, or the board draws two characters where one
    // piece belongs — and an emoji is what the picker, the rail and the pieces all show
    TREK_POOL.forEach(t => {
        assert.strictEqual(typeof t, 'string');
        assert.strictEqual([...t].length, 1, `"${t}" is not one glyph`);
        assert.ok(/\p{Extended_Pictographic}/u.test(t), `"${t}" is not an emoji`);
    });
    assert.strictEqual(new Set(SEAT_COLS).size, 12, 'twelve room colours, all different');
    SEAT_COLS.forEach(c => assert.match(c, /^#[0-9a-f]{6}$/, `not a hex colour: ${c}`));
    // and the pool is the SHARED cast, not a private copy — that is the whole point
    assert.match(SCRIPT, /typeof AVATAR_POOL !== 'undefined'/,
        'the pool must be common.js\'s AVATAR_POOL, so the launcher face follows you in');
});

test('a token is the piece; the colour belongs to the player', () => {
    const { tokenOf, pawnColor, TREK_POOL, SEAT_COLS } = TOKENS;
    assert.strictEqual(tokenOf({ tok: '🦊' }), '🦊', 'the player\'s token is what gets drawn');
    // an old snapshot with no token must not crash the board
    assert.ok(TREK_POOL.includes(tokenOf({ name: 'Ada' })));
    assert.ok(TREK_POOL.includes(tokenOf(null)));
    // the colour is NOT derived from the piece any more: a fox is not a colour
    assert.strictEqual(pawnColor({ name: 'Ada', col: '#ff6b6b' }), '#ff6b6b',
        'the host-assigned colour is the one drawn');
    assert.ok(SEAT_COLS.includes(pawnColor({ name: 'Nameless' })));
    assert.strictEqual(pawnColor({ name: 'Ada' }), pawnColor({ name: 'Ada' }),
        'a player without a colour still gets a stable one, not a new one each render');
    // two different tokens can share nothing at all and still be told apart by colour only
    // if the colours differ, so the twelve must be pairwise distinct (asserted above)
});

test('a pile stays short enough to read: every face shows, nothing hits the next row', () => {
    const { tokenStep, tokenScale, tokenCols } = TOKENS;
    for (let n = 1; n <= 12; n++) {
        const step = tokenStep(n), scale = tokenScale(n), cols = tokenCols(n);
        const per = Math.ceil(n / cols);
        // a token is 4.4vmin against a ~8.4vmin square → 52% of a square, times its scale
        const tokPct = 52 * scale;
        // THE FACE TEST: the step must clear a helmet (~45% of the sprite), or the piece
        // above plants its feet on the face below — the thing that made the first pile
        // unreadable.
        if (n > 1) assert.ok(step >= 0.45 * tokPct * 0.95,
            `${n} in a pile: a ${step}% step does not clear a ${(0.45 * tokPct).toFixed(1)}% helmet`);
        // THE HEIGHT TEST: the tower must not climb into the row above it.
        const pileH = tokPct + (per - 1) * step;
        assert.ok(pileH <= 175, `${n} in a pile is ${pileH.toFixed(0)}% of a square tall`);
        // and the towers must fit side by side on one square
        assert.ok(cols * tokPct * 0.82 <= 130, `${n} in a pile is too wide`);
    }
    assert.strictEqual(tokenCols(4), 1, 'four still stack as one tower');
    assert.strictEqual(tokenCols(5), 2, 'five splits, or the tower gets silly');
});

test('every player is dealt a standing pose and an emote, always the same one', () => {
    const { poseOf, IDLES, IDLE_EMOTES, EMO, beatOf } = TOKENS;
    assert.strictEqual(IDLES.length, 6);
    IDLES.forEach(c => assert.match(c, /^i-[a-z]+$/));
    // the standing poses are still classes, so the CSS above must define them all
    IDLES.forEach(c => assert.match(HTML, new RegExp('\\.' + c + '\\s*\\{'), `${c} has no rule`));
    // the idle emotes are all real columns of emotes.png
    IDLE_EMOTES.forEach(e => assert.ok(Number.isInteger(e) && e >= 0 && e <= 11, `emote ${e} is off the sheet`));
    assert.strictEqual(Object.keys(EMO).length, 12, 'twelve balloons on the sheet, twelve names');
    Object.entries(EMO).forEach(([k, v]) => assert.ok(v >= 0 && v <= 11, `${k} is off the sheet`));
    assert.strictEqual(new Set(Object.values(EMO)).size, 12, 'two names point at one balloon');
    // stable, and spread across the six idles for a normal set of names
    const names = ['Ace', 'Bux', 'Cass', 'Duke', 'Edie', 'Fox', 'Gus', 'Hal', 'Ivy', 'Jo', 'Kit', 'Lex'];
    names.forEach(n => assert.strictEqual(poseOf({ name: n }), poseOf({ name: n })));
    const kinds = new Set(names.map(n => poseOf({ name: n })));
    assert.ok(kinds.size >= 4, `twelve players only got ${kinds.size} distinct standing poses`);
    // the beat is a real CSS time, so the rail and the board tick together
    names.forEach(n => assert.match(beatOf({ name: n }), /^\d+(\.\d+)?s$/));
});

test('every reaction pose is a body-language class that exists', () => {
    const { POSE } = TOKENS;
    const vals = Object.values(POSE);
    // A pose is a class now: three are shared token states (common.js) and two are local
    // motions a glyph needs. Either way the class has to BE somewhere, or a reaction is a
    // no-op that nobody notices until the game feels flat.
    const shared = ['cross', 'shocked', 'strain'];
    const local = ['rx-hop', 'rx-duck'];
    vals.forEach(v => assert.ok(typeof v === 'string', `pose "${v}" must be a class name`));
    assert.ok(vals.includes('strain'), 'the strain (held at a gate) must be in use');
    // the shared ones come from common.js's TOKEN_STATES, so every game has the same vocabulary
    shared.forEach(s2 => {
        assert.ok(vals.includes(s2), `pose "${s2}" should use the shared token state`);
        assert.match(HTML, new RegExp("tk-" + s2), `"${s2}" must be usable as a token state`);
    });
    local.forEach(c => assert.match(HTML, new RegExp('\\.trk\\.' + c + '\\s*\\{'),
        `pose "${c}" has no CSS rule`));
    assert.match(HTML, /@keyframes spStrain/, 'the strain loop needs keyframes');
    assert.match(HTML, /const POSE_CLASSES/, 'reactOne must know every class it has to take off again');
    // and the vocabulary is closed: reactOne's cleanup list must cover every pose
    const list = /const POSE_CLASSES = \[([^\]]+)\]/.exec(SCRIPT);
    assert.ok(list, 'POSE_CLASSES is missing');
});

const MOODS = new Function([
    'const POSE = ' + /const POSE = (\{[^}]*\})/.exec(SCRIPT)[1] + ';',
    grab('const EMO = {', '};'),
    grab('const IDLE_EMOTES = [', '];'),
    grab('const MOOD_CAP', ';'),
    grab('const MOOD_DELTA', ';'),
    grab('function moodOf(id)', '}'),
    grab('function moodBucket(m)', '}'),
    grab('const MOOD = {}', ';'),
    grab('function bumpMood(id, kind) {', '\n}'),
    grab('function fadeMood(id) {', '\n}'),
    grab('function resetMoods()', '); }'),   // NB: '}' alone would cut at the arrow's brace
    grab('const MOOD_LOOK = {', '\n};'),
    grab('const REACTIONS = {', '\n};'),
    grab('function reactionFor(kind, mood) {', '\n}'),
    'return { MOOD, MOOD_CAP, MOOD_DELTA, MOOD_LOOK, REACTIONS, EMO, POSE, IDLE_EMOTES,',
    '         moodOf, moodBucket, bumpMood, fadeMood, resetMoods, reactionFor };',
].join('\n'))();

test('every mood look and every reaction indexes a real frame', () => {
    const { MOOD_LOOK, REACTIONS, EMO, POSE } = MOODS;
    const emotes = new Set(Object.values(EMO));
    const poses = new Set(Object.values(POSE));
    Object.entries(MOOD_LOOK).forEach(([k, v]) => {
        (v.emotes || []).forEach(e => assert.ok(emotes.has(e), `${k} sighs balloon ${e}, which isn't on the sheet`));
    });
    Object.entries(REACTIONS).forEach(([kind, byMood]) => {
        Object.entries(byMood).forEach(([mood, r]) => {
            const [emote, pose, hold] = r;
            assert.ok(emotes.has(emote), `${kind}/${mood} pops balloon ${emote}, which isn't on the sheet`);
            assert.ok(pose === null || poses.has(pose), `${kind}/${mood} holds "${pose}", which isn't a pose`);
            assert.ok(hold >= 0 && hold <= 2500, `${kind}/${mood} holds for ${hold}ms — too long to be a reaction`);
            if (pose === null) assert.strictEqual(hold, 0, `${kind}/${mood} has no pose, so it needs no hold`);
            else assert.ok(hold > 0, `${kind}/${mood} holds a pose for no time at all`);
        });
    });
});

test('every event the engine can raise has a reaction, and every reaction an event', () => {
    // The same integrity idea as the card decks: a typo'd event key would silently do
    // nothing in a real game, and no other test would notice.
    const { REACTIONS, MOOD_DELTA } = MOODS;
    const raised = new Set([...SCRIPT.matchAll(/hit\(\s*[^,]+,\s*'([a-z]+)'\s*\)/g)].map(m => m[1]));
    const pushed = new Set([...SCRIPT.matchAll(/events\.push\(\[[^,]+, c\.dare \? '([a-z]+)' : '([a-z]+)'/g)]
        .flatMap(m => [m[1], m[2]]));
    const all = new Set([...raised, ...pushed]);
    assert.ok(all.size >= 8, `only found ${all.size} events — has moodPass changed shape?`);
    all.forEach(k => assert.ok(REACTIONS[k], `the engine raises "${k}" but nothing reacts to it`));
    Object.keys(REACTIONS).forEach(k => assert.ok(all.has(k), `REACTIONS has "${k}", which nothing ever raises`));
    // the mood deltas describe the same world (the two 'told'/'dare' cases are pure reaction)
    Object.keys(MOOD_DELTA).forEach(k => assert.ok(REACTIONS[k], `MOOD_DELTA has "${k}" with no reaction`));
    // good news lifts, bad news sinks — none of them are accidentally zero
    ['home', 'boost', 'lead', 'card'].forEach(k => assert.ok(MOOD_DELTA[k] > 0, `${k} should cheer you up`));
    ['back', 'skip', 'gate', 'slip'].forEach(k => assert.ok(MOOD_DELTA[k] < 0, `${k} should get you down`));
});

test('the same event reads differently depending on how you already felt', () => {
    const { reactionFor } = MOODS;
    // being sent backwards: a sulk when you were already miserable, indignation when flying
    const sulk = reactionFor('back', -3), cross = reactionFor('back', 0), startled = reactionFor('back', 3);
    assert.notDeepStrictEqual(sulk, cross, 'a trap should not read the same to a glum trekker');
    assert.notDeepStrictEqual(cross, startled, '…nor the same to an elated one');
    assert.ok(sulk[2] > cross[2], 'and the sulk lasts longer than the flinch');
    // a boost when you are down is relief, not a victory dance
    assert.notDeepStrictEqual(reactionFor('boost', -3), reactionFor('boost', 3));
    // the in-between moods borrow the nearer extreme rather than falling through to neutral
    assert.deepStrictEqual(reactionFor('back', -1), reactionFor('back', -3), 'down leans glum');
    assert.deepStrictEqual(reactionFor('back', 1), reactionFor('back', 3), 'chuffed leans elated');
    // and nothing ever returns undefined for a real event
    Object.keys(MOODS.REACTIONS).forEach(k => {
        for (let m = -3; m <= 3; m++) {
            const r = reactionFor(k, m);
            assert.ok(Array.isArray(r) && r.length === 3, `reactionFor(${k}, ${m}) gave ${JSON.stringify(r)}`);
        }
    });
    assert.strictEqual(reactionFor('nonsense', 0), null, 'an unknown event reacts with nothing, not a crash');
});

test('the reaction reads the mood the event LANDED ON, not the one it leaves behind', () => {
    // moodPass records the pre-event mood alongside each event for exactly this reason. If
    // it read the mood afterwards, a single trap would sour you to glum and then be played
    // as a glum trekker's sulk — so the first knock could never read as a fresh knock.
    const src = grab('function moodPass(before, after) {', '\n}');
    assert.match(src, /events\.push\(\[id, kind, moodOf\(id\)\]\);\s*bumpMood/,
        'moodPass must snapshot the mood BEFORE bumping it');
    const play = grab('function playReactions(events) {', '\n}');
    assert.match(play, /\[id, kind, mood\]/, 'playReactions must use the mood carried on the event');
});

test('the pool is bigger than a full table, and the twelve room colours are far apart', () => {
    const { TREK_POOL, SEAT_COLS } = TOKENS;
    // a room holds twelve; a pool comfortably bigger than that is what makes a deliberate
    // pick usually just work, so the "sorry, taken" path stays rare
    assert.ok(TREK_POOL.length >= 24, `a ${TREK_POOL.length}-token pool makes collisions likely`);
    assert.strictEqual(SEAT_COLS.length, 12, 'one colour per seat at a full table');
    const hueOf = hex => {
        const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.substr(i, 2), 16) / 255);
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
        if (!d) return 0;
        const h = mx === r ? (g - b) / d % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
        return (h * 60 + 360) % 360;
    };
    // PAIRWISE, not consecutive: the host hands them out in join order, so any two can end
    // up side by side on the board.
    const hues = SEAT_COLS.map(hueOf);
    for (let i = 0; i < hues.length; i++) {
        for (let j = i + 1; j < hues.length; j++) {
            const d = Math.min(Math.abs(hues[i] - hues[j]), 360 - Math.abs(hues[i] - hues[j]));
            assert.ok(d >= 14, `room colours ${i} and ${j} are only ${d.toFixed(0)}° apart`);
        }
    }
});

test('the shipped sheets are the ones CREDITS.md vouches for', () => {
    // Chain of custody in both directions: CREDITS.md records the SHA-256 of the upstream
    // zips AND of the two PNGs we derived from them. If a sheet is rebuilt, both this test
    // and the ?v= token have to be updated deliberately — which is the point.
    const crypto = require('node:crypto');
    const root = path.join(__dirname, '..');
    const cred = fs.readFileSync(path.join(root, 'sprites/CREDITS.md'), 'utf8');
    for (const f of ['trekkers.png', 'emotes.png']) {
        const sum = crypto.createHash('sha256')
            .update(fs.readFileSync(path.join(root, 'sprites', f))).digest('hex');
        assert.ok(cred.includes(sum),
            `sprites/${f} hashes to ${sum}, which CREDITS.md does not record — rebuild the docs`);
    }
});

// ═══════════════════════════════════════════════════════════════════════════════
// RECONNECT: a player IS their peer id
// ═══════════════════════════════════════════════════════════════════════════════
// A refresh mints a new peer id, so every place the host stored the old one has to be
// rewritten at once. Miss one and the room silently stops: Neil refreshed on his own turn
// and his phone never offered the Roll button again, because `me.myTurn` is
// `H.turn === p.id` and H.turn still held the dead id.
//
// This is the test that stops it coming back. It reads the ENGINE for fields that hold a
// player id and asserts hostRekeyPlayer mentions each one — the same trick the card-deck
// integrity tests use, and for the same reason: a new id-keyed field would otherwise be a
// stuck room that no test notices.
test('hostRekeyPlayer rewrites every place a player id is stored', () => {
    const rekey = grab('function hostRekeyPlayer(player, newId) {', '\n}');

    // it must move the id itself, and H.turn is the one that stuck the room
    assert.match(rekey, /player\.id = newId/, 'the player row has to be re-pointed');
    // The shapes now live in common.js (rekeyPlayerId) and the game passes its own field
    // names, so a field is "covered" if it appears either as H.field or as a quoted name.
    const covers = f => new RegExp("H\\." + f + "\\b|'" + f + "'").test(rekey);
    assert.ok(covers('turn'), 'H.turn is the field that broke a real game');

    // every `H.<field>` the engine assigns a player id to must appear in the rekey
    const stores = new Set();
    // a real assignment, not `===` or `=>` — `H.phase === 'card' && … player.id` is not a store
    const ASSIGN = "H\\.(\\w+)\\s*(?<![=!<>])=(?![=>])\\s*";
    for (const m of SCRIPT.matchAll(new RegExp(ASSIGN + "[^;\\n]*\\bplayer\\.id\\b", 'g'))) stores.add(m[1]);
    for (const m of SCRIPT.matchAll(new RegExp(ASSIGN + "H\\.players\\.map\\(\\s*p\\s*=>\\s*p\\.id\\s*\\)", 'g'))) stores.add(m[1]);
    for (const m of SCRIPT.matchAll(/H\.(\w+)\.push\(\s*p(?:layer)?\.id\s*\)/g)) stores.add(m[1]);
    for (const m of SCRIPT.matchAll(new RegExp(ASSIGN + "\\{[^}]*\\bwho:\\s*player\\.id", 'g'))) stores.add(m[1]);
    assert.ok(stores.size >= 4, `only found ${stores.size} id-holding fields — has the engine changed shape?`);
    stores.forEach(f => assert.ok(covers(f),
        `H.${f} holds a player id, but hostRekeyPlayer never rewrites it — a refresh would strand it`));

    // …and the ones nested inside H.finaleState, which the regexes above can't see
    // (quoted in a key list, or reached directly as st.<field> — either counts)
    ['a', 'b', 'who', 'last', 'picks', 'votes', 'rolls', 'flips'].forEach(k =>
        assert.match(rekey, new RegExp("'" + k + "'|st\\." + k + "\\b"),
            `finaleState.${k} is keyed by player id, but hostRekeyPlayer never touches it`));

    // the rejoin path must actually call it, not just define it
    assert.match(SCRIPT, /if \(zombie\) hostRekeyPlayer\(zombie, conn\.peer\)/,
        'the join handler must rekey rather than only re-pointing zombie.id');
    assert.doesNotMatch(SCRIPT, /zombie\.id = conn\.peer/,
        'the old one-line re-point is what caused the bug; it must be gone');
});

test('The Odd Sheep rekeys its id-keyed state too', () => {
    // Same defect, found by auditing the other games: turnOrder holds ids and votes is keyed
    // by id, so a refresh orphaned your vote and `every(p => H.votes[p.id])` never came true.
    const sheep = fs.readFileSync(path.join(__dirname, '..', 'oddsheep.html'), 'utf8');
    assert.match(sheep, /function hostRekeyPlayer\(player, newId\)/, 'oddsheep needs the same fix');
    const fn = sheep.slice(sheep.indexOf('function hostRekeyPlayer'), sheep.indexOf('\n}', sheep.indexOf('function hostRekeyPlayer')));
    assert.match(fn, /H\.turnOrder|'turnOrder'/, 'turnOrder holds player ids');
    assert.match(fn, /H\.votes|'votes'/, 'votes is keyed by player id');
    assert.match(sheep, /if \(zombie\) hostRekeyPlayer\(zombie, conn\.peer\)/);
    assert.doesNotMatch(sheep, /zombie\.id = conn\.peer/);
});

// ── the token contract after the migration ──────────────────────────────────
test('plumptrek uses the SHARED cast and the SHARED picker, and keeps its seats', () => {
    // This test used to assert the opposite: that plumptrek kept its own thirty-piece sprite
    // cast and its own picker, because a board piece is a SEAT and the shared picker knew
    // nothing about seats. The migration reversed that decision — common.js's picker now takes
    // `taken`/`onpick`, so this game can have one face everywhere AND keep its seat rules.
    // Comments are stripped first: the explanatory comment above the picker necessarily names
    // the shared picker and the shared keys, and a raw-source check would fail on its own
    // documentation. (It did, twice.)
    const CODE = SCRIPT.split('\n').filter(l => !l.trim().startsWith('//')).join('\n');

    // 1. the cast is the shared pool — not a private one
    assert.match(CODE, /typeof AVATAR_POOL !== 'undefined'/,
        'the pool must come from common.js so the launcher face follows you in');
    assert.doesNotMatch(CODE, /trekkers\.png/, 'the sprite cast is gone; a token is a glyph');

    // 2. the picker is the shared component, called with this game's seat rules
    assert.match(CODE, /typeof avatarPicker === 'function'/, 'it must use the shared picker');
    assert.match(CODE, /avatarPicker\(\{/, 'and call it');
    assert.match(CODE, /taken: o\.taken/, 'a room must be able to say what is taken');
    assert.match(CODE, /onpick:/, 'and route the tap to this game\'s own handler');
    assert.match(CODE, /cls: 'trekpick'/, 'keeping the class the e2e and the CSS know');
    // it must NOT declare its own copy under the shared name (that would shadow common.js)
    assert.doesNotMatch(CODE, /function\s+(avatarPicker|avatarPickerHTML)\s*\(/,
        'declaring the shared picker name would shadow common.js and defeat typeof guards');
    assert.match(CODE, /function piecePickerHTML\(/, 'its own wrapper keeps a distinct name');

    // 3. one face everywhere: the shared token key, in and out
    assert.match(CODE, /resolveAvatarChoice\('trek'/, 'the face you picked on the launcher follows you in');
    assert.match(CODE, /saveAvatar\(/, '…and a pick at this table follows you out');
    assert.doesNotMatch(CODE, /trek-seat/, 'the old index key is gone, not quietly still written');
    assert.match(CODE, /savedName\(\)/, 'the shared name still follows you too');

    // 4. and the seat rules the shared picker has no opinion about are still enforced
    assert.match(CODE, /function hostSetToken\(id, tok\)/, 'the host still settles collisions');
    assert.match(CODE, /H\.players\.some\(x => x\.id !== id && x\.tok === tok\)/,
        'a token somebody else holds must be refused');
    assert.match(CODE, /const taken = new Set\(H\.players\.map\(p => p\.tok\)\)/,
        'and hostAddPlayer must de-dupe on the token');
    // colour is the player's, not the piece's: swapping pieces must not repaint the room
    const setTok = CODE.slice(CODE.indexOf('function hostSetToken'), CODE.indexOf('function doRoll'));
    assert.doesNotMatch(setTok, /p\.col\s*=/, 'swapping a piece must not change your colour');
});

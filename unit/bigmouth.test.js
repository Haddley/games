// Unit tests for Bigmouth's two pure pieces: the cycle pairing and the matchup scorer.
// `npm run test:unit`, no browser. Both functions are sliced straight out of
// bigmouth.html so the tests fail if the game's own copy drifts from what's tested here.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROOT, 'bigmouth.html'), 'utf8');

// Pull a named top-level function's source without hand-copying it.
function fn(name) {
    const start = HTML.indexOf('function ' + name + '(');
    assert.ok(start >= 0, 'could not find function ' + name + ' in bigmouth.html');
    // walk braces from the first { after the signature
    let i = HTML.indexOf('{', start), depth = 0;
    for (; i < HTML.length; i++) {
        if (HTML[i] === '{') depth++;
        else if (HTML[i] === '}') { depth--; if (depth === 0) return HTML.slice(start, i + 1); }
    }
    throw new Error('unbalanced braces in ' + name);
}

// The tuning constants, read from the game rather than restated, so a retune
// can't silently leave the tests asserting yesterday's numbers.
function konst(name) {
    const m = HTML.match(new RegExp('const ' + name + ' = (\\d+)'));
    assert.ok(m, 'could not read ' + name);
    return Number(m[1]);
}

const POT = konst('POT'), SWEEP_BONUS = konst('SWEEP_BONUS'), TIE_SHARE = konst('TIE_SHARE');

const SANDBOX = new Function(`
  const POT = ${POT}, SWEEP_BONUS = ${SWEEP_BONUS}, TIE_SHARE = ${TIE_SHARE};
  const SIMPLE = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  const FAMILY_PROMPTS = SIMPLE, GROWN_PROMPTS = SIMPLE;
  let H = { settings: { deck: 'family' }, players: [], pairs: [] };
  const shuffle = a => a.slice();            // deterministic: leave order alone
  ${fn('dupKey')}
  ${fn('dealPairs')}
  ${fn('pairsFor')}
  ${fn('scoreMatchup')}
  return { dupKey, dealPairs, pairsFor, scoreMatchup, setH: h => { H = h; }, SIMPLE };
`)();

const { dupKey, dealPairs, pairsFor, scoreMatchup } = SANDBOX;

function setupPlayers(n) {
    const players = [];
    for (let i = 0; i < n; i++) players.push({ id: 'pl' + i, name: 'P' + i });
    SANDBOX.setH({ settings: { deck: 'family' }, players, pairs: [] });
    return players;
}

// ── pairing ──────────────────────────────────────────────────────────
test('cycle pairing: P=3..8 gives every player exactly 2 prompts', () => {
    for (let n = 3; n <= 8; n++) {
        setupPlayers(n);
        const pairs = dealPairs();
        assert.strictEqual(pairs.length, n, `P=${n}: one prompt per player`);

        // each prompt has exactly two DISTINCT authors
        pairs.forEach(pr => {
            assert.ok(pr.a && pr.b, `P=${n}: prompt ${pr.pairId} missing an author`);
            assert.notStrictEqual(pr.a, pr.b, `P=${n}: prompt ${pr.pairId} has the same author twice`);
        });

        // every player authors exactly two prompts
        SANDBOX.setH({ settings: { deck: 'family' }, players: setupPlayers(n), pairs });
        for (let i = 0; i < n; i++) {
            const mine = pairsFor('pl' + i);
            assert.strictEqual(mine.length, 2, `P=${n}: player pl${i} has ${mine.length} prompts, expected 2`);
            assert.notStrictEqual(mine[0].pair.pairId, mine[1].pair.pairId, `P=${n}: pl${i} got the same prompt twice`);
            // and occupies a different slot in each (one as 'a', one as 'b' in the cycle)
            const slots = mine.map(m => m.slot).sort().join('');
            assert.strictEqual(slots, 'ab', `P=${n}: pl${i} slots were ${slots}`);
        }
    }
});

test('cycle pairing: odd counts need no byes (P=5 is fully paired)', () => {
    setupPlayers(5);
    const pairs = dealPairs();
    // the cycle closes: the last prompt pairs the last player with the first
    assert.strictEqual(pairs[4].b, pairs[0].a, 'the ring should close back to the first player');
    const authors = new Set();
    pairs.forEach(pr => { authors.add(pr.a); authors.add(pr.b); });
    assert.strictEqual(authors.size, 5, 'every player should appear, nobody twice-only');
});

test('cycle pairing: nobody ever authors the same prompt twice', () => {
    for (let n = 3; n <= 8; n++) {
        const players = setupPlayers(n);
        const pairs = dealPairs();
        SANDBOX.setH({ settings: { deck: 'family' }, players, pairs });
        const seen = new Map();
        pairs.forEach(pr => {
            [pr.a, pr.b].forEach(id => {
                if (!seen.has(id)) seen.set(id, []);
                seen.get(id).push(pr.pairId);
            });
        });
        seen.forEach((list, id) => {
            assert.strictEqual(new Set(list).size, list.length, `P=${n}: ${id} authored a prompt twice`);
        });
    }
});

// ── duplicate rule ───────────────────────────────────────────────────
test('dupKey ignores case, spacing and punctuation', () => {
    assert.strictEqual(dupKey('The  Worst!'), dupKey('the worst'));
    assert.strictEqual(dupKey('A cat, obviously.'), dupKey('a cat obviously'));
    assert.notStrictEqual(dupKey('a cat'), dupKey('a dog'));
});

test('duplicate answers score nothing for both authors', () => {
    const r = scoreMatchup(3, 0, 5, true);
    assert.deepStrictEqual([r.ptsA, r.ptsB, r.dup, r.bonus], [0, 0, true, 0]);
});

// ── the scorers ──────────────────────────────────────────────────────
test('a contested pot always adds up to exactly the pot', () => {
    for (let a = 0; a <= 6; a++) {
        for (let b = 0; b <= 6; b++) {
            if (a === b || a + b === 0) continue;
            if (a === 0 || b === 0) continue;   // a sweep is the one case that exceeds the pot
            const r = scoreMatchup(a, b, 8, false);
            assert.strictEqual(r.bonus, 0, `${a}-${b} should not be a sweep`);
            assert.strictEqual(r.ptsA + r.ptsB, POT, `${a}-${b} did not sum to ${POT}`);
        }
    }
});

test('an exact tie splits the pot and earns no bonus', () => {
    const r = scoreMatchup(2, 2, 5, false);
    assert.strictEqual(r.tie, true);
    assert.deepStrictEqual([r.ptsA, r.ptsB, r.bonus], [TIE_SHARE, TIE_SHARE, 0]);
    assert.strictEqual(r.ptsA + r.ptsB, POT);
});

test('no votes at all scores nothing', () => {
    const r = scoreMatchup(0, 0, 5, false);
    assert.deepStrictEqual([r.ptsA, r.ptsB], [0, 0]);
});

test('a real sweep earns the bonus on top of the pot', () => {
    const r = scoreMatchup(4, 0, 5, false);
    assert.strictEqual(r.sweep, true);
    assert.strictEqual(r.bonus, SWEEP_BONUS);
    assert.deepStrictEqual([r.ptsA, r.ptsB], [POT + SWEEP_BONUS, 0]);
});

test('a sweep with fewer than 3 eligible voters earns NO bonus (3-player guard)', () => {
    // At P=3 each matchup has exactly one voter, so every matchup is unanimous.
    // Ungated, that would be a bonus farm.
    for (const eligible of [1, 2]) {
        const r = scoreMatchup(1, 0, eligible, false);
        assert.strictEqual(r.sweep, true, 'still a sweep');
        assert.strictEqual(r.bonus, 0, `eligible=${eligible} should not earn the bonus`);
        assert.deepStrictEqual([r.ptsA, r.ptsB], [POT, 0]);
    }
    const ok = scoreMatchup(3, 0, 3, false);
    assert.strictEqual(ok.bonus, SWEEP_BONUS, '3 eligible voters is a real room');
});

test('proportional share rounds the right way', () => {
    const r = scoreMatchup(2, 1, 4, false);
    assert.strictEqual(r.ptsA, Math.round(2 / 3 * POT));
    assert.strictEqual(r.ptsB, POT - r.ptsA);
});

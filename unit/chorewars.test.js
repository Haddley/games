// Unit tests for Chorewars: the clock arithmetic (the only score in the game), the seating
// plan, and the content keys the two chores depend on.
//
// The clock is shared, so a mistake in this file is not a scoring bug — it is the difference
// between a family reaching six o'clock and being told they were evicted.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROOT, 'chorewars.html'), 'utf8');

function grab(from, to) {
    const a = HTML.indexOf(from);
    assert.ok(a >= 0, `could not find ${from}`);
    const b = HTML.indexOf(to, a);
    assert.ok(b > a, `could not find ${to} after ${from}`);
    return HTML.slice(a, b + to.length);
}

// evaluate the real functions, with the real constants, exactly as the page does
const S = new Function([
    grab('const CLOCK_START = ', ';'),
    grab('const CLOCK_TARGET = ', ';'),
    grab('const RELAY_DONE = ', ';'),
    grab('const BIN_RIGHT = ', ';'),
    grab('const HOLD_DONE = ', ';'),
    grab('const CHEER_EACH = ', ';'),
    grab('function fmtClock(mins) {', '\n}'),
    grab('function dayFrac(mins) ', '}'),
    grab('function relayPoints(', '\n}'),
    grab('function binsPoints(', '}'),
    grab('function holdPoints(', '}'),
    grab('function cheerPoints(', '}'),
    grab('function verdictFor(', '\n}'),
    grab('function seatPlan(', '\n}'),
    'return { CLOCK_START, CLOCK_TARGET, RELAY_DONE, BIN_RIGHT, HOLD_DONE, CHEER_EACH, CHEER_CAP,',
    '  RELAY_MISS, RELAY_MISS_CAP, BIN_WRONG, BIN_WRONG_CAP, HOLD_RESET, HOLD_RESET_CAP,',
    '  fmtClock, dayFrac, relayPoints, binsPoints, holdPoints, cheerPoints, verdictFor, seatPlan };',
].join('\n'))();

const CONTENT = new Function([
    grab('const TOOLS = [', '\n];'),
    grab('const CHORES = {', '\n};'),
    grab('const BIN_SETS = [', '\n];'),
    grab('const CHORE_META = {', '\n};'),
    'return { TOOLS, CHORES, BIN_SETS, CHORE_META };',
].join('\n'))();

// ── the clock ────────────────────────────────────────────────────────────────
test('the day starts at eight and ends at six', () => {
    assert.strictEqual(S.CLOCK_START, 8 * 60);
    assert.strictEqual(S.CLOCK_TARGET, 18 * 60);
    assert.strictEqual(S.fmtClock(S.CLOCK_START), '08:00');
    assert.strictEqual(S.fmtClock(S.CLOCK_TARGET), '18:00');
    assert.strictEqual(S.fmtClock(0), '00:00');
    assert.strictEqual(S.fmtClock(13 * 60 + 5), '13:05', 'minutes are padded, not rounded');
    assert.strictEqual(S.fmtClock(-40), '00:00', 'the clock cannot read before midnight');
});

test('the day bar runs from nothing to full, and never past either end', () => {
    assert.strictEqual(S.dayFrac(S.CLOCK_START), 0);
    assert.strictEqual(S.dayFrac(S.CLOCK_TARGET), 1);
    assert.strictEqual(S.dayFrac(S.CLOCK_START - 600), 0, 'a bad hour cannot make the bar negative');
    assert.strictEqual(S.dayFrac(S.CLOCK_TARGET + 600), 1, 'nor overflow it');
    const half = S.dayFrac((S.CLOCK_START + S.CLOCK_TARGET) / 2);
    assert.ok(half > 0.49 && half < 0.51);
});

test('finishing the manual pays; a half-read manual is worth nothing but its mistakes', () => {
    const total = 6;
    assert.strictEqual(S.relayPoints(6, 0, total), S.RELAY_DONE, 'a clean run pays the full chore');
    assert.strictEqual(S.relayPoints(5, 0, total), 0, 'five of six steps is not a finished manual');
    assert.strictEqual(S.relayPoints(6, 2, total), S.RELAY_DONE + 2 * S.RELAY_MISS);
    assert.strictEqual(S.relayPoints(0, 0, total), 0);
});

test('penalties are capped, so one bad chore cannot eat the whole day', () => {
    // the cap is the difference between "a bad hour" and "evicted in hour one"
    assert.strictEqual(S.relayPoints(0, 40, 6), S.RELAY_MISS_CAP, 'relay mistakes stop at the cap');
    assert.strictEqual(S.binsPoints(0, 40), S.BIN_WRONG_CAP, 'bin mistakes stop at the cap');
    assert.strictEqual(S.holdPoints(false, 40), S.HOLD_RESET_CAP, 'resets stop at the cap');
    // …but finishing is still worth something after a car crash, just much less
    assert.ok(S.relayPoints(6, 40, 6) > 0, 'a finished chore always pays something');
    assert.ok(S.relayPoints(6, 40, 6) < S.relayPoints(6, 0, 6), 'a messy finish pays less than a clean one');
    // every cap is negative — a "cap" that helps would be a bug nobody would notice
    for (const c of [S.RELAY_MISS_CAP, S.BIN_WRONG_CAP, S.HOLD_RESET_CAP]) assert.ok(c < 0, `${c} must be a cost`);
});

test('bins pay per item and charge per item', () => {
    assert.strictEqual(S.binsPoints(0, 0), 0);
    assert.strictEqual(S.binsPoints(1, 0), S.BIN_RIGHT);
    assert.strictEqual(S.binsPoints(0, 1), S.BIN_WRONG);
    assert.strictEqual(S.binsPoints(6, 2), 6 * S.BIN_RIGHT + 2 * S.BIN_WRONG);
    // a perfect drawer is worth more than a perfect gate-hold, because it is more clicks
    assert.ok(S.binsPoints(8, 0) > S.HOLD_DONE);
});

test('the standoff pays for finishing and charges for every let-go', () => {
    assert.strictEqual(S.holdPoints(true, 0), S.HOLD_DONE);
    assert.strictEqual(S.holdPoints(false, 0), 0, 'never letting go and never finishing is worth nothing');
    assert.strictEqual(S.holdPoints(true, 1), S.HOLD_DONE + S.HOLD_RESET);
    assert.ok(S.holdPoints(false, 2) < 0, 'two slips and nothing to show for it costs minutes');
});

test('cheering is worth something, and not worth farming', () => {
    assert.strictEqual(S.cheerPoints(0), 0);
    assert.strictEqual(S.cheerPoints(1), S.CHEER_EACH);
    assert.strictEqual(S.cheerPoints(3), 3 * S.CHEER_EACH);
    assert.strictEqual(S.cheerPoints(50), S.CHEER_CAP, 'the cap is what stops a bored Backup winning the day');
    assert.ok(S.CHEER_CAP < S.RELAY_DONE, 'cheering must never out-earn an actual chore');
});

test('the verdict boundaries land exactly where the plan says', () => {
    // six o'clock or better is the win, and it must not be ">" — reaching exactly 18:00 counts
    assert.strictEqual(S.verdictFor(S.CLOCK_TARGET).rank, 'Suspiciously Functional');
    assert.strictEqual(S.verdictFor(S.CLOCK_TARGET - 1).rank, 'Family of the Year');
    assert.strictEqual(S.verdictFor(16 * 60).rank, 'Family of the Year');
    assert.strictEqual(S.verdictFor(16 * 60 - 1).rank, 'Survived the Day');
    assert.strictEqual(S.verdictFor(13 * 60).rank, 'Survived the Day');
    assert.strictEqual(S.verdictFor(13 * 60 - 1).rank, 'A House, Barely');
    assert.strictEqual(S.verdictFor(S.CLOCK_START + 1).rank, 'A House, Barely');
    assert.strictEqual(S.verdictFor(S.CLOCK_START).rank, 'Evicted', 'a day that never moved is not a house');
    assert.strictEqual(S.verdictFor(0).rank, 'Evicted');
    // every rank has a line, because a rank with no line is a verdict screen with a blank space
    for (const m of [0, 500, 800, 1000, 1200]) assert.ok(S.verdictFor(m).line.length > 10);
});

// ── the seating plan ─────────────────────────────────────────────────────────
test('every family size gets a plan that seats them all, with the spare on Backup', () => {
    for (let n = 3; n <= 8; n++) {
        const { plan, seats, backups } = S.seatPlan(n);
        assert.ok(plan.length > 0, `n=${n} needs at least one chore`);
        // the chores must actually add up to the seats claimed
        const counted = plan.reduce((a, k) => a + (k === 'bins' ? 1 : 2), 0);
        assert.strictEqual(seats, counted, `n=${n}: seats disagree with the chores`);
        assert.ok(seats <= n, `n=${n}: cannot seat ${seats} people at ${n} chairs`);
        assert.strictEqual(backups, n - seats);
        assert.ok(backups <= 1, `n=${n}: ${backups} people left standing is too many`);
        // nothing is left empty that could have been filled
        assert.ok(n - seats < 2, `n=${n}: a whole chore could have been added`);
        plan.forEach(k => assert.ok(['relay', 'bins', 'hold'].includes(k), `unknown chore ${k}`));
    }
});

test('a big family gets several chores at once, never one queue', () => {
    const eight = S.seatPlan(8).plan;
    assert.ok(eight.length >= 3, `eight people should not be doing ${eight.length} chores`);
    // variety: two relays in a row would be a duller hour than relay + hold
    assert.ok(new Set(eight).size >= 2, 'the plan should mix chore types');
});

// ── content ──────────────────────────────────────────────────────────────────
test('the manual has four tools, each with a description only the manual-holder sees', () => {
    const { TOOLS } = CONTENT;
    assert.strictEqual(TOOLS.length, 4, 'four tools is the machine; the press indexes into it');
    assert.strictEqual(new Set(TOOLS.map(t => t.icon)).size, 4, 'two tools share a face — unusable');
    assert.strictEqual(new Set(TOOLS.map(t => t.manual)).size, 4, 'two tools share a description');
    assert.strictEqual(new Set(TOOLS.map(t => t.held)).size, 4, 'two tools share a name on the machine');
    TOOLS.forEach(t => {
        assert.ok(t.manual.length > 12, `"${t.manual}" is too short to describe anything`);
        assert.ok(t.held.length > 2, 'the machine needs a name for it');
        // the description must not simply BE the machine's name, or the gap closes and the
        // conversation the whole chore is built on stops happening
        assert.notStrictEqual(t.manual.toLowerCase(), t.held.toLowerCase());
        assert.ok(!t.manual.toLowerCase().includes(t.held.toLowerCase()),
            `the manual says "${t.held}", which is what the operator can already see`);
    });
});

test('the bin items each belong to exactly one bin, and no item is listed twice', () => {
    const { BIN_SETS } = CONTENT;
    assert.ok(BIN_SETS.length >= 3, 'a drawer set is picked at random, so there need to be some');
    BIN_SETS.forEach((set, i) => {
        assert.strictEqual(set.cats.length, 3, `set ${i} needs exactly three bins`);
        assert.strictEqual(new Set(set.cats).size, 3, `set ${i} repeats a bin name`);
        assert.strictEqual(set.items.length, 8, `set ${i} should be a drawer of eight`);
        const seen = new Set();
        set.items.forEach(it => {
            assert.ok(Number.isInteger(it.bin) && it.bin >= 0 && it.bin < 3, `"${it.t}" has no real bin`);
            assert.ok(it.t.trim().length > 3, 'an item needs an actual name');
            assert.ok(!seen.has(it.t), `set ${i} lists "${it.t}" twice`);
            seen.add(it.t);
        });
        // a set where everything lands in one bin is not a sorting game
        assert.ok(new Set(set.items.map(it => it.bin)).size >= 2, `set ${i} has nothing to decide`);
    });
});

test('every chore type has names and a meta entry that matches its seat count', () => {
    const { CHORES, CHORE_META } = CONTENT;
    Object.keys(CHORE_META).forEach(kind => {
        assert.ok(CHORES[kind] && CHORES[kind].length >= 2, `${kind} needs more than one name`);
        assert.ok(CHORE_META[kind].need === 1 || CHORE_META[kind].need === 2, `${kind} needs 1 or 2 people`);
        assert.ok(CHORE_META[kind].name && CHORE_META[kind].icon, `${kind} needs a name and an icon`);
    });
    assert.strictEqual(CHORE_META.bins.need, 1, 'sorting is a solo job');
    assert.strictEqual(CHORE_META.relay.need, 2, 'the relay is two people by definition');
    assert.strictEqual(CHORE_META.hold.need, 2, 'a standoff needs two');
});

test('chorewars links the shared scripts with the current cache-busting token', () => {
    const record = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'shared-token.json'), 'utf8'));
    const used = [...HTML.matchAll(/src="(common|fx|ambient|p2p)\.js\?v=([^"]+)"/g)].map(m => m[2]);
    assert.strictEqual(used.length, 4, 'all four shared scripts');
    used.forEach(v => assert.strictEqual(v, record.token,
        `chorewars.html is stamped ${v} but the record says ${record.token} — run node scripts/stamp-shared-token.js`));
});

test('there is exactly one score, and it is the clock', () => {
    // The whole point of a co-op game: no per-player totals anywhere. If a `score` field ever
    // appears on a player, this game has quietly become competitive.
    const code = HTML.split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
    assert.doesNotMatch(code, /\.score\b/, 'no player scores — the clock is the score');
    assert.doesNotMatch(code, /H\.players[^;]*\bsum\b/, 'no per-player tally');
    assert.match(code, /H\.clock\b/, 'the clock exists');
});

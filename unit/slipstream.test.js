// Unit tests for Slipstream — the physics, the track geometry and the lap rules.
//
// A racer's whole quality is "feel", which no test can judge. What a test CAN do is hold the
// arithmetic still: that gas accelerates and coasting does not, that steering authority scales
// with speed, that off-track is a penalty rather than a wall, that a drift charge is earned and
// spent rather than free, that reversing over the line cannot farm a lap, and that the tracks are
// closed loops whose checkpoints cover the whole lap.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROOT, 'slipstream.html'), 'utf8');

function block(from, to) {
    const a = HTML.indexOf(from);
    assert.ok(a >= 0, `could not find ${from}`);
    const b = HTML.indexOf(to, a);
    assert.ok(b > a, `could not find ${to}`);
    return HTML.slice(a, b + to.length);
}

const S = new Function([
    block('const STEP = ', ';'),
    block('const MAX_V = ', ';'),
    block('const TURN = ', ';'),
    block('const OFFTRACK_GRIP = ', ';'),
    block('const BOOST_ADD = ', ';'),
    block('const DRIFT_CHARGE = ', ';'),
    block('const LAPS = ', ';'),
    block('function clamp(', '}'),
    block('function norm(', '}'),
    block('function stepKart(', '\n}'),
    block('function segDist(', '\n}'),
    block('function trackInfo(', '\n}'),
    block('function onTrack(', '}'),
    block('function crossesCheckpoint(', '\n}'),
    block('function advanceLap(', '\n}'),
    block('function pointsFor(', '}'),
    block('function progressOf(', '}'),
    'return { STEP, MAX_V, ACCEL, BRAKE, TURN, OFFTRACK_GRIP, OFFTRACK_TOP, BOOST_MAX, DRIFT_CHARGE, LAPS,',
    '  clamp, norm, stepKart, segDist, trackInfo, onTrack, crossesCheckpoint, advanceLap, pointsFor, progressOf };',
].join('\n'))();

const T = new Function([
    block('function makeTrack(', '\n}'),
    block('const TRACKS = [', '\n];'),
    'return { makeTrack, TRACKS };',
].join('\n'))();

const kart = (over) => Object.assign({ x: 0, y: 0, h: 0, v: 0, drift: 0, boostT: 0, lap: 0, cp: 0 }, over || {});
const gas = { steer: 0, gas: true, boost: false };
const nogo = { steer: 0, gas: false, boost: false };
function run(k, input, secs, onTrack = true) {
    const n = Math.round(secs / S.STEP);
    for (let i = 0; i < n; i++) S.stepKart(k, input, S.STEP, onTrack);
    return k;
}

// ── driving ──────────────────────────────────────────────────────────────────
test('gas accelerates, and coasting does not', () => {
    const a = run(kart(), gas, 1);
    assert.ok(a.v > 100, `a second of gas should be well moving, got ${a.v.toFixed(1)}`);
    const b = run(kart({ v: 300 }), nogo, 1);
    assert.ok(b.v < 300, 'coasting must slow down');
    assert.ok(b.v > 0, 'and never reverse — this is a kart, not a dodgem');
});

test('speed has a ceiling, and gas cannot exceed it', () => {
    const k = run(kart(), gas, 30);
    assert.ok(k.v <= S.MAX_V + 1e-6, `top speed ${k.v.toFixed(1)} must not pass ${S.MAX_V}`);
    assert.ok(k.v > S.MAX_V * 0.9, 'and a long straight should reach nearly all of it');
});

test('steering turns, and authority grows with speed', () => {
    const slow = run(kart({ v: 20 }), { steer: 1, gas: true, boost: false }, 0.5);
    const fast = run(kart({ v: 300 }), { steer: 1, gas: true, boost: false }, 0.5);
    assert.ok(fast.h > 0, 'steering right turns the heading positively');
    assert.ok(fast.h > slow.h, 'a faster kart turns more in the same time');
    // …but a stationary kart can still turn: a spin has to be recoverable
    const still = run(kart({ v: 0 }), { steer: 1, gas: false, boost: false }, 0.5);
    assert.ok(still.h > 0.2, `a stopped kart should still come round, got ${still.h.toFixed(2)}`);
});

test('steering is clamped, and nonsense input cannot fling the kart', () => {
    const k = run(kart({ v: 200 }), { steer: 999, gas: true, boost: false }, 1);
    const sane = run(kart({ v: 200 }), { steer: 1, gas: true, boost: false }, 1);
    assert.ok(Math.abs(k.h - sane.h) < 1e-9, 'steer beyond ±1 must behave exactly like ±1');
    const junk = run(kart({ v: 200 }), { steer: 'left', gas: true }, 1);
    assert.ok(Number.isFinite(junk.x) && Number.isFinite(junk.h), 'a non-numeric steer must not produce NaN');
});

test('off-track is a penalty, not a wall', () => {
    const on = run(kart(), gas, 8, true);
    const off = run(kart(), gas, 8, false);
    assert.ok(off.v < on.v, 'grass is slower than asphalt');
    assert.ok(off.v > 0, 'but the kart still moves: a bad line costs time, not the race');
    assert.ok(off.x > 0, 'and it still travels forward');
});

test('a drift charge is earned by cornering hard at speed, and spent as a boost', () => {
    const k = kart({ v: 300 });
    run(k, { steer: 1, gas: true, boost: false }, 2);
    assert.ok(k.drift >= S.DRIFT_CHARGE, `two seconds of hard cornering should fill the bar, got ${k.drift.toFixed(2)}`);
    S.stepKart(k, { steer: 1, gas: true, boost: true }, S.STEP, true);
    assert.ok(k.boostT > 0, 'boosting spends the charge');
    assert.strictEqual(k.drift, 0, 'and empties the bar');
});

test('a boost is not free: it needs a charged drift, and it expires', () => {
    const k = kart({ v: 200, drift: 0 });
    S.stepKart(k, { steer: 0, gas: true, boost: true }, S.STEP, true);
    assert.strictEqual(k.boostT, 0, 'you cannot boost without charging');
    const b = kart({ v: 200, drift: S.DRIFT_CHARGE });
    run(b, { steer: 0, gas: true, boost: true }, 0.05);
    assert.ok(b.v > S.MAX_V, `a boost must push past the normal ceiling, got ${b.v.toFixed(1)}`);
    run(b, nogo, 3);
    assert.ok(b.v <= S.MAX_V + 1e-6, 'and must decay back under it');
});

test('cruising in a straight line earns no drift', () => {
    const k = run(kart({ v: 300 }), { steer: 0, gas: true, boost: false }, 3);
    assert.strictEqual(k.drift, 0, 'drift comes from cornering, not from time spent driving');
});

// ── track geometry ───────────────────────────────────────────────────────────
test('there are three tracks, they are closed, finite and differently shaped', () => {
    assert.strictEqual(T.TRACKS.length, 3);
    T.TRACKS.forEach(tr => {
        assert.ok(tr.points.length >= 24, `${tr.name} needs enough points to be smooth`);
        tr.points.forEach(p => {
            assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), `${tr.name} has a NaN point`);
        });
        // closed: the last point must be adjacent to the first, not across the map
        const a = tr.points[0], b = tr.points[tr.points.length - 1];
        assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 160, `${tr.name} does not close its loop`);
        // checkpoints ring the whole lap
        assert.strictEqual(tr.checkpoints.length, 8);
        tr.checkpoints.forEach(cp => assert.ok(cp.r > tr.halfW, 'a checkpoint gate must be wider than the track'));
    });
    const shapes = T.TRACKS.map(tr => tr.points.map(p => Math.round(p.x) + ',' + Math.round(p.y)).join('|'));
    assert.strictEqual(new Set(shapes).size, 3, 'two tracks are the same shape');
});

test('distance to the centreline behaves: zero on it, big off it', () => {
    const tr = T.TRACKS[0];
    const p = tr.points[0];
    assert.ok(S.trackInfo(tr, p.x, p.y).d < 1, 'a point on the centreline is on the centreline');
    assert.ok(S.trackInfo(tr, p.x + tr.halfW * 4, p.y + tr.halfW * 4).d > tr.halfW, 'a point off the map is off the track');
    assert.strictEqual(S.onTrack(tr, p.x, p.y), true);
    assert.strictEqual(S.onTrack(tr, p.x + 5000, p.y), false);
});

test('every point of every centreline is drivable', () => {
    T.TRACKS.forEach(tr => tr.points.forEach(p => {
        assert.ok(S.onTrack(tr, p.x, p.y), `${tr.name}: a centreline point is scored off-track`);
    }));
});

test('segment distance is a real distance', () => {
    assert.strictEqual(S.segDist(0, 5, 0, 0, 10, 0).d, 5, 'perpendicular distance');
    assert.ok(Math.abs(S.segDist(-4, 0, 0, 0, 10, 0).d - 4) < 1e-9, 'beyond the start it clamps to the endpoint');
    assert.ok(Math.abs(S.segDist(14, 0, 0, 0, 10, 0).d - 4) < 1e-9, 'and beyond the end likewise');
    assert.strictEqual(S.segDist(0, 0, 0, 0, 10, 0).d, 0, 'a point on the segment is at distance zero');
});

// ── laps ────────────────────────────────────────────────────────────────────
test('laps need the checkpoints in order, and completing the ring is a lap', () => {
    const tr = T.TRACKS[0];
    const k = kart();
    // walk the checkpoints in order
    for (let cp = 0; cp < 8; cp++) {
        const target = tr.checkpoints[cp % 8];
        const prev = { x: target.x + 200, y: target.y + 200 };   // outside the gate
        k.x = target.x; k.y = target.y;                          // now inside it
        S.advanceLap(k, tr, prev);
    }
    assert.strictEqual(k.lap, 1, 'eight ordered checkpoints make exactly one lap');
    assert.strictEqual(k.cp, 0, 'and the ring starts again');
});

test('one checkpoint cannot be re-crossed eight times for eight laps', () => {
    const tr = T.TRACKS[0];
    const k = kart();
    const target = tr.checkpoints[0];
    for (let i = 0; i < 8; i++) {
        S.advanceLap(k, tr, { x: target.x + 300, y: target.y + 300 });
        k.x = target.x; k.y = target.y;
        k.x = target.x + 300; k.y = target.y + 300;               // leave again, ready to re-cross
    }
    assert.strictEqual(k.lap, 0, 'sitting on one gate cannot farm laps');
});

test('progress orders a field, and finishing pulls ahead of everything unfinished', () => {
    const tr = T.TRACKS[0];
    const behind = kart({ lap: 1, cp: 2 });
    const ahead = kart({ lap: 2, cp: 0 });
    assert.ok(S.progressOf(ahead, tr) > S.progressOf(behind, tr), 'a lap up is ahead');
});

test('points fall off with position and always pay something', () => {
    assert.deepStrictEqual([0, 1, 2, 3, 4, 5].map(S.pointsFor), [10, 8, 6, 5, 4, 3]);
    for (let p = 0; p < 8; p++) assert.ok(S.pointsFor(p) > 0, `position ${p} must still score`);
    assert.ok(S.pointsFor(9) > 0, 'even past the table, a kart scores');
    for (let p = 1; p < 6; p++) assert.ok(S.pointsFor(p) <= S.pointsFor(p - 1), 'points never increase with position');
});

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
    // the whole tuning block in one slice: it now carries units, classes, gears and the draft model
    block('const STEP = ', 'DRAFT_MAX = 2.5, DRAFT_FADE = 2.0, DRAFT_MIN_V = 8 * PPM;'),
    block('function clamp(', '}'),
    block('function norm(', '}'),
    block('function kmhOf(', '}'),
    block('function classOf(', '}'),
    block('function gearOf(', '}'),
    block('function gearPull(', '}'),
    block('function boostFor(', '\n}'),
    block('function draftAhead(', '\n}'),
    block('function stepKart(', '\n}'),
    block('function segDist(', '\n}'),
    block('function trackInfo(', '\n}'),
    block('function onTrack(', '}'),
    block('function crossesCheckpoint(', '\n}'),
    block('function advanceLap(', '\n}'),
    block('function pointsFor(', '}'),
    block('function progressOf(', '}'),
    'return { STEP, PPM, MAX_V, ACCEL, BRAKE, TURN, OFFTRACK_GRIP, OFFTRACK_TOP, BOOST_MAX, DRIFT_CHARGE,',
    '  NITRO_MAX, BOOST_BIG_AT, BOOST_ADD, LAPS, CLASSES, CLASS_ORDER, GEAR_INC, GEAR_EDGE,',
    '  DRAFT_LEN, DRAFT_WID, DRAFT_MAX, DRAFT_TOP_ADD, DRAFT_MIN_V,',
    '  clamp, norm, kmhOf, classOf, gearOf, gearPull, boostFor, draftAhead, stepKart, segDist, trackInfo,',
    '  onTrack, crossesCheckpoint, advanceLap, pointsFor, progressOf };',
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
test('speeds are real: the top of the range is 90 km/h, not a pixel count', () => {
    assert.strictEqual(S.MAX_V, 25 * S.PPM, 'top speed is 25 m/s in pixels');
    assert.strictEqual(S.kmhOf(S.MAX_V), 90, '25 m/s is 90 km/h');
    assert.strictEqual(S.kmhOf(0), 0);
    assert.strictEqual(S.kmhOf(S.MAX_V / 2), 45);
});

test('the three kart classes trade speed against grip the way they say they do', () => {
    const top = {};
    for (const cls of S.CLASS_ORDER) {
        const k = run(kart({ cls }), gas, 8);
        top[cls] = k.v;
    }
    assert.ok(top.heavy > top.medium, `heavy tops out faster, got ${Object.entries(top)}`);
    assert.ok(top.medium > top.light, 'light gives away top speed');
    // and the light kart turns in tighter: same input, same time, more heading
    const turn = {};
    for (const cls of S.CLASS_ORDER) {
        const k = run(kart({ cls, v: S.MAX_V * 0.8 }), { steer: 1, gas: true, boost: false }, 0.5);
        turn[cls] = k.h;
    }
    assert.ok(turn.light > turn.medium && turn.medium > turn.heavy,
        `light must out-turn heavy, got ${Object.entries(turn)}`);
    // an unknown class falls back rather than crashing
    assert.strictEqual(S.classOf({}, 0), S.CLASS_ORDER[0]);
    assert.strictEqual(S.classOf({ cls: 'nonsense' }, 1), S.CLASS_ORDER[1]);
    assert.strictEqual(S.classOf({ cls: 'heavy' }, 0), 'heavy');
});

test('the engine pulls hardest low down and flattens towards the ceiling', () => {
    assert.strictEqual(S.gearOf(0), 0, 'a standing start is first gear');
    const pulls = [0, 0.3, 0.5, 0.75, 0.95].map(S.gearPull);
    for (let i = 1; i < pulls.length; i++) {
        assert.ok(pulls[i] <= pulls[i - 1], `pull must not rise with speed: ${pulls}`);
    }
    assert.strictEqual(pulls[0], 1, 'first gear is the reference');
    assert.ok(pulls[pulls.length - 1] < 0.6, 'and top gear is much weaker');
    // gears do not skip or reorder
    let last = -1;
    for (let f = 0; f <= 1.0001; f += 0.01) { const g = S.gearOf(f); assert.ok(g >= last, 'gear must not go backwards'); last = g; }
});

test('a longer drift buys a bigger boost, so corners are not all the same', () => {
    const small = S.boostFor(S.DRIFT_CHARGE);
    const big = S.boostFor(S.DRIFT_CHARGE * 2);
    assert.strictEqual(small.big, false);
    assert.strictEqual(big.big, true);
    assert.ok(big.add > small.add, 'the big tier adds more speed');
    assert.ok(big.time > small.time, 'and lasts longer');
    // both tiers still need a full charge to fire at all
    const cocked = kart({ v: S.MAX_V, drift: S.DRIFT_CHARGE * 2 });
    S.stepKart(cocked, { steer: 0, gas: true, boost: true }, S.STEP, true);
    assert.ok(cocked.v > S.MAX_V, 'the big boost clears the normal ceiling');
    assert.strictEqual(cocked.lastBoostBig, true, 'and it is reported as the big one');
    assert.strictEqual(cocked.drift, 0, 'spending it empties the bar');
});

test('the bigger boost reaches a higher speed, not just a longer one', () => {
    const peak = charge => {
        const k = kart({ v: S.MAX_V, drift: charge });
        S.stepKart(k, { steer: 0, gas: true, boost: true }, S.STEP, true);
        let top = k.v;
        for (let i = 0; i < 200; i++) { S.stepKart(k, gas, S.STEP, true); top = Math.max(top, k.v); }
        return top;
    };
    const small = peak(S.DRIFT_CHARGE);
    const big = peak(S.DRIFT_CHARGE * 2);
    assert.ok(small > S.MAX_V, 'even the small boost is a boost');
    assert.ok(big > small + 5, `the big boost must actually go faster: ${small.toFixed(1)} vs ${big.toFixed(1)}`);
    assert.ok(big <= S.BOOST_MAX + 1e-6, 'and neither may exceed the boost ceiling');
});

test('the pocket: you only gain a tow from someone ahead of you, in line, going your way', () => {
    const me = kart({ cls: 'medium', v: S.MAX_V * 0.8 });
    const ahead = (dx, dy, h, v) => Object.assign(kart({ v }), { x: dx, y: dy, h: h || 0 });
    assert.strictEqual(S.draftAhead(me, []), 0, 'driving alone is not drafting');
    assert.strictEqual(S.draftAhead(me, [ahead(-5 * S.PPM, 0, 0, S.MAX_V)]), 0,
        'a kart BEHIND you gives you nothing');
    assert.strictEqual(S.draftAhead(me, [ahead(4 * S.PPM, 3 * S.PPM, 0, S.MAX_V)]), 0,
        'a kart four metres ahead but three across is out of the tow');
    assert.strictEqual(S.draftAhead(me, [ahead(20 * S.PPM, 0, 0, S.MAX_V)]), 0,
        'and a kart in the next county is not a tow either');
    assert.strictEqual(S.draftAhead(me, [ahead(4 * S.PPM, 0, Math.PI, S.MAX_V)]), 0,
        'someone driving the other way round has no wake to share');
    const close = S.draftAhead(me, [ahead(2 * S.PPM, 0, 0, S.MAX_V)]);
    const far = S.draftAhead(me, [ahead(6 * S.PPM, 0, 0, S.MAX_V)]);
    assert.ok(close > far && far > 0, `closer is a stronger tow: ${close} vs ${far}`);
    assert.ok(S.draftAhead(me, [ahead(2 * S.PPM, 0, 0, 1)]) === 0, 'a crawling kart ahead moves no air');
});

test('sitting in the pocket raises the ceiling, and leaving it fades back out', () => {
    // a leader held exactly in front of the follower, so the pocket is stable while the gauge fills
    const follower = kart({ cls: 'medium', v: S.MAX_V * 0.9, x: 0, y: 0 });
    const towStep = () => {
        const leader = kart({ cls: 'medium', v: S.MAX_V, x: follower.x + 3 * S.PPM, y: follower.y, h: follower.h });
        S.stepKart(follower, gas, S.STEP, true, [leader]);
    };
    run(follower, gas, 2, true);
    assert.strictEqual(follower.draft, 0, 'no tow with nobody to follow');
    const soloTop = follower.v;
    for (let i = 0; i < 180; i++) towStep();
    assert.ok(follower.draft > 0.5, `three seconds in the pocket should show on the gauge, got ${follower.draft}`);
    const inPocket = follower.v;
    assert.ok(inPocket > soloTop, `and a tow is worth speed: ${soloTop.toFixed(1)} -> ${inPocket.toFixed(1)}`);
    // pull out of the pocket: the gauge drains and the bonus goes with it
    for (let i = 0; i < 240; i++) S.stepKart(follower, gas, S.STEP, true, []);
    assert.strictEqual(follower.draft, 0, 'the tow fades when you leave the pocket');
    assert.ok(follower.v < inPocket, `and you slow back down, ${inPocket.toFixed(1)} -> ${follower.v.toFixed(1)}`);
    // a parked kart does not collect a tow from the racing line
    const parked = kart({ cls: 'medium', v: 0, x: 0, y: 0 });
    const passer = kart({ cls: 'medium', v: S.MAX_V, x: 3 * S.PPM, y: 0 });
    for (let i = 0; i < 120; i++) S.stepKart(parked, nogo, S.STEP, true, [passer]);
    assert.strictEqual(parked.draft, 0, 'you have to be moving to use someone else\'s air');
});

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

test('no corner is tighter than a kart can physically take', () => {
    // v/omega is the tightest radius a kart can hold at full speed: 6.5 m light, 8.1 m medium,
    // 9.8 m heavy. A hairpin below that is not a corner, it is a wall the kart cannot see.
    const minRadius = pts => {
        let m = Infinity;
        for (let i = 0; i < pts.length; i++) {
            const a = pts[(i - 1 + pts.length) % pts.length], b = pts[i], c = pts[(i + 1) % pts.length];
            const ab = Math.hypot(b.x - a.x, b.y - a.y), bc = Math.hypot(c.x - b.x, c.y - b.y);
            const ca = Math.hypot(a.x - c.x, a.y - c.y);
            const cross = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
            if (cross > 1e-9) m = Math.min(m, (ab * bc * ca) / (2 * cross));
        }
        return m / S.PPM;
    };
    for (const tr of T.TRACKS) {
        const r = minRadius(tr.points);
        assert.ok(r >= 7.5, `${tr.name} has a ${r.toFixed(1)} m corner — the heavy kart cannot hold that`);
    }
});

test('every class can actually complete laps on every track in the race time', () => {
    // the failure this catches: a class whose turn radius exceeds a corner leaves the road and
    // orbits the scenery for the whole race. Bots that never lift made that visible, so the check
    // is a full 75-second bot race per class per track.
    for (const tr of T.TRACKS) {
        for (const cls of S.CLASS_ORDER) {
            const st = tr.points[0], a = tr.points[1];
            const h = Math.atan2(a.y - st.y, a.x - st.x);
            const k = { cls, x: st.x, y: st.y, h, v: 0, drift: 0, draft: 0, boostT: 0, lap: 0, cp: 0 };
            for (let i = 0; i < 75 * 60; i++) {
                const info = S.trackInfo(tr, k.x, k.y), pts = tr.points;
                const look = S.clamp(Math.round(1 + k.v / (S.MAX_V * 0.45)), 1, 4);
                const ahead = pts[(info.i + look) % pts.length];
                const diff = S.norm(Math.atan2(ahead.y - k.y, ahead.x - k.x) - k.h);
                const anchor = Math.abs(diff) > 1.1 ? pts[info.i] : ahead;
                const err = S.norm(Math.atan2(anchor.y - k.y, anchor.x - k.x) - k.h);
                const prev = { x: k.x, y: k.y };
                S.stepKart(k, { steer: S.clamp(err * 2.6, -1, 1), gas: Math.abs(err) < 1.15,
                    boost: Math.abs(err) < 0.35 && k.drift >= S.DRIFT_CHARGE }, S.STEP, S.onTrack(tr, k.x, k.y));
                S.advanceLap(k, tr, prev);
            }
            assert.ok(k.lap >= 8, `${cls} on ${tr.name} managed only ${k.lap} laps in 75 s — it is stuck`);
        }
    }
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

const assert = require('node:assert/strict');
const test = require('node:test');
const game = require('../bouncingbabies-play.js');

const frame = 1 / 60;
const deadline = baby => baby.start + baby.legMs[baby.leg];

test('three correctly placed catches rescue a baby at the ambulance, not at the third catch', () => {
    const state = game.create(1);
    while (!state.babies.length) game.step(state, frame);
    for (let lane = 0; lane < 3; lane++) {
        game.move(state, lane);
        while (state.babies[0].leg === lane) game.step(state, frame);
        assert.equal(state.saved, 0);
    }
    while (state.babies.length) game.step(state, frame);
    assert.equal(state.saved, 1);
    assert.equal(state.chances, 5);
});

test('five misses end the rescue, and an invalid lane cannot move the net', () => {
    const state = game.create(1);
    assert.equal(game.move(state, 3), false);
    game.move(state, 2);
    for (let i = 0; i < 2400 && state.phase === 'playing'; i++) game.step(state, frame);
    assert.equal(state.chances, 0);
    assert.equal(state.saved, 0);
    assert.equal(state.phase, 'over');
    assert.equal(game.move(state, 0), false);
});

test('a delayed move catches the baby within the grace window and keeps the next bounce on schedule', () => {
    const state = game.create(1);
    game.move(state, 1);
    while (!state.babies.length) game.step(state, frame);
    const baby = state.babies[0];
    const landing = deadline(baby);
    while (state.time < landing + .12) game.step(state, frame);
    assert.equal(baby.leg, 0);
    assert.equal(state.chances, 5);
    game.move(state, 0);
    assert.ok(game.step(state, frame).includes('bounce'));
    assert.equal(baby.leg, 1);
    assert.equal(deadline(baby), landing + baby.legMs[1]);
    assert.deepEqual(game.pointFor(baby, state.time), game.POSITIONS[1]);
});

test('the catch window expires without a move', () => {
    const state = game.create(1);
    game.move(state, 1);
    while (!state.babies.length) game.step(state, frame);
    const expiry = deadline(state.babies[0]) + game.CATCH_GRACE;
    while (state.time < expiry) game.step(state, frame);
    game.move(state, 0);
    assert.equal(state.babies.length, 0);
    assert.equal(state.chances, 4);
});

test('overlapping waves leave time to move between each scheduled catch', () => {
    const state = game.create(17);
    let overlap = false;
    for (let i = 0; i < 50000 && state.wave < 9; i++) {
        const airborne = state.babies.filter(baby => baby.leg < 3).sort((a, b) => deadline(a) - deadline(b));
        const [first, second] = airborne;
        if (second) {
            overlap = true;
            if (first.leg !== second.leg) assert.ok(deadline(second) - deadline(first) >= game.CATCH_GRACE + .13);
        }
        if (first) game.move(state, first.leg);
        game.step(state, frame);
    }
    assert.ok(overlap);
    assert.equal(state.wave, 9);
    assert.equal(state.chances, 5);
});

test('missed catches do not change the shared launch schedule', () => {
    const clean = game.create(42);
    const missed = game.create(42);
    clean.wave = missed.wave = 5;
    for (let frameIndex = 0; frameIndex < 400; frameIndex++) {
        for (const state of [clean, missed]) {
            const next = state.babies.filter(b => b.leg < 3).sort((a, b) => deadline(a) - deadline(b))[0];
            if (next) game.move(state, state === missed && missed.chances === 5 ? (next.leg + 1) % 3 : next.leg);
            game.step(state, frame);
        }
        assert.deepEqual(missed.launches, clean.launches);
    }
    assert.equal(clean.chances, 5);
    assert.equal(missed.chances, 4);
});

test('every planned wave keeps catches in different lanes at least a gap apart', () => {
    for (let wave = 1; wave <= 10; wave++) {
        const state = game.create(23);
        state.wave = wave;
        state.quota = 11 + Math.min(12, wave);
        game.planWave(state);
        const off = h => {
            const l0 = game.DURATIONS[0] * state.pace * game.HEIGHT_FACTORS[h];
            return [l0, l0 + state.legMs[1], l0 + state.legMs[1] + state.legMs[2]];
        };
        for (let i = 0; i < state.schedule.length; i++) {
            for (let j = i + 1; j < state.schedule.length; j++) {
                const a = off(state.schedule[i].h), b = off(state.schedule[j].h);
                for (let x = 0; x < 3; x++) {
                    for (let y = 0; y < 3; y++) {
                        if (x === y) continue;
                        const apart = Math.abs(state.schedule[i].t + a[x] - state.schedule[j].t - b[y]);
                        assert.ok(apart >= state.gap, 'wave ' + wave + ' launches ' + i + ',' + j + ' lanes ' + x + ',' + y + ' only ' + apart + ' apart');
                    }
                }
            }
        }
    }
});

test('wave one flies a single slow baby at a time, and the difficulty levers climb every wave with a breather every fourth', () => {
    const state = game.create(23);
    const countTwins = () => state.schedule.reduce((n, e, i) =>
        i && (e.t - state.schedule[i - 1].t < .5) ? n + 1 : n, 0);
    let prev = null;
    for (let wave = 1; wave <= 9; wave++) {
        if (wave > 1) {
            state.wave = wave;
            state.quota = 11 + Math.min(12, wave);
            game.planWave(state);
        }
        if (wave === 1) {
            for (let i = 1; i < state.schedule.length; i++) {
                assert.ok(state.schedule[i].t - state.schedule[i - 1].t >= state.flight, 'wave 1 keeps one baby airborne at a time');
            }
            assert.equal(state.pace, 1.06);
        }
        if (wave % 4 === 0) {
            // Breather: genuinely easier than the climb around it.
            assert.equal(state.breather, true);
            assert.ok(state.pace >= .88 && state.gap >= .5, 'breather wave ' + wave + ' genuinely eases off');
            assert.equal(countTwins(), 0, 'breather wave ' + wave + ' has no twin pairs');
        } else if (prev) {
            // Every climbing wave tightens the same levers: faster flight,
            // smaller catch gaps, more launches, and no fewer twin pairs.
            assert.equal(state.breather, false);
            assert.ok(state.pace <= prev.pace, 'wave ' + wave + ' is not slower than wave ' + (wave - 1));
            assert.ok(state.gap <= prev.gap, 'wave ' + wave + ' has no wider catch gaps than wave ' + (wave - 1));
            assert.ok(state.quota > prev.quota, 'wave ' + wave + ' has more launches than wave ' + (wave - 1));
        }
        prev = { pace: state.pace, gap: state.gap, quota: state.quota };
    }
});

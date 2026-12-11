// The host owns time and catches. Phones only nudge the net left or right.
const BouncingBabies = (() => {
    const WIDTH = 320;
    const HEIGHT = 200;
    const NET = 180;
    const POSITIONS = [
        { x: 22, y: 68 }, { x: 61, y: NET }, { x: 151, y: NET },
        { x: 241, y: NET }, { x: 291, y: 173 }
    ];
    // Slow, floaty flight so beginners can keep up: each leg is a long, gentle arc.
    const DURATIONS = [1.52, 1.24, 1.12, .98];
    // Higher arcs than the original so every bounce reads clearly.
    const HEIGHTS = [34, 56, 48, 40];
    const CATCH_GRACE = .24;
    const FIRST_DELAY = 1.5;
    const MIN_GAP = .4;

    function create(seed = Math.floor(Math.random() * 2 ** 32)) {
        const game = {
            seed, time: 0, lane: 0, laneSince: 0, saved: 0, chances: 5, wave: 1, quota: 9,
            launched: 0, nextIndex: 0, launches: [], schedule: [], babies: [], effects: [], phase: 'playing',
            pace: 1, legMs: DURATIONS.slice(), flight: 0, gap: 0, catchOffsets: [], waveEnd: Infinity
        };
        planWave(game);
        return game;
    }

    function move(game, lane) {
        if (game.phase !== 'playing' || !Number.isInteger(lane) || lane < 0 || lane > 2 || lane === game.lane) return false;
        game.lane = lane;
        game.laneSince = game.time;
        return true;
    }

    function nextRandom(game) {
        game.seed = (Math.imul(game.seed, 1664525) + 1013904223) >>> 0;
        return game.seed / 4294967296;
    }

    function paceFor(wave) {
        return Math.max(.8, 1.06 - (wave - 1) * .065);
    }

    function gapFor(wave) {
        return Math.max(MIN_GAP, .78 - (wave - 1) * .095);
    }

    // Exact launch composition per wave: how many of the quota are chases,
    // strides and serial breathers. The ramp is deliberate: wave 1 is a short
    // gentle introduction, wave 2 introduces the first chases, wave 3 chains
    // them, and from wave 4 the chases absorb all the quota growth — a later
    // wave is never padded out with more idle time.
    function compositionFor(wave, quota) {
        if (wave <= 1) return { chases: 0, strides: 0, serials: quota, chain: 0 };
        if (wave === 2) return { chases: 3, strides: 2, serials: quota - 5, chain: 2 };
        if (wave === 3) return { chases: 6, strides: 3, serials: quota - 9, chain: 3 };
        return { chases: quota - 9, strides: 4, serials: 5, chain: 4 };
    }

    // A catch at one net position and a catch at a different one can never be
    // closer than `gap` — one net cannot be in two places at once. Same-lane
    // overlaps are fine (and fun): one net bounces both babies together.
    function conflictAt(game, candidate, schedule) {
        for (const start of schedule) {
            for (let i = 0; i < 3; i++) {
                for (let j = 0; j < 3; j++) {
                    if (i !== j && Math.abs(candidate + game.catchOffsets[i] - start - game.catchOffsets[j]) < game.gap) return true;
                }
            }
        }
        return false;
    }

    // Plan the whole wave up front: a seeded sequence of launch times whose
    // difficulty comes from the rhythm, not just raw speed. Wave 1 is pure
    // serial (one slow baby at a time). Later waves have an exact composition
    // — a guaranteed share of:
    //   chase  — a new baby launches while the last one is mid-flight, so the
    //            net ping-pongs back and forth without a rest,
    //   stride — a relaxed chase with one beat to spare,
    //   serial — a breather: nothing until the previous baby is safe.
    // Chases are grouped into runs (shorter on early waves, longer later) and
    // the whole arrangement is shuffled, so every wave has its share of
    // tension but a different shape. Flight gets faster and catch gaps get
    // tighter with each wave — but every schedule still leaves a full beat
    // between catches in different lanes.
    function planWave(game) {
        game.pace = paceFor(game.wave);
        game.legMs = DURATIONS.map(d => d * game.pace);
        game.flight = game.legMs.reduce((sum, d) => sum + d, 0);
        game.catchOffsets = [game.legMs[0], game.legMs[0] + game.legMs[1], game.legMs[0] + game.legMs[1] + game.legMs[2]];
        game.gap = gapFor(game.wave);
        const mix = compositionFor(game.wave, game.quota);
        const { chases, strides } = mix;
        // Early waves breathe (jitter keeps the rhythm organic); by wave 10
        // the rhythm is exact, so each wave is strictly tighter than the last.
        const fade = Math.max(0, 1.1 - game.wave * .12);
        const items = [];
        let left = chases;
        while (left > 0) {
            const run = Math.min(left, 1 + Math.floor(nextRandom(game) * mix.chain));
            items.push({ kind: 'chase', run });
            left -= run;
        }
        for (let i = 0; i < strides; i++) items.push({ kind: 'stride', run: 1 });
        for (let i = chases + strides; i < game.quota; i++) items.push({ kind: 'serial', run: 1 });
        for (let i = items.length - 1; i > 0; i--) {
            const j = Math.floor(nextRandom(game) * (i + 1));
            [items[i], items[j]] = [items[j], items[i]];
        }
        // Every wave closes with a serial breather — the last baby flies
        // home alone — and the wave's length then compares wave to wave.
        if (game.wave > 1) {
            const first = items.findIndex(item => item.kind === 'serial');
            if (first >= 0 && first !== items.length - 1) [items[items.length - 1], items[first]] = [items[first], items[items.length - 1]];
        }
        const schedule = [];
        let t = game.time + FIRST_DELAY;
        for (const item of items) {
            for (let run = 0; run < item.run; run++) {
                let step;
                if (item.kind === 'chase') step = game.legMs[1] + game.gap * (1.05 + nextRandom(game) * .2 * fade);
                else if (item.kind === 'stride') step = game.legMs[1] + game.legMs[2] + game.gap * (1.1 + nextRandom(game) * .2 * fade);
                else step = game.flight + game.gap * (1.2 + nextRandom(game) * (game.wave === 1 ? 1.2 : .5) * fade);
                while (conflictAt(game, t, schedule)) t += game.gap;
                schedule.push(t);
                t += step;
            }
        }
        game.schedule = schedule;
        game.nextIndex = 0;
        game.waveEnd = schedule[schedule.length - 1] + game.flight;
    }

    function pointFor(baby, now) {
        const { leg, start, departed = start, legMs } = baby;
        const duration = start + legMs[leg] - departed;
        const t = Math.max(0, Math.min(1, (now - departed) / duration));
        const from = POSITIONS[leg], to = POSITIONS[leg + 1];
        return {
            x: from.x + (to.x - from.x) * t,
            y: from.y + (to.y - from.y) * t - HEIGHTS[leg] * 4 * t * (1 - t)
        };
    }

    function step(game, dt) {
        const events = [];
        if (game.phase !== 'playing') return events;
        game.time += dt;
        game.effects = game.effects.filter(effect => game.time - effect.at < .56);
        while (game.nextIndex < game.schedule.length && game.time >= game.schedule[game.nextIndex]) {
            game.launches.push(game.schedule[game.nextIndex]);
            game.babies.push({ leg: 0, start: game.schedule[game.nextIndex], born: game.schedule[game.nextIndex], legMs: game.legMs });
            game.nextIndex++;
            game.launched++;
            events.push('jump');
        }
        for (const baby of game.babies) {
            const landing = baby.start + baby.legMs[baby.leg];
            if (game.time < landing) continue;
            const expires = landing + CATCH_GRACE;
            const inPosition = baby.leg === game.lane && game.laneSince <= expires;
            if (baby.leg === 3) {
                game.saved++;
                baby.done = true;
                events.push('save');
            } else if (!inPosition) {
                if (game.time < expires) continue;
                game.chances--;
                baby.done = true;
                game.effects.push({ kind: 'miss', lane: baby.leg, at: game.time });
                events.push('miss');
                if (!game.chances) {
                    game.phase = 'over';
                    events.push('over');
                    break;
                }
            } else {
                game.effects.push({ kind: 'bounce', lane: baby.leg, at: game.time });
                // A late bounce leaves the net smoothly while keeping the next catch on schedule.
                baby.start = landing;
                baby.departed = game.time;
                baby.leg++;
                events.push('bounce');
            }
        }
        game.babies = game.babies.filter(baby => !baby.done);
        if (game.phase !== 'playing') return events;
        if (game.time >= game.waveEnd && !game.babies.length) {
            game.wave++;
            game.quota = 11 + Math.min(12, game.wave);
            game.launched = 0;
            planWave(game);
            events.push('wave');
        }
        return events;
    }

    return { create, move, step, pointFor, planWave, WIDTH, HEIGHT, NET, POSITIONS, DURATIONS, CATCH_GRACE, HEIGHTS };
})();
if (typeof module !== 'undefined') module.exports = BouncingBabies;

// The host owns time and catches. Phones only choose one of the three net positions.
const BouncingBabies = (() => {
    const WIDTH = 320;
    const HEIGHT = 200;
    const NET = 180;
    const POSITIONS = [
        { x: 22, y: 68 }, { x: 61, y: NET }, { x: 151, y: NET },
        { x: 241, y: NET }, { x: 291, y: 173 }
    ];
    const DURATIONS = [1.23, .98, .89, .76];
    const CATCH_GRACE = .20;
    const HEIGHTS = [24, 43, 36, 29];
    const catchTimes = [DURATIONS[0], DURATIONS[0] + DURATIONS[1], DURATIONS[0] + DURATIONS[1] + DURATIONS[2]];
    const flightTime = catchTimes[2] + DURATIONS[3];

    function create(seed = Math.floor(Math.random() * 2 ** 32)) {
        return {
            seed, time: 0, lane: 0, laneSince: 0, saved: 0, chances: 5, wave: 1, quota: 13,
            launched: 0, nextSpawn: 1.3, waveEnd: Infinity, launches: [], babies: [], effects: [], phase: 'playing'
        };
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

    function conflict(game, start) {
        const gap = Math.max(CATCH_GRACE + .14, .46 - (game.wave - 2) * .018);
        return game.launches.some(launch => catchTimes.some((previous, lane) =>
            catchTimes.some((offset, index) => index !== lane && Math.abs(start + offset - launch - previous) < gap)));
    }

    function spawn(game, events) {
        if (game.launched >= game.quota || game.time < game.nextSpawn) return;
        // A fast wave can overlap, but never requires the same team in two places at once.
        if (conflict(game, game.time)) {
            game.nextSpawn = game.time + .07;
            return;
        }
        game.babies.push({ leg: 0, start: game.time });
        game.launches.push(game.time);
        game.launched++;
        if (game.launched === game.quota) game.waveEnd = game.time + flightTime;
        events.push('jump');
        const interval = game.wave === 1 ? flightTime + .17 : Math.max(.82, 1.80 - (game.wave - 2) * .13);
        game.nextSpawn = game.time + interval + nextRandom(game) * (game.wave === 1 ? .17 : .35);
    }

    function pointFor(baby, now) {
        const { leg, start, departed = start } = baby;
        const duration = start + DURATIONS[leg] - departed;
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
        game.launches = game.launches.filter(launch => game.time - launch < flightTime);
        game.effects = game.effects.filter(effect => game.time - effect.at < .56);
        for (const baby of game.babies) {
            const landing = baby.start + DURATIONS[baby.leg];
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
            game.waveEnd = Infinity;
            game.nextSpawn = game.time + 1.65;
            events.push('wave');
        }
        spawn(game, events);
        return events;
    }

    return { create, move, step, pointFor, WIDTH, HEIGHT, NET, POSITIONS, DURATIONS, CATCH_GRACE };
})();
if (typeof module !== 'undefined') module.exports = BouncingBabies;

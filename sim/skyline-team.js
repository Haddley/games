// Reproducible playtest using the shipping simulation. Run: node sim/skyline-team.js 200
const flight = require('../skyline-landing-flight.js');
const TICK = 1 / 60;
const SKILLS = {
    // Timing error uses a triangular distribution around the pilot's intended drop.
    beginner: { jitter: .22, bias: .045, skip: .27, coordinate: .2 },
    intermediate: { jitter: .12, bias: .02, skip: .13, coordinate: .6 },
    advanced: { jitter: .05, bias: .005, skip: .04, coordinate: .92 }
};

function random(seed) {
    let value = seed >>> 0;
    return () => ((value = (Math.imul(value, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function plan(pilot, skill) {
    const { plane, next } = pilot;
    const speed = plane.fast ? 150 : 103;
    return plane.buildings.filter(b => b.floors).map(building => {
        const seconds = (next() + next() - 1) * skill.jitter + skill.bias;
        return { building, x: building.x + plane.direction * speed * seconds, skip: next() < skill.skip };
    }).filter(order => (order.x - plane.x) * plane.direction >= 0)
        .sort((a, b) => plane.direction * (a.x - b.x));
}

function fly({ crewSize, skill, seed, difficulty, stage, fast = false }) {
    const settings = { crewSize, seed, difficulty, stage, fast, team: true };
    const first = flight.create(settings);
    const startingFloors = first.buildings.reduce((total, b) => total + b.floors, 0);
    const planes = [first, ...Array.from({ length: crewSize - 1 }, (_, i) =>
        flight.create({ ...settings, buildings: first.buildings, slot: i + 1 }))];
    const model = SKILLS[skill];
    const pilots = planes.map((plane, i) => ({
        plane, next: random(Math.imul(seed, 2654435761) ^ Math.imul(i + 1, 1597334677)), pass: -1, orders: []
    }));
    let clearedAt;
    let landedAt;
    let drops = 0;
    let hits = 0;
    for (let i = 0; i < 6000; i++) {
        for (const pilot of pilots) {
            const { plane } = pilot;
            if (plane.phase !== 'flying') continue;
            if (pilot.pass !== plane.passes) {
                pilot.pass = plane.passes;
                pilot.orders = plan(pilot, model);
            }
            while (pilot.orders.length && (plane.x - pilot.orders[0].x) * plane.direction >= 0) {
                const { building, skip } = pilot.orders.shift();
                if (skip || !building.floors || plane.bomb) continue;
                const incoming = planes.reduce((sum, teammate) => {
                    const bomb = teammate.bomb;
                    if (!bomb || Math.abs(bomb.x - building.x) > building.width / 2) return sum;
                    return sum + (teammate.precisionBombs && !flight.centerHit(building, bomb.x) ? 1 : teammate.bombDamage);
                }, 0);
                if (incoming >= building.floors && pilot.next() < model.coordinate) continue;
                if (flight.drop(plane)) drops++;
            }
        }
        const events = flight.stepTeam(planes, TICK);
        hits += events.filter(event => event === 'hit').length;
        if (clearedAt === undefined && first.buildings.every(b => !b.floors)) clearedAt = first.time;
        if (landedAt === undefined && events.includes('land')) landedAt = first.time;
        if (events.includes('crash') || flight.teamCleared(planes)) break;
    }
    return {
        won: flight.teamCleared(planes), drops, hits,
        cleared: 1 - first.buildings.reduce((total, b) => total + b.floors, 0) / startingFloors,
        landingWait: landedAt === undefined || clearedAt === undefined ? null : landedAt - clearedAt
    };
}

function measure(options, runs) {
    let wins = 0, cleared = 0, drops = 0, hits = 0, landingWait = 0;
    for (let seed = 1; seed <= runs; seed++) {
        const result = fly({ ...options, seed: (options.seedOffset || 0) + seed });
        wins += Number(result.won);
        cleared += result.cleared;
        drops += result.drops;
        hits += result.hits;
        if (result.won) landingWait += result.landingWait;
    }
    return {
        win: +(100 * wins / runs).toFixed(1), cleared: +(100 * cleared / runs).toFixed(1),
        accuracy: drops ? +(100 * hits / drops).toFixed(1) : 0,
        landingWait: wins ? +(landingWait / wins).toFixed(1) : null
    };
}

if (require.main === module) {
    const runs = Number(process.argv[2] || 200);
    const seedOffset = Number(process.argv[3] || 0);
    if (!Number.isSafeInteger(runs) || runs < 1) throw new Error('Supply a positive number of runs per scenario.');
    if (!Number.isSafeInteger(seedOffset) || seedOffset < 0) throw new Error('The seed offset must be a nonnegative integer.');
    const scenarios = [
        { name: 'standard city 1', difficulty: 3, stage: 1 },
        { name: 'standard city 4', difficulty: 3, stage: 4 },
        { name: 'matched city 1', stage: 1 },
        { name: 'matched city 4', stage: 4 },
        { name: 'matched city 4 fast', stage: 4, fast: true }
    ];
    console.log(runs + ' runs per crew size × skill × scenario. Win/clear/accuracy are percentages; landing wait is seconds from clearing to first touchdown.');
    const summaries = [];
    for (const { name, ...settings } of scenarios) {
        for (const [i, skill] of Object.keys(SKILLS).entries()) {
            for (let crewSize = 1; crewSize <= 4; crewSize++) {
                const difficulty = settings.difficulty ?? [1, 3, 5][i];
                summaries.push({ scenario: name, difficulty, crew: crewSize, skill,
                    ...measure({ ...settings, difficulty, skill, crewSize, seedOffset }, runs) });
            }
        }
    }
    console.table(summaries);
}

module.exports = { measure };

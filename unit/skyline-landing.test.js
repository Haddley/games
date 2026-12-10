const assert = require('node:assert/strict');
const test = require('node:test');
const CityBomber = require('../skyline-landing-flight.js');

const tick = 1 / 60;

test('the plane turns around and drops one row at the edge', () => {
    const game = CityBomber.create();
    game.x = 307;
    CityBomber.step(game, tick);
    assert.equal(game.direction, -1);
    assert.equal(game.y, 30);
    const edge = game.x;
    CityBomber.step(game, tick);
    assert.ok(game.x < edge);
    assert.equal(game.y, 30);
});

test('a bomb falls straight and another cannot be released before impact', () => {
    const game = CityBomber.create();
    const target = game.buildings.find(building => building.floors > 3);
    const floors = target.floors;
    game.x = target.x;
    assert.equal(CityBomber.drop(game), true);
    assert.equal(CityBomber.drop(game), false);
    for (let frame = 0; frame < 60 && game.bomb; frame++) CityBomber.step(game, tick);
    assert.equal(target.floors, floors - 3);
    assert.equal(game.score, 30);
    assert.equal(CityBomber.drop(game), true);
});

test('a timed run can clear and land on each difficulty at either speed', () => {
    for (const fast of [false, true]) {
        for (let difficulty = 1; difficulty <= 5; difficulty++) {
            const game = CityBomber.create({ difficulty, fast, seed: 7 });
            for (let frame = 0; frame < 4800 && game.phase === 'flying'; frame++) {
                if (game.buildings.some(b => b.floors && Math.abs(game.x - b.x) < b.width * .44)) CityBomber.drop(game);
                CityBomber.step(game, tick);
            }
            assert.equal(game.phase, 'landed', 'difficulty ' + difficulty + ', fast ' + fast);
            assert.ok(game.buildings.every(b => !b.floors));
            assert.ok(game.score > 500);
        }
    }
});

test('a teammate’s bomb clears the building before another plane reaches it', () => {
    const first = CityBomber.create();
    const second = CityBomber.create({ buildings: first.buildings, slot: 1 });
    const target = first.buildings[1];
    first.buildings.forEach(building => { building.floors = 0; });
    target.floors = 1;
    first.x = target.x;
    first.y = CityBomber.GROUND - 8;
    second.bomb = { x: target.x, y: CityBomber.GROUND - 9 };
    assert.ok(CityBomber.stepTeam([first, second], tick).includes('hit'));
    assert.equal(target.floors, 0);
    assert.equal(first.phase, 'flying');
    assert.equal(second.buildings[1].floors, 0);
});

test('a team clears the city only after all its planes land', () => {
    const first = CityBomber.create();
    const second = CityBomber.create({ buildings: first.buildings, slot: 1 });
    first.buildings.forEach(building => { building.floors = 0; });
    first.y = CityBomber.GROUND - 4;
    CityBomber.stepTeam([first, second], tick);
    assert.equal(first.phase, 'landed');
    assert.equal(CityBomber.teamCleared([first, second]), false);
    second.phase = 'crash';
    assert.equal(CityBomber.teamCleared([first, second]), false);
    second.phase = 'flying';
    second.y = CityBomber.GROUND - 4;
    CityBomber.stepTeam([first, second], tick);
    assert.equal(CityBomber.teamCleared([first, second]), true);
});

test('more teammates get taller buildings, and a four-pilot crew can clear the harder city', () => {
    const base = { difficulty: 5, fast: true, stage: 4, seed: 7 };
    const city = crewSize => CityBomber.create({ ...base, crewSize });
    const floors = game => game.buildings.reduce((sum, building) => sum + building.floors, 0);
    for (let size = 2; size <= 4; size++) assert.ok(floors(city(size)) > floors(city(size - 1)));
    const first = city(4);
    const planes = [first, ...[1, 2, 3].map(slot => CityBomber.create({ ...base, buildings: first.buildings, slot }))];
    for (let frame = 0; frame < 4800 && !CityBomber.teamCleared(planes); frame++) {
        for (const plane of planes) {
            if (plane.buildings.some(b => b.floors && CityBomber.centerHit(b, plane.x))) {
                CityBomber.drop(plane);
            }
        }
        CityBomber.stepTeam(planes, tick);
        assert.ok(planes.every(plane => plane.phase !== 'crash'));
    }
    assert.ok(CityBomber.teamCleared(planes));
});

test('bombs remove two floors with a full crew and three floors with a smaller crew', () => {
    for (const [crewSize, damage] of [[1, 3], [3, 3], [4, 2]]) {
        const game = CityBomber.create({ crewSize });
        const target = game.buildings.find(building => building.floors > 3);
        const before = target.floors;
        game.bomb = { x: target.x, y: CityBomber.GROUND - target.floors * CityBomber.FLOOR };
        assert.equal(CityBomber.step(game, tick), 'hit');
        assert.equal(target.floors, before - damage);
    }
});

test('four-pilot planes reach the runway in eight turns instead of 20', () => {
    for (const [crewSize, turns] of [[1, 20], [3, 20], [4, 8]]) {
        const game = CityBomber.create({ crewSize });
        for (const building of game.buildings) building.floors = 0;
        for (let frame = 0; frame < 4000 && game.phase === 'flying'; frame++) CityBomber.step(game, tick);
        assert.equal(game.phase, 'landed');
        assert.equal(game.passes, turns);
    }
});

test('a full crew removes one floor with a roof-edge hit', () => {
    const game = CityBomber.create({ crewSize: 4 });
    const target = game.buildings.find(building => building.floors > 3);
    const before = target.floors;
    game.bomb = { x: target.x + target.width / 2, y: CityBomber.GROUND - target.floors * CityBomber.FLOOR };
    assert.equal(CityBomber.step(game, tick), 'hit');
    assert.equal(target.floors, before - 1);
});

test('a four-pilot bomb falls more slowly and an off-center hit loses damage', () => {
    const full = CityBomber.create({ crewSize: 4 });
    const small = CityBomber.create({ crewSize: 3 });
    for (const game of [full, small]) {
        CityBomber.drop(game);
        CityBomber.step(game, .1);
    }
    assert.ok(full.bomb.y < small.bomb.y);
    const target = full.buildings.find(building => building.floors > 3);
    const before = target.floors;
    full.bomb = { x: target.x + target.width / 6, y: CityBomber.GROUND - target.floors * CityBomber.FLOOR };
    assert.equal(CityBomber.step(full, tick), 'hit');
    assert.equal(target.floors, before - 1);
});

test('a bomb can be dropped again as soon as the last one hits, while its blast is still visible', () => {
    const game = CityBomber.create();
    const target = game.buildings.find(building => building.floors > 0);
    game.bomb = { x: target.x, y: CityBomber.GROUND - target.floors * CityBomber.FLOOR };
    assert.equal(CityBomber.step(game, tick), 'hit');
    assert.equal(game.bomb, null);
    assert.ok(game.blast);
    assert.equal(CityBomber.drop(game), true);
    assert.ok(game.blast);
});

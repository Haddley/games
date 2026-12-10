const assert = require('node:assert/strict');
const test = require('node:test');
const CityBomber = require('../citybomber-flight.js');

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

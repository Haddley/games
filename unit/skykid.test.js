const test = require('node:test');
const assert = require('node:assert/strict');
const SkyKid = require('../skykid-flight.js');

function inFlight(pilots = [{ id: 'red', name: 'Red' }]) {
    const world = SkyKid.create(pilots);
    const input = new Map();
    while (world.phase === 'briefing') SkyKid.step(world, input);
    // Isolate the scenario from enemy fire and takeoff.
    world.enemies = [];
    for (const plane of world.planes) plane.takeoff = 0;
    return { world, input, plane: world.planes[0] };
}

function dropAt(world, x, owner) {
    world.bombs.push({ x, y: SkyKid.GROUND - 13, vx: 0, vy: 200, owner });
}

test('center and edge hits score separately and bank the bombing bonus at touchdown', () => {
    const { world, input, plane } = inFlight([
        { id: 'red', name: 'Red' }, { id: 'blue', name: 'Blue' }
    ]);
    const blue = world.planes[1];
    const target = world.targets[0];
    world.camera = target.x;
    for (const p of world.planes) {
        p.x = target.x;
        p.y = 200;
    }
    dropAt(world, target.x + 43, blue.id);
    SkyKid.step(world, input);
    assert.equal(target.health, 2);
    assert.equal(blue.score, 500);
    dropAt(world, target.x, plane.id);
    SkyKid.step(world, input);
    assert.equal(target.health, 0);
    assert.equal(plane.score, 1000);
    world.camera = world.route.runway;
    for (const p of world.planes) {
        p.x = world.route.runway + 30;
        p.y = SkyKid.GROUND - 13;
        p.vy = 100;
        input.set(p.id, { y: 1 });
    }
    SkyKid.step(world, input);
    assert.equal(plane.state, 'rolling');
    assert.equal(plane.bonus, 10000);
    assert.equal(blue.bonus, 2000);
    assert.equal(plane.score, 11000);
    assert.equal(blue.score, 2500);
});

test('looping blocks a hit and coalesced taps recover a spin', () => {
    const { world, input, plane } = inFlight();
    plane.y = 145;
    world.shots.push({ x: plane.x, y: plane.y, vx: 0, vy: 0 });
    input.set(plane.id, { action: 1 });
    SkyKid.step(world, input);
    assert.ok(plane.loop > 0);
    assert.equal(plane.spin, 0);
    plane.loop = 0;
    SkyKid.step(world, input);
    assert.ok(plane.spin > 0);
    input.set(plane.id, { action: 5 });
    SkyKid.step(world, input);
    assert.equal(plane.spin, 0);
    assert.equal(plane.lives, 3);
});

test('overshooting the runway consumes one life and ends the sortie', () => {
    const { world, input, plane } = inFlight();
    world.camera = world.route.runway + 340;
    plane.x = world.camera;
    plane.y = 100;
    SkyKid.step(world, input);
    assert.equal(plane.lives, 2);
    assert.equal(plane.state, 'lost');
    assert.equal(world.phase, 'results');
});

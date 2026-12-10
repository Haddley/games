// The host advances the mission in fixed 50 ms steps.
const SkyKid = (() => {
    const GROUND = 296;
    const RUNWAY = 3300;
    const missions = [
        { name: 'Border Fort', target: 1880, pickup: 670, terrain: '#557b52' },
        { name: 'Harbor Patrol', target: 2150, pickup: 920, terrain: '#33799c' },
        { name: 'Mountain Depot', target: 2380, pickup: 790, terrain: '#665962' }
    ];
    const colors = ['#ff695f', '#54c8ff'];
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    const near = (a, b, x, y) => Math.abs(a.x - b.x) < x && Math.abs(a.y - b.y) < y;

    function create(pilots, mission = 1) {
        const route = missions[mission - 1];
        const planes = pilots.map((pilot, index) => ({
            ...pilot, x: 0, y: GROUND - 12 - index * 20, color: colors[index],
            score: pilot.score || 0, lives: 3, state: 'flying', bomb: false,
            loop: 0, spin: 0, recovery: 0, grace: 1.5, cooldown: 0, action: 0
        }));
        return {
            mission, route, camera: 0, time: 0, phase: 'flight', planes, shots: [], bombs: [], bursts: [],
            pickups: planes.map((p, index) => ({ x: route.pickup, y: 235 - index * 40, id: p.id, taken: false })),
            target: { x: route.target, y: GROUND - 12, health: 3 },
            enemies: Array.from({ length: 9 + Math.min(mission, 4) }, (_, index) => ({
                x: 390 + index * 235, y: index % 3 === 2 ? GROUND - 12 : 80 + (index * 37 + (mission - 1) * 26) % 130,
                ground: index % 3 === 2, delay: 1 + index % 4 * .35, alive: true
            }))
        };
    }

    function burst(world, point, color) {
        world.bursts.push({ x: point.x, y: point.y, color, time: .4 });
    }

    function fall(world, plane) {
        burst(world, plane, plane.color);
        if (--plane.lives === 0) plane.state = 'lost';
        plane.y = 110;
        plane.grace = 2;
        plane.spin = 0;
        plane.bomb = false;
    }

    function step(world, inputs) {
        if (world.phase !== 'flight') return;
        const dt = .05;
        world.time += dt;
        world.camera += (102 + Math.min(world.mission - 1, 5) * 8) * dt;
        for (const p of world.planes) {
            if (p.state !== 'flying') continue;
            const input = inputs.get(p.id) || {};
            p.loop = Math.max(0, p.loop - dt);
            p.grace = Math.max(0, p.grace - dt);
            p.cooldown = Math.max(0, p.cooldown - dt);
            p.x = clamp(p.x + (102 + (input.x || 0) * 155) * dt, world.camera - 65, world.camera + 420);
            const action = input.action !== undefined && input.action !== p.action;
            if (action) p.action = input.action;
            if (p.spin > 0) {
                p.spin -= dt;
                p.y += 95 * dt;
                if (action && ++p.recovery >= 3) {
                    p.spin = 0;
                    p.grace = 1.2;
                } else if (p.y >= GROUND - 10 || p.spin <= 0) {
                    fall(world, p);
                }
                continue;
            }
            p.y = clamp(p.y + (input.y || 0) * 146 * dt - (p.loop ? 40 * dt : 0), 25, GROUND - 12);
            if (action && p.bomb) {
                world.bombs.push({ x: p.x, y: p.y, vy: 0, owner: p.id });
                p.bomb = false;
            } else if (action && p.loop === 0) {
                p.loop = .65;
            }
            if (input.fire && !p.cooldown) {
                world.shots.push({ x: p.x + 19, y: p.y, vx: 355, vy: 0, owner: p.id });
                p.cooldown = .19;
            }
            const pickup = world.pickups.find(item => item.id === p.id && !item.taken && near(item, p, 35, 24));
            if (pickup) {
                pickup.taken = true;
                p.bomb = true;
            }
            if (p.x >= RUNWAY && p.x <= RUNWAY + 400 && p.y >= GROUND - 21) {
                p.state = 'landed';
                p.score += 1000;
            } else if (p.x > RUNWAY + 400 || world.camera > RUNWAY + 430) {
                p.state = 'lost';
                burst(world, p, p.color);
            }
        }

        for (const enemy of world.enemies) {
            if (!enemy.alive || Math.abs(enemy.x - world.camera) > 630) continue;
            if (!enemy.ground) enemy.x -= 29 * dt;
            enemy.delay -= dt;
            const pilot = world.planes.find(p => p.state === 'flying' && Math.abs(p.x - enemy.x) < 310);
            if (pilot && enemy.delay < 0) {
                const angle = Math.atan2(pilot.y - enemy.y, pilot.x - enemy.x);
                world.shots.push({ x: enemy.x, y: enemy.y, vx: 158 * Math.cos(angle), vy: 158 * Math.sin(angle) });
                enemy.delay = enemy.ground ? 2.4 : 1.9;
            }
            for (const p of world.planes) {
                if (p.state !== 'flying' || !near(enemy, p, 24, 15)) continue;
                if (p.loop && !enemy.ground) {
                    enemy.alive = false;
                    p.score += 300;
                    burst(world, enemy, '#ffdd75');
                    break;
                }
                hit(world, p);
            }
        }

        world.shots = world.shots.filter(shot => {
            shot.x += shot.vx * dt;
            shot.y += shot.vy * dt;
            if (shot.x < world.camera - 190 || shot.x > world.camera + 780 || shot.y < 0 || shot.y > GROUND) return false;
            if (shot.owner) {
                const enemy = world.enemies.find(e => e.alive && near(e, shot, 19, 12));
                if (!enemy) return true;
                enemy.alive = false;
                world.planes.find(p => p.id === shot.owner).score += enemy.ground ? 200 : 100;
                burst(world, enemy, '#ffdd75');
            } else {
                const plane = world.planes.find(p => p.state === 'flying' && near(p, shot, 16, 10));
                if (!plane || !hit(world, plane)) return true;
            }
            return false;
        });

        world.bombs = world.bombs.filter(bomb => {
            bomb.vy += 370 * dt;
            bomb.y += bomb.vy * dt;
            bomb.x += 48 * dt;
            if (bomb.y < GROUND - 12) return true;
            const distance = Math.abs(bomb.x - world.target.x);
            if (world.target.health && distance < 88) {
                const damage = distance < 27 ? 3 : 1;
                world.target.health = Math.max(0, world.target.health - damage);
                world.planes.find(p => p.id === bomb.owner).score += world.target.health ? 1500 : 10000;
            }
            burst(world, bomb, '#ffb45d');
            return false;
        });
        world.bursts = world.bursts.filter(effect => (effect.time -= dt) > 0);
        if (world.planes.every(p => p.state !== 'flying')) world.phase = 'results';
    }

    function hit(world, p) {
        if (p.loop || p.grace || p.spin) return false;
        p.spin = 1.65;
        p.recovery = 0;
        p.bomb = false;
        burst(world, p, p.color);
        return true;
    }

    return { create, step, GROUND, RUNWAY, missionCount: missions.length };
})();
if (typeof module !== 'undefined') module.exports = SkyKid;

// Coordinates increase in the direction of flight. The screen projects them right to left.
const SkyKid = (() => {
    const WIDTH = 576;
    const HEIGHT = 448;
    const GROUND = 362;
    const ANCHOR = 314;
    const STEP = .025;
    const colors = ['#ec424a', '#256bdf'];
    const missions = [
        { name: 'Border Fort', runway: 3350, bombs: [775], targets: [[1850, 'fort']],
            hills: [[1110, 210, 49], [2450, 260, 45]], water: [] },
        { name: 'Harbor Patrol', runway: 3970, bombs: [975], targets: [[2310, 'ship']],
            hills: [[620, 200, 40], [3280, 210, 62]], water: [[1250, 3040]] },
        { name: 'Mountain Depot', runway: 4680, bombs: [920, 2480], targets: [[1580, 'fort'], [3420, 'fort']],
            hills: [[1230, 190, 62], [1980, 310, 89], [2770, 230, 56], [3830, 270, 77]], water: [] }
    ];
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    const near = (a, b, x, y) => Math.abs(a.x - b.x) < x && Math.abs(a.y - b.y) < y;
    const terrain = (route, x) => GROUND - Math.max(0, ...route.hills.map(([start, width, height]) => {
        const peak = 1 - Math.abs((x - start) / width * 2 - 1);
        return Math.floor(Math.max(0, peak) * height / 6) * 6;
    }));

    function create(pilots, mission = 1, sortie = 1) {
        const route = missions[mission - 1];
        const planes = pilots.map((pilot, index) => ({
            ...pilot, x: -48 - index * 38, y: GROUND - 12, vx: 0, vy: 0,
            color: colors[pilot.slot ?? index], slot: pilot.slot ?? index, score: pilot.score || 0,
            lives: pilot.lives ?? 3, state: 'ready', bomb: false, usedBombs: [],
            loop: 0, spin: 0, recovery: 0, grace: 0, cooldown: 0, action: 0, shotsFired: 0,
            air: 0, ground: 0, airborne: 0, direct: 0, partial: 0, bonus: 0
        }));
        const enemies = [];
        for (let x = 485, i = 0; x < route.runway - 190; x += 183, i++) {
            const kind = ['fighter', 'truck', 'fighter', 'gun', 'rear', 'tank'][i % 6];
            const sea = route.water.some(([start, end]) => x >= start && x < end);
            const grounded = kind !== 'fighter' && kind !== 'rear';
            enemies.push({
                id: i, x, start: x, kind: sea && grounded ? 'boat' : kind, grounded,
                y: grounded ? terrain(route, x) - 12 : 92 + (i * 41 + mission * 16) % 152,
                delay: .4 + i % 4 * .25, status: 'waiting', direction: kind === 'rear' ? 1 : -1
            });
        }
        return {
            mission, sortie, route, camera: 0, time: 0, countdown: 3, phase: 'briefing',
            planes, shots: [], bombs: [], bursts: [], enemies, events: [], serial: 0, entity: 0,
            targets: route.targets.map(([x, kind]) => ({ x, y: terrain(route, x), kind, health: 3, damage: [false, false, false], delay: 1.4 }))
        };
    }

    function sound(world, type, pilot) {
        world.events.push({ id: ++world.serial, type, pilot });
        if (world.events.length > 16) world.events.shift();
    }

    function burst(world, point, color, large = false, label = '') {
        world.bursts.push({ x: point.x, y: point.y, color, age: 0, large, label });
    }

    function unitBonus(count) {
        return [0, 1000, 3000, 5000, 10000, 20000][Math.min(5, Math.floor(count / 10))];
    }

    function debrief(p) {
        p.bonus = unitBonus(p.air) + unitBonus(p.ground)
            + 10000 * p.direct + 2000 * p.partial;
        p.score += p.bonus;
    }

    function crash(world, p, fuel = false) {
        burst(world, p, '#ff932c', true);
        sound(world, 'crash', p.id);
        p.lives--;
        p.bomb = false;
        p.spin = 0;
        p.vx = p.vy = 0;
        if (fuel || p.lives === 0) {
            debrief(p);
            p.state = 'lost';
        } else {
            p.state = 'respawn';
            p.respawn = 1.4;
        }
    }

    function hit(world, p) {
        if (p.loop > 0 || p.grace > 0 || p.spin > 0) return false;
        p.spin = 1.8;
        p.recovery = 0;
        p.bomb = false;
        sound(world, 'hit', p.id);
        burst(world, p, '#ffba36');
        return true;
    }

    function dropX(p) {
        const fallTime = Math.sqrt(Math.max(0, GROUND - p.y) / 185);
        return p.x + (48 + p.vx * .2) * fallTime;
    }

    function stepPlane(world, p, input, speed) {
        const { route, camera } = world;
        const actions = input.action === undefined ? 0 : clamp(input.action - p.action, 0, 5);
        if (input.action !== undefined) p.action = input.action;

        if (p.state === 'respawn') {
            p.respawn -= STEP;
            if (p.respawn <= 0) {
                p.x = camera - 35 - p.slot * 24;
                p.y = Math.min(208, terrain(route, p.x) - 64);
                p.state = 'flying';
                p.grace = 2;
            }
            return;
        }
        if (p.state === 'rolling') {
            p.vx = Math.max(0, p.vx - 138 * STEP);
            p.x = Math.min(route.runway + 310, p.x + p.vx * STEP);
            if (!p.vx) p.state = 'landed';
            return;
        }
        if (p.state !== 'flying') return;

        p.loop = Math.max(0, p.loop - STEP);
        p.grace = Math.max(0, p.grace - STEP);
        p.cooldown = Math.max(0, p.cooldown - STEP);
        const targetVx = speed + (input.x || 0) * 128;
        p.vx += (targetVx - p.vx) * .24;
        p.x = clamp(p.x + p.vx * STEP, camera + ANCHOR - WIDTH + 24, camera + ANCHOR - 24);
        const floor = terrain(route, p.x) - 12;
        if (p.spin > 0) {
            p.spin -= STEP;
            p.recovery += actions;
            p.y += (162 - Math.min(p.recovery, 4) * 27) * STEP;
            if (p.y >= floor || p.spin <= 0) crash(world, p);
            else if (p.recovery >= 4) {
                p.spin = 0;
                p.vy = -65;
                p.grace = 1.4;
                sound(world, 'recover', p.id);
            }
            return;
        }

        if (p.takeoff > 0) {
            p.takeoff = Math.max(0, p.takeoff - STEP);
            p.y = Math.max(228 - p.slot * 25, p.y - (input.y < 0 ? 150 : 102) * STEP);
        } else {
            const seconds = Math.floor(p.airborne);
            p.airborne += STEP;
            if (Math.floor(p.airborne) > seconds) p.score += 10;
            const targetVy = p.loop > 0 ? -74 : (input.y || 0) * 172;
            p.vy += (targetVy - p.vy) * .34;
            p.y = Math.max(55, p.y + p.vy * STEP);
            if (p.x > route.runway + 322) {
                crash(world, p, true);
                return;
            }
            if (p.y >= floor) {
                if (p.x >= route.runway && p.x <= route.runway + 310) {
                    p.y = floor;
                    p.state = 'rolling';
                    p.vx = Math.max(64, p.vx);
                    debrief(p);
                    sound(world, 'land', p.id);
                } else {
                    crash(world, p);
                }
                return;
            }
        }

        if (actions && p.bomb) {
            world.bombs.push({ id: ++world.entity, x: p.x, y: p.y, vx: 48 + p.vx * .2, vy: 0, owner: p.id });
            p.bomb = false;
            sound(world, 'drop', p.id);
        } else if (actions && p.loop === 0 && p.takeoff === 0 && p.y > 100) {
            p.loop = .65;
            sound(world, 'loop', p.id);
        }
        if (input.fire && !p.cooldown && p.loop === 0) {
            world.shots.push({ id: ++world.entity, x: p.x + 17, y: p.y, vx: 418, vy: p.vy * .82, owner: p.id });
            p.cooldown = .18;
            p.shotsFired++;
            sound(world, 'fire', p.id);
        }
        const pickup = route.bombs.findIndex((x, i) => !p.usedBombs.includes(i) && near(p, { x, y: terrain(route, x) - 37 }, 41, 27));
        if (!p.bomb && pickup !== -1) {
            p.usedBombs.push(pickup);
            p.bomb = true;
            sound(world, 'pickup', p.id);
        }
    }

    function shootEnemy(world, enemy, pilot, speed) {
        const angle = Math.atan2(pilot.y - enemy.y, pilot.x - enemy.x);
        world.shots.push({
            id: ++world.entity, x: enemy.x, y: enemy.y - 5, vx: speed * Math.cos(angle), vy: speed * Math.sin(angle),
            fuse: enemy.kind === 'gun' || enemy.kind === 'boat' ? .65 : 0
        });
    }

    function updateEnemies(world) {
        const { camera, planes } = world;
        const flyers = planes.filter(p => p.state === 'flying');
        for (const enemy of world.enemies) {
            if (enemy.status === 'waiting' && enemy.start < camera + 555) {
                if (enemy.kind === 'rear' && camera < enemy.start - 155) continue;
                if (enemy.kind === 'rear') enemy.x = camera - 160;
                enemy.status = 'active';
            }
            if (enemy.status !== 'active') continue;
            if (enemy.x < camera - 215 || enemy.x > camera + 730) {
                enemy.status = 'gone';
                continue;
            }
            if (enemy.grounded) enemy.y = terrain(world.route, enemy.x) - 12;
            else {
                enemy.x += enemy.direction * (enemy.kind === 'rear' ? 183 : 49) * STEP;
                enemy.y += Math.sin(world.time * 3 + enemy.id) * 37 * STEP;
            }
            enemy.delay -= STEP;
            const pilot = flyers.find(p => Math.abs(p.x - enemy.x) < 236);
            if (pilot && enemy.kind !== 'truck' && enemy.delay <= 0) {
                shootEnemy(world, enemy, pilot, enemy.grounded ? 160 : 144);
                enemy.delay = (enemy.grounded ? 2.4 : 1.9) - world.mission * .13;
            }
            for (const p of flyers) {
                if (!near(enemy, p, 22, 12)) continue;
                if (p.loop && !enemy.grounded) {
                    defeat(world, enemy, p);
                    break;
                }
                hit(world, p);
            }
        }
        for (const target of world.targets) {
            if (!target.health || Math.abs(camera - target.x) > 520) continue;
            target.delay -= STEP;
            const pilot = flyers.find(p => Math.abs(p.x - target.x) < 200);
            if (pilot && target.delay <= 0) {
                shootEnemy(world, target, pilot, 156);
                target.delay = 1.9;
            }
        }
    }

    function defeat(world, enemy, p) {
        enemy.status = 'gone';
        p[enemy.grounded ? 'ground' : 'air']++;
        const points = enemy.kind === 'tank' ? 200 : 100;
        p.score += points;
        burst(world, enemy, '#ffce45', false, '+' + points);
        sound(world, 'burst', p.id);
    }

    function updateShots(world) {
        const fragments = [];
        world.shots = world.shots.filter(shot => {
            shot.x += shot.vx * STEP;
            shot.y += shot.vy * STEP;
            if (shot.x < world.camera - 210 || shot.x > world.camera + 750 || shot.y < 32 || shot.y > terrain(world.route, shot.x) + 2) return false;
            if (shot.fuse > 0) {
                shot.fuse -= STEP;
                if (shot.fuse <= 0) {
                    burst(world, shot, '#fff1a2');
                    for (let i = 0; i < 6; i++) {
                        const a = i * Math.PI / 3;
                        fragments.push({ id: ++world.entity, x: shot.x, y: shot.y, vx: 104 * Math.cos(a), vy: 104 * Math.sin(a), life: .52 });
                    }
                    return false;
                }
            }
            if (shot.life !== undefined && (shot.life -= STEP) <= 0) return false;
            if (shot.owner) {
                const enemy = world.enemies.find(e => e.status === 'active' && near(e, shot, 19, 13));
                if (!enemy) return true;
                defeat(world, enemy, world.planes.find(p => p.id === shot.owner));
                return false;
            }
            const plane = world.planes.find(p => p.state === 'flying' && near(p, shot, 15, 10));
            return !plane || !hit(world, plane);
        }).concat(fragments);
    }

    function updateBombs(world) {
        world.bombs = world.bombs.filter(bomb => {
            bomb.vy += 370 * STEP;
            bomb.y += bomb.vy * STEP;
            bomb.x += bomb.vx * STEP;
            if (bomb.y < terrain(world.route, bomb.x) - 9) return true;
            const p = world.planes.find(plane => plane.id === bomb.owner);
            const target = world.targets.find(t => t.health && Math.abs(bomb.x - t.x) < 67);
            let label = '';
            if (target) {
                const direct = Math.abs(bomb.x - target.x) < 22;
                const side = bomb.x > target.x ? 0 : 2;
                if (direct || !target.damage[side]) {
                    if (direct) target.damage.fill(true);
                    else target.damage[side] = true;
                    target.health = target.damage.filter(piece => !piece).length;
                    p[direct ? 'direct' : 'partial']++;
                    p.score += direct ? 1000 : 500;
                    label = direct ? 'DIRECT HIT!' : 'PARTIAL HIT';
                }
            }
            for (const enemy of world.enemies) {
                if (enemy.grounded && enemy.status === 'active' && near(enemy, bomb, 53, 23)) defeat(world, enemy, p);
            }
            burst(world, bomb, '#ff9828', true, label);
            sound(world, 'explode', p.id);
            return false;
        });
    }

    function step(world, inputs) {
        if (world.phase === 'results') return;
        if (world.phase === 'briefing') {
            world.countdown = Math.max(0, world.countdown - STEP);
            if (world.countdown <= .0001) {
                world.phase = 'flight';
                for (const p of world.planes) {
                    p.state = 'flying';
                    p.takeoff = 1.2 + p.slot * .24;
                }
                sound(world, 'takeoff');
            }
            return;
        }

        const speed = 103 + world.mission * 6;
        world.time += STEP;
        if (world.planes.some(p => p.state === 'flying' || p.state === 'respawn')) world.camera += speed * STEP;
        for (const p of world.planes) stepPlane(world, p, inputs.get(p.id) || {}, speed);
        updateEnemies(world);
        updateShots(world);
        updateBombs(world);
        world.bursts = world.bursts.filter(effect => (effect.age += STEP) < (effect.label ? 1.15 : .43));

        if (world.planes.every(p => p.state === 'landed' || p.state === 'lost') && !world.bombs.length) {
            world.phase = 'results';
            sound(world, world.planes.some(p => p.state === 'landed') ? 'clear' : 'gameOver');
        }
    }

    return { create, step, terrain, dropX, WIDTH, HEIGHT, GROUND, ANCHOR, STEP, missionCount: missions.length };
})();
if (typeof module !== 'undefined') module.exports = SkyKid;

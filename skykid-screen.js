// Original pixel sprites and scenery, drawn directly into the arcade playfield.
const SkyKidScreen = (() => {
    const { WIDTH, HEIGHT, GROUND, ANCHOR, terrain, dropX } = SkyKid;
    const biplane = [
        '.......#######...',
        '.....RRRRRRRRRR..',
        '....R..D..R......',
        '..D....DWHR..R...',
        '..DRRRRRRRRRRRRR.',
        'DWRRRRRRRRRRRRD..',
        '..DDDDDDDDDD.D...',
        '...RRRRRRRRR.....',
        '.....#...#.......'
    ];

    function renderer(canvas) {
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;

        function rect(x, y, w, h, fill) {
            ctx.fillStyle = fill;
            ctx.fillRect(Math.round(x), Math.round(y), w, h);
        }

        function text(label, x, y, size = 18, fill = '#fff6d7', align = 'center') {
            ctx.font = '900 ' + size + 'px monospace';
            ctx.textAlign = align;
            ctx.fillStyle = '#162132';
            ctx.fillText(label, Math.round(x + 2), Math.round(y + 2));
            ctx.fillStyle = fill;
            ctx.fillText(label, Math.round(x), Math.round(y));
        }

        function plane(x, y, color, angle = 0, reverse = false, scale = 2) {
            ctx.save();
            ctx.translate(Math.round(x), Math.round(y));
            ctx.rotate(angle);
            if (reverse) ctx.scale(-1, 1);
            const palette = { R: color, D: '#784444', W: '#fff8db', H: '#f0b650', '#': '#3e3348' };
            biplane.forEach((row, iy) => [...row].forEach((pixel, ix) => {
                if (pixel !== '.') rect((ix - 8) * scale, (iy - 4) * scale, scale, scale, palette[pixel]);
            }));
            ctx.restore();
        }

        function cloud(x, y, size) {
            rect(x + 6 * size, y + 23 * size, 48 * size, 9 * size, '#9cc9ce');
            rect(x, y + 10 * size, 60 * size, 13 * size, '#fff8eb');
            rect(x + 3 * size, y + 6 * size, 54 * size, 20 * size, '#fff8eb');
            rect(x + 10 * size, y + 3 * size, 41 * size, 25 * size, '#fff8eb');
            rect(x + 19 * size, y, 23 * size, 14 * size, '#fff8eb');
        }

        function scenery(s, at) {
            rect(0, 0, WIDTH, HEIGHT, '#16becb');
            for (let i = 0; i < 7; i++) {
                const x = ((i * 119 + s.camera * .17) % 800) - 105;
                cloud(x, 60 + i % 4 * 47, i % 2 ? .7 : 1);
            }
            const t = s.camera * .35;
            for (let x = 0; x < WIDTH; x += 6) {
                const y = 319 - Math.floor((Math.sin((x - t) / 55) + 1) * 4) * 6;
                rect(x, y, 6, 80, '#247f82');
            }
            for (let x = 0; x < WIDTH; x += 4) {
                const wx = s.camera + ANCHOR - x;
                const y = terrain(s.route, wx);
                const wet = s.route.water.some(([start, end]) => wx >= start && wx < end);
                rect(x, y, 4, HEIGHT - y, wet ? '#237ab7' : '#ac6745');
                rect(x, y, 4, 5, wet ? '#9df3fc' : '#e0a638');
                if (Math.floor(wx / 13) % 4 === 0) rect(x, y + 13, 4, 2, wet ? '#50c8ef' : '#d9944c');
            }
            for (let wx = Math.max(170, Math.floor((s.camera + ANCHOR - WIDTH) / 135) * 135); wx < s.camera + ANCHOR; wx += 135) {
                const nearTower = s.targets.some(target => Math.abs(target.x - wx) < 92);
                if (nearTower || wx > s.route.runway - 65 || s.route.water.some(([start, end]) => wx >= start && wx < end)) continue;
                const tx = at(wx);
                const ty = terrain(s.route, wx);
                rect(tx - 2, ty - 14, 5, 14, '#804a35');
                rect(tx - 11, ty - 27, 23, 16, '#489753');
                rect(tx - 6, ty - 34, 13, 13, '#88ca44');
                rect(tx - 11, ty - 13, 12, 5, '#347856');
            }
            runway(-230, 30, at, false);
            runway(s.route.runway, s.route.runway + 310, at, true);
        }

        function runway(start, end, at, landing) {
            const x = at(end);
            const w = end - start;
            rect(x, GROUND - 5, w, 15, '#744237');
            rect(x, GROUND - 5, w, 3, '#ffdd87');
            for (let i = 6; i < w - 8; i += 22) rect(x + i, GROUND + 3, 12, 2, '#e8b686');
            for (const edge of [x + 6, x + w - 9]) {
                rect(edge, GROUND - 23, 2, 18, '#5a342d');
                rect(edge, GROUND - 23, 12, 7, '#f54942');
            }
            text(landing ? 'LAND HERE ↓' : 'TAKEOFF', x + w / 2, GROUND + 31, 15, '#fffbd2');
        }

        function target(t, x) {
            const { y, health } = t;
            if (t.kind === 'ship') {
                rect(x - 72, y - 12, 144, 13, health ? '#394b62' : '#46616a');
                rect(x - 63, y - 22, 124, 10, '#5d7791');
                if (health) {
                    rect(x - 20, y - 38, 40, 20, '#738da4');
                    rect(x - 3, y - 52, 5, 17, '#334359');
                    rect(x - 16, y - 43, 32, 5, '#334359');
                    rect(x - 12, y - 35, 24, 4, '#f0da97');
                }
            } else {
                for (let i = 0; i < 3; i++) {
                    const h = t.damage[i] ? 9 : i === 1 ? 42 : 29;
                    const left = x - 66 + i * 44;
                    rect(left, y - h, 42, h, '#6a7187');
                    rect(left, y - h, 42, 4, '#aab1c7');
                    for (let j = 4; j < 40; j += 12) rect(left + j, y - h + 8, 7, 5, '#3b4257');
                }
            }
            if (health) {
                rect(x - 2, y - 15, 4, 12, '#ffdc66');
                rect(x - 6, y - 11, 12, 4, '#ffdc66');
            }
        }

        function groundUnit(e, x) {
            const { y, kind } = e;
            const color = kind === 'truck' ? '#4577a9' : '#596451';
            rect(x - 16, y, 32, 7, color);
            rect(x - 9, y - 7, 15, 8, color);
            if (kind !== 'truck') rect(x - 17, y - 8, 15, 3, '#333d40');
            rect(x - 13, y + 7, 26, 4, '#333848');
            for (let i = -9; i <= 9; i += 9) rect(x + i, y + 8, 3, 2, '#a18e72');
        }

        function hud(s, top) {
            rect(0, 0, WIDTH, 38, '#132039');
            const score = n => String(n).padStart(6, '0');
            text('1UP ' + score(s.planes[0]?.score || 0), 12, 24, 18, '#ff8d80', 'left');
            text('TOP ' + score(Math.max(top, ...s.planes.map(p => p.score))), WIDTH / 2, 24, 18, '#ffdf76');
            if (s.planes[1]) text('2UP ' + score(s.planes[1].score), WIDTH - 12, 24, 18, '#82c6ff', 'right');
            rect(0, HEIGHT - 34, WIDTH, 34, '#132039');
            for (const p of s.planes) {
                const x = p.slot === 0 ? 13 : WIDTH - 83;
                plane(x + 10, HEIGHT - 17, p.color, 0, false, 1.2);
                text('×' + p.lives, x + 27, HEIGHT - 11, 16, '#fff6d7', 'left');
                if (p.bomb) rect(x + 53, HEIGHT - 25, 9, 15, '#ffcf54');
            }
            const x = WIDTH / 2 - 104;
            rect(x, HEIGHT - 20, 208, 4, '#4b5b71');
            const progress = Math.max(0, Math.min(1, s.camera / s.route.runway));
            rect(x, HEIGHT - 20, 208 * progress, 4, '#ffdd74');
            for (const t of s.targets) rect(x + t.x / s.route.runway * 208, HEIGHT - 24, 3, 12, t.health ? '#fa776b' : '#81c57f');
        }

        return function draw(s, previous, mix, top) {
            const blend = (a, b) => a + (b - a) * mix;
            const camera = previous ? blend(previous.camera, s.camera) : s.camera;
            const at = x => ANCHOR - (x - camera);
            scenery({ ...s, camera }, at);
            for (const t of s.targets) target(t, at(t.x));
            for (const [i, x] of s.route.bombs.entries()) {
                if (s.planes.every(p => p.usedBombs.includes(i) || p.state === 'landed' || p.state === 'lost')) continue;
                const y = terrain(s.route, x) - 37;
                rect(at(x) - 11, y - 6, 22, 12, '#d9953e');
                rect(at(x) - 8, y - 10, 16, 20, '#ffe17d');
                text('BOMB', at(x), y - 15, 13);
            }
            for (const e of s.enemies) {
                if (e.status !== 'active') continue;
                const old = previous?.enemies.find(enemy => enemy.id === e.id && enemy.status === 'active');
                const x = at(old ? blend(old.x, e.x) : e.x);
                const y = old ? blend(old.y, e.y) : e.y;
                if (e.grounded) groundUnit(e, x);
                else plane(x, y, '#8895af', 0, e.direction < 0);
            }
            for (const shot of s.shots) {
                const old = previous?.shots.find(point => point.id === shot.id);
                rect(at(old ? blend(old.x, shot.x) : shot.x) - 3, (old ? blend(old.y, shot.y) : shot.y) - 2,
                    shot.fuse > 0 ? 7 : 5, shot.fuse > 0 ? 5 : 3, shot.owner ? '#fff9a0' : '#a82d52');
            }
            for (const b of s.bombs) {
                const old = previous?.bombs.find(point => point.id === b.id);
                rect(at(old ? blend(old.x, b.x) : b.x) - 5, old ? blend(old.y, b.y) : b.y, 10, 11, '#393248');
            }
            for (const p of s.planes) {
                if (p.state === 'lost' || p.state === 'respawn') continue;
                if (p.grace > 0 && Math.floor(s.time * 9) % 2) continue;
                const old = previous?.planes.find(plane => plane.id === p.id && plane.state === p.state);
                const x = at(old ? blend(old.x, p.x) : p.x);
                const y = old ? blend(old.y, p.y) : p.y;
                const angle = p.loop ? (1 - p.loop / .65) * Math.PI * 2 : p.spin ? s.time * 16 : -p.vy * .0024;
                plane(x, y, p.color, angle);
                if (p.bomb) {
                    rect(x - 4, y + 10, 10, 5, '#ffcb5c');
                    if (s.targets.some(t => t.health && Math.abs(p.x - t.x) < 220)) {
                        const dx = dropX(p);
                        rect(at(dx) - 2, terrain(s.route, dx) - 5, 4, 10, '#fff3ac');
                    }
                }
                if (p.spin) text('TAP LOOP ' + p.recovery + '/4', x, y - 23, 14, '#fff168');
                else if (s.planes.length > 1 && p.state !== 'landed') text(p.slot + 1 + 'P', x, y - 17, 13, '#fff4db');
            }
            for (const effect of s.bursts) {
                if (effect.age < .43) {
                    const radius = (4 + effect.age * 40) * (effect.large ? 1.9 : 1);
                    const x = at(effect.x);
                    rect(x - radius, effect.y - radius * .38, radius * 2, radius * .76, effect.color);
                    rect(x - radius * .42, effect.y - radius, radius * .84, radius * 1.8, effect.color);
                    rect(x - radius * .35, effect.y - radius * .35, radius * .7, radius * .7, '#fffaa5');
                }
                if (effect.label) text(effect.label, Math.min(WIDTH - 95, Math.max(95, at(effect.x))), effect.y - 22 - effect.age * 26, 16);
            }
            hud(s, top);
            if (s.phase === 'briefing') {
                if (s.countdown > .9) {
                    rect(0, 38, WIDTH, HEIGHT - 72, '#16becb');
                    text('MISSION ' + s.mission, WIDTH / 2, 136, 24, '#fff5dd');
                    text(s.targets.length > 1 ? 'BOMB BOTH TARGETS' : 'BOMB THIS TARGET', WIDTH / 2, 176, 21, '#ffe77e');
                    s.targets.forEach((t, i) => target({ ...t, y: 270 }, WIDTH / 2 + (i - (s.targets.length - 1) / 2) * 165));
                    text(s.route.name.toUpperCase(), WIDTH / 2, 328, 18);
                } else {
                    text('READY', WIDTH / 2, 141, 30, '#ffe77e');
                }
            } else if (s.phase === 'flight') {
                const firstBomb = s.route.bombs.some(x => x - s.camera > 150 && x - s.camera < 425);
                const landing = s.route.runway - s.camera < 490 && s.planes.some(p => p.state === 'flying');
                if (s.planes.some(p => p.takeoff > 0)) text('TAKE OFF!', WIDTH / 2, 141, 26, '#ffe77e');
                else if (firstBomb || landing) text(landing ? 'APPROACHING RUNWAY' : 'GET THE BOMB', WIDTH / 2, 73, 20, '#ffe77e');
            }
        };
    }

    return { renderer };
})();

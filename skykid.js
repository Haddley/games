(() => {
    const $ = id => document.getElementById(id);
    const prefix = 'skykid-';
    const pilotId = Math.random().toString(36).slice(2);
    const pilots = new Map();
    const inputs = new Map();
    const guests = new Map();
    const held = new Map();
    const canvas = $('sky');
    const ctx = canvas.getContext('2d');
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyX'];
    let mode = '';
    let code = '';
    let hostLink;
    let world;
    let state = { phase: 'menu' };
    let action = 0;
    let ticks = 0;

    function pilotName() {
        return $('pilot').value.trim().slice(0, 16) || 'Pilot';
    }

    function show(next) {
        state = next;
        const phase = next.phase;
        const own = next.planes?.find(p => p.id === pilotId);
        $('menu').hidden = phase !== 'menu';
        $('lobby').hidden = phase !== 'lobby';
        $('flight').hidden = phase !== 'flight' && phase !== 'results';
        $('results').hidden = phase !== 'results';
        $('controls').hidden = phase !== 'flight' || own?.state !== 'flying';
        $('keys').hidden = $('controls').hidden;
        if (phase === 'lobby') {
            $('room').textContent = 'Room ' + code;
            $('roster').textContent = next.pilots.map(p => p.name).join(' · ') || 'Waiting for pilots…';
            $('launch').hidden = mode === 'guest';
            $('launch').disabled = next.pilots.length === 0;
        }
        if (next.planes) {
            $('players').textContent = next.route.name + ' · ' + next.planes.map(p => {
                const condition = p.state === 'flying'
                    ? p.spin > 0 ? 'RECOVER!' : p.bomb ? 'Bomb ready' : p.lives + ' lives'
                    : p.state;
                return p.name + '  ' + p.score + '  (' + condition + ')';
            }).join('  ·  ');
            if (phase === 'results') {
                const landed = next.planes.some(p => p.state === 'landed');
                const final = next.mission === SkyKid.missionCount;
                $('result').textContent = landed ? final ? 'Campaign complete' : 'Mission complete' : 'No pilots reached the runway';
                $('next').hidden = mode === 'guest' || !landed || final;
                $('again').hidden = mode === 'guest';
            }
        }
    }

    function publish() {
        const snapshot = world || { phase: 'lobby', pilots: [...pilots.values()] };
        show(snapshot);
        for (const conn of guests.values()) {
            if (conn.open) conn.send({ type: 'state', snapshot });
        }
    }

    function showQr() {
        if (typeof qrcode !== 'function') return;
        const url = new URL(location.href);
        url.search = '';
        url.searchParams.set('room', code);
        const qr = qrcode(0, 'M');
        qr.addData(url.href);
        qr.make();
        const img = new Image();
        img.src = qr.createDataURL(4);
        img.alt = 'Scan to join room ' + code;
        $('join-qr').replaceChildren(img);
    }

    function reset(message) {
        $('notice').textContent = message;
        mode = '';
        hostLink = null;
        held.clear();
        show({ phase: 'menu' });
    }

    function bindGuest(conn) {
        let id;
        conn.on('data', msg => {
            if (!msg || typeof msg !== 'object') return;
            if (!id && msg.type === 'join') {
                if (typeof msg.id !== 'string' || !/^[a-z0-9]{4,20}$/.test(msg.id) || msg.id === pilotId) return;
                const known = pilots.has(msg.id);
                if ((!known && (world || pilots.size >= 2)) || guests.has(msg.id)) {
                    conn.send({ type: 'error', message: 'This room is full or already flying.' });
                    return;
                }
                id = msg.id;
                pilots.set(id, { id, name: String(msg.name || 'Pilot').trim().slice(0, 16) || 'Pilot' });
                guests.set(id, conn);
                publish();
            } else if (id && msg.type === 'input') {
                inputs.set(id, {
                    x: Math.sign(Number(msg.x)) || 0, y: Math.sign(Number(msg.y)) || 0,
                    fire: msg.fire === true, action: Number.isSafeInteger(msg.action) ? msg.action : 0,
                    received: performance.now()
                });
            }
        });
        conn.on('close', () => {
            if (!id) return;
            guests.delete(id);
            inputs.delete(id);
            if (!world) pilots.delete(id);
            publish();
        });
    }

    function openRoom(tv) {
        if (mode) return;
        if (typeof Peer !== 'function') {
            $('notice').textContent = 'Online rooms are unavailable. You can still play solo.';
            return;
        }
        mode = 'opening';
        code = makeRoomCode();
        $('notice').textContent = 'Opening room…';
        const peer = hostPeer(prefix + code, {
            onOpen() {
                if (mode !== 'opening') return;
                mode = tv ? 'tv' : 'host';
                if (!tv) pilots.set(pilotId, { id: pilotId, name: pilotName() });
                $('notice').textContent = '';
                showQr();
                publish();
            },
            onConnection: bindGuest,
            onFatalError() {
                if (mode === 'opening') {
                    peer.destroy();
                    reset('Could not open the room.');
                } else {
                    $('notice').textContent = 'The room broker disconnected.';
                }
            }
        });
    }

    function join(event) {
        event.preventDefault();
        if (mode) return;
        code = $('code').value.trim().toUpperCase();
        if (!/^[A-Z]{4}$/.test(code) || typeof Peer !== 'function') {
            $('notice').textContent = typeof Peer === 'function' ? 'Enter a four-letter room code.' : 'Online rooms are unavailable.';
            return;
        }
        mode = 'guest';
        $('join-qr').replaceChildren();
        $('notice').textContent = 'Joining room ' + code + '…';
        joinPeer({
            hostFullId: prefix + code,
            onReady(peer, id, conn, fail) {
                hostLink = conn;
                conn.on('open', () => conn.send({ type: 'join', id: pilotId, name: pilotName() }));
                conn.on('error', fail);
                conn.on('data', msg => {
                    if (msg.type === 'error') {
                        reset(msg.message);
                        return;
                    }
                    if (msg.type === 'state' && mode === 'guest' && hostLink === conn) {
                        $('notice').textContent = '';
                        show(msg.snapshot);
                    }
                });
            },
            onLost() {
                held.clear();
                hostLink = null;
            },
            onGiveUp() {
                reset('Could not connect to room ' + code + '.');
            }
        });
    }

    function start(mission, carryScores = false) {
        if (mode === 'guest') return;
        for (const id of pilots.keys()) {
            if (id !== pilotId && !guests.has(id)) pilots.delete(id);
        }
        if (!pilots.size) {
            world = null;
            publish();
            return;
        }
        const previous = world;
        const roster = [...pilots.values()].map(p => ({
            ...p, score: carryScores ? previous.planes.find(plane => plane.id === p.id)?.score || 0 : 0
        }));
        world = SkyKid.create(roster, mission);
        for (const plane of world.planes) plane.action = plane.id === pilotId ? action : inputs.get(plane.id)?.action || 0;
        held.clear();
        publish();
    }

    function press(key, source) {
        if (held.has(source)) return;
        if (key === 'KeyX') action++;
        held.set(source, key);
    }

    $('menu').addEventListener('submit', join);
    $('host').onclick = () => openRoom(false);
    $('tv').onclick = () => openRoom(true);
    $('solo').onclick = () => {
        if (mode) return;
        mode = 'solo';
        $('notice').textContent = '';
        pilots.set(pilotId, { id: pilotId, name: pilotName() });
        start(1);
    };
    $('launch').onclick = () => start(1);
    $('again').onclick = () => start(1);
    $('next').onclick = () => {
        if (world.mission < SkyKid.missionCount) start(world.mission + 1, true);
    };
    $('code').value = (new URLSearchParams(location.search).get('room') || '').slice(0, 4);
    document.addEventListener('keydown', event => {
        if ($('controls').hidden || !keys.includes(event.code) || event.target instanceof HTMLInputElement) return;
        event.preventDefault();
        if (!event.repeat) press(event.code, event.code);
    });
    document.addEventListener('keyup', event => held.delete(event.code));
    window.addEventListener('blur', () => held.clear());
    for (const button of $('controls').querySelectorAll('button')) {
        button.onpointerdown = event => {
            event.preventDefault();
            button.setPointerCapture(event.pointerId);
            press(button.dataset.key, event.pointerId);
        };
        button.onlostpointercapture = event => held.delete(event.pointerId);
    }

    setInterval(() => {
        const down = new Set(held.values());
        const input = {
            x: Number(down.has('ArrowLeft')) - Number(down.has('ArrowRight')),
            y: Number(down.has('ArrowDown')) - Number(down.has('ArrowUp')),
            fire: down.has('Space'), action
        };
        if (mode === 'guest') {
            if (hostLink?.open) hostLink.send({ type: 'input', ...input });
        } else if (world?.phase === 'flight') {
            inputs.set(pilotId, input);
            for (const [id, remote] of inputs) {
                if (performance.now() - remote.received > 600) inputs.delete(id);
            }
            SkyKid.step(world, inputs);
            if (++ticks % 2 === 0 || world.phase === 'results') publish();
        }
    }, 50);

    function rect(x, y, width, height, color) {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, width, height);
    }

    function text(value, x, y, color = '#142541') {
        ctx.fillStyle = color;
        ctx.font = 'bold 14px monospace';
        ctx.fillText(value, x, y);
    }

    function plane(x, y, color, angle = 0, enemy = false) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        if (enemy) ctx.scale(-1, 1);
        rect(-17, -3, 32, 9, color);
        rect(-18, -13, 4, 26, '#273a58');
        rect(-7, -11, 21, 4, color);
        rect(-4, 7, 20, 4, color);
        rect(4, -7, 4, 16, '#4d322e');
        rect(13, -8, 6, 8, '#fff2c2');
        rect(14, -3, 7, 3, color);
        ctx.restore();
    }

    function draw(s) {
        const ground = SkyKid.GROUND;
        const at = x => 540 - (x - s.camera);
        rect(0, 0, 720, 336, '#89d5ff');
        for (let i = 0; i < 8; i++) {
            const x = ((i * 115 + s.camera * .22) % 920) - 100;
            rect(x, 43 + i % 3 * 29, 70, 12, '#e5f9ff');
            rect(x + 15, 36 + i % 3 * 29, 29, 9, '#e5f9ff');
        }
        ctx.fillStyle = '#80b997';
        ctx.beginPath();
        ctx.moveTo(0, ground);
        for (let x = 0; x <= 720; x += 6) ctx.lineTo(x, 244 + 26 * Math.sin((x - s.camera * .4) / 47));
        ctx.lineTo(720, ground);
        ctx.fill();
        rect(0, ground, 720, 40, s.route.terrain);
        rect(0, ground, 720, 5, '#b9d673');
        for (const strip of [-130, SkyKid.RUNWAY]) {
            rect(at(strip + 400), ground - 2, 400, 13, '#3d4558');
            for (let x = strip + 15; x < strip + 400; x += 37) rect(at(x), ground + 3, 20, 2, '#ffefc5');
        }
        text('LAND HERE ↓', at(SkyKid.RUNWAY + 245), ground - 30);
        for (const item of s.pickups.filter(item => !item.taken)) {
            rect(at(item.x) - 10, item.y - 6, 20, 12, '#ffce59');
            text('BOMB', at(item.x) - 17, item.y - 13);
        }
        const targetX = at(s.target.x);
        for (let part = 0; part < 3; part++) {
            const height = part < s.target.health ? part === 1 ? 35 : 25 : 7;
            rect(targetX - 81 + part * 54, ground - height, 52, height, part === 1 ? '#973b45' : '#645568');
        }
        if (s.target.health) text('TARGET ↓', targetX - 32, ground - 43);
        for (const enemy of s.enemies.filter(e => e.alive)) {
            if (enemy.ground) {
                rect(at(enemy.x) - 13, enemy.y, 26, 12, '#485d56');
                rect(at(enemy.x) - 4, enemy.y - 7, 14, 8, '#314642');
            } else plane(at(enemy.x), enemy.y, '#574583', 0, true);
        }
        for (const shot of s.shots) rect(at(shot.x) - 3, shot.y - 2, 7, 4, shot.owner ? '#fff6ba' : '#993a50');
        for (const bomb of s.bombs) rect(at(bomb.x) - 4, bomb.y - 4, 8, 8, '#202c4a');
        for (const p of s.planes) {
            if (p.state === 'lost') continue;
            if (p.grace && Math.floor(s.time * 12) % 2) continue;
            const angle = p.loop ? (1 - p.loop / .65) * Math.PI * 2 : p.spin ? s.time * 14 : 0;
            plane(at(p.x), p.y, p.color, angle);
            if (p.bomb) rect(at(p.x) - 6, p.y + 12, 12, 5, '#f8cb58');
            text(p.name, at(p.x) - 20, p.y - 20);
        }
        for (const effect of s.bursts) {
            ctx.globalAlpha = effect.time / .4;
            ctx.fillStyle = effect.color;
            ctx.beginPath();
            ctx.arc(at(effect.x), effect.y, 6 + (.4 - effect.time) * 53, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
        }
    }

    function frame() {
        if (state.planes) draw(state);
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
})();

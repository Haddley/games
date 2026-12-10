(() => {
    const $ = id => document.getElementById(id);
    const prefix = 'skykid-v2-';
    const pilotId = clientId() || Math.random().toString(36).slice(2);
    const pilots = new Map();
    const guests = new Map();
    const inputs = new Map();
    const held = new Set();
    const draw = SkyKidScreen.renderer($('sky'));
    const directions = new Map([
        ['ArrowLeft', 'left'], ['KeyA', 'left'], ['ArrowRight', 'right'], ['KeyD', 'right'],
        ['ArrowUp', 'up'], ['KeyW', 'up'], ['ArrowDown', 'down'], ['KeyS', 'down']
    ]);
    let mode = '';
    let code = '';
    let hostLink;
    let joinAttempt = 0;
    let world;
    let state = { phase: 'menu' };
    let previous;
    let receivedAt = 0;
    let action = 0;
    let firePointer = null;
    let fireUntil = 0;
    let stickPointer = null;
    let stickX = 0;
    let stickY = 0;
    let ticks = 0;
    let sortie = 0;
    let lastSound = 0;
    let soundOn = true;
    let soundChosen = false;
    let top = 0;
    try {
        const preference = localStorage.getItem('skykid-sound');
        soundChosen = preference !== null;
        soundOn = preference !== 'off';
        top = Number(localStorage.getItem('skykid-top')) || 0;
    } catch (_) {}

    function setSound(enabled) {
        soundOn = enabled;
        SkyKidSound.mute(!enabled);
        $('sound').textContent = enabled ? 'Sound on' : 'Sound off';
        $('sound').setAttribute('aria-pressed', String(enabled));
    }

    function note(id, value) {
        const el = $(id);
        if (el.textContent !== value) el.textContent = value;
    }

    function pilotName() {
        return $('pilot').value.trim().slice(0, 16) || 'Pilot';
    }

    function captain() {
        if (mode === 'tv') return [...pilots.keys()].find(id => guests.has(id)) || null;
        return pilotId;
    }

    function displayScorecard(next) {
        const cards = next.planes.map(p => {
            const card = document.createElement('article');
            card.className = 'report';
            const heading = document.createElement('strong');
            heading.textContent = p.name + ' · ' + p.score.toLocaleString();
            const hits = document.createElement('p');
            hits.textContent = p.air + ' air · ' + p.ground + ' ground · ' + (p.direct + p.partial) + ' bomb hits';
            const bonus = document.createElement('p');
            bonus.textContent = (p.state === 'landed' ? 'Landed' : 'Down') + ' · Bonus +' + p.bonus.toLocaleString();
            card.append(heading, hits, bonus);
            return card;
        });
        $('scorecard').replaceChildren(...cards);
    }

    function playEvents(next, old) {
        if (!next.planes) return;
        const newSortie = next.sortie !== old.sortie;
        if (newSortie) {
            lastSound = next.phase === 'briefing' ? 0 : next.serial;
            if (next.phase === 'briefing') SkyKidSound.play('ready');
        } else if (next.phase === 'briefing' && Math.ceil(next.countdown) !== Math.ceil(old.countdown)) {
            SkyKidSound.play('ready');
        }
        for (const event of next.events) {
            if (event.id <= lastSound) continue;
            lastSound = event.id;
            if (mode === 'guest' && next.tv) {
                if (event.pilot === pilotId && ['hit', 'pickup', 'land', 'crash'].includes(event.type)) {
                    navigator.vibrate?.(event.type === 'hit' ? [50, 35, 50] : 35);
                    if (soundChosen && soundOn) SkyKidSound.play(event.type);
                }
            } else {
                SkyKidSound.play(event.type);
            }
        }
    }

    function show(next) {
        const old = state;
        previous = old.sortie === next.sortie && old.planes && old.phase === next.phase ? old : null;
        receivedAt = performance.now();
        state = next;
        const phase = next.phase;
        const own = next.planes?.find(p => p.id === pilotId);
        const remotePad = mode === 'guest' && next.tv;
        const canLead = mode !== 'guest' || next.captain === pilotId;
        const flying = phase === 'flight' && own?.state === 'flying';
        if (remotePad && !old.tv && !soundChosen) setSound(false);
        document.body.classList.toggle('tv', mode === 'tv');
        document.body.classList.toggle('remote-pad', Boolean(remotePad));
        $('fullscreen').hidden = mode !== 'tv' || !document.fullscreenEnabled;
        $('menu').hidden = phase !== 'menu';
        $('lobby').hidden = phase !== 'lobby';
        $('flight').hidden = !['briefing', 'flight'].includes(phase);
        $('sky').hidden = Boolean(remotePad);
        $('results').hidden = phase !== 'results';
        if ($('controls').hidden === flying) {
            $('controls').hidden = !flying;
            if (!flying) releaseControls();
        }

        if (phase === 'lobby') {
            note('room', code);
            note('roster', next.pilots.map(p => (p.slot + 1) + 'P ' + p.name).join('  ·  ') || 'Waiting for pilots…');
            const lead = next.pilots.find(p => p.id === next.captain);
            const hint = mode === 'tv'
                ? lead ? lead.name + ' can launch from their phone.' : 'Scan with a phone. The first pilot to join launches the mission.'
                : canLead ? 'Ready when you are.' : 'Waiting for ' + (lead?.name || 'the captain') + ' to launch.';
            note('lobby-hint', hint);
            $('launch').hidden = !canLead || mode === 'tv';
            $('launch').disabled = !next.pilots.length;
            $('share').hidden = mode !== 'tv' && mode !== 'host';
        }
        if (next.planes) {
            const flyingStatus = own?.spin > 0 ? 'TAP LOOP · ' + own.recovery + '/4'
                : own?.bomb ? 'Bomb ready' : own?.state === 'respawn' ? 'Returning to the fight'
                : own?.state === 'landed' || own?.state === 'rolling' ? 'Landed'
                : own?.state === 'lost' ? 'Out of planes' : '';
            note('mission', phase === 'briefing' ? next.route.name + ' · ' + Math.max(1, Math.ceil(next.countdown - .001))
                : remotePad && flyingStatus ? flyingStatus : next.route.name);
            note('players', next.planes.map(p => p.name + ' ' + p.score.toLocaleString()
                + (p.state === 'landed' ? ' · Landed' : p.state === 'lost' ? ' · Down' : ' · ×' + p.lives)).join('  /  '));
            $('loop').dataset.state = own?.spin > 0 ? 'recover' : '';
            note('loop', own?.spin > 0 ? 'RECOVER' : own?.bomb ? 'DROP BOMB' : 'LOOP');
            note('pad-hint', remotePad ? 'Watch the TV. Drag the stick to steer.' : 'Arrow keys or stick to steer. Space fires. X loops or drops the bomb.');
            if (phase === 'results' && (old.phase !== phase || old.captain !== next.captain)) {
                const landed = next.planes.some(p => p.state === 'landed');
                const final = next.mission === SkyKid.missionCount;
                const survivors = next.planes.some(p => p.lives > 0);
                note('result', landed ? (final ? 'Campaign clear' : 'Mission clear') : 'No pilots reached the runway');
                displayScorecard(next);
                $('next').hidden = !canLead || (landed ? final : !survivors);
                note('next', landed ? 'Next mission' : 'Retry mission');
                $('again').hidden = !canLead;
                $('result-hint').hidden = canLead;
                top = Math.max(top, ...next.planes.map(p => p.score));
                try { localStorage.setItem('skykid-top', String(top)); } catch (_) {}
            }
        }
        playEvents(next, old);
    }

    function publish() {
        const snapshot = world
            ? { ...world, enemies: world.enemies.filter(e => e.status === 'active'), tv: mode === 'tv', captain: captain() }
            : { phase: 'lobby', pilots: [...pilots.values()], tv: mode === 'tv', captain: captain() };
        const message = { type: 'state', snapshot };
        for (const conn of guests.values()) {
            if (conn.open) conn.send(message);
        }
        show(world ? JSON.parse(JSON.stringify(snapshot)) : snapshot);
    }

    function joinUrl() {
        const url = new URL(location.href);
        url.search = '';
        url.hash = '';
        url.searchParams.set('room', code);
        return url.href;
    }

    function showQr() {
        const svg = qrModulesSVG(joinUrl(), '#ffffff', '#112137');
        $('join-qr').innerHTML = svg;
        $('join-qr').setAttribute('aria-label', 'Scan to join room ' + code);
        $('join-qr').hidden = !svg;
    }

    function reset(message) {
        joinAttempt++;
        note('notice', message);
        mode = '';
        hostLink = null;
        releaseControls();
        show({ phase: 'menu' });
    }

    function assignPilot(id, name) {
        const slot = [...pilots.values()].some(p => p.slot === 0) ? 1 : 0;
        pilots.set(id, { id, name, slot });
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
                if (!known) assignPilot(id, String(msg.name || 'Pilot').trim().slice(0, 16) || 'Pilot');
                guests.set(id, conn);
                publish();
            } else if (id && msg.type === 'input' && world?.phase === 'flight') {
                const axis = n => typeof n === 'number' && Number.isFinite(n) ? Math.max(-1, Math.min(1, n)) : 0;
                inputs.set(id, {
                    x: axis(msg.x), y: axis(msg.y), fire: msg.fire === true,
                    action: Number.isSafeInteger(msg.action) && msg.action >= 0 ? msg.action : undefined,
                    received: performance.now()
                });
            } else if (id && msg.type === 'command' && mode === 'tv' && id === captain()) {
                command(msg.command);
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
            note('notice', 'Online rooms are unavailable. You can still play solo.');
            return;
        }
        SkyKidSound.unlock();
        mode = 'opening';
        code = makeRoomCode();
        note('notice', 'Opening room…');
        const peer = hostPeer(prefix + code, {
            onOpen() {
                if (mode !== 'opening') return;
                mode = tv ? 'tv' : 'host';
                saveRole(tv ? 'tv' : 'phone');
                if (!tv) assignPilot(pilotId, pilotName());
                note('notice', '');
                showQr();
                publish();
            },
            onConnection: bindGuest,
            onFatalError() {
                if (mode === 'opening') {
                    peer.destroy();
                    reset('Could not open the room.');
                } else {
                    note('notice', 'The room broker disconnected.');
                }
            }
        });
    }

    function join(event) {
        event.preventDefault();
        if (mode) return;
        code = $('code').value.trim().toUpperCase();
        if (!/^[A-Z]{4}$/.test(code) || typeof Peer !== 'function') {
            note('notice', typeof Peer === 'function' ? 'Enter a four-letter room code.' : 'Online rooms are unavailable.');
            return;
        }
        SkyKidSound.unlock();
        mode = 'guest';
        saveRole('player');
        setSound(soundChosen ? soundOn : true);
        $('join-qr').hidden = true;
        note('notice', 'Joining room ' + code + '…');
        const attempt = ++joinAttempt;
        joinPeer({
            hostFullId: prefix + code,
            onReady(peer, id, conn, fail) {
                if (attempt !== joinAttempt) {
                    conn.on('open', () => peer.destroy());
                    return;
                }
                hostLink = conn;
                conn.on('open', () => conn.send({ type: 'join', id: pilotId, name: pilotName() }));
                conn.on('error', fail);
                conn.on('data', msg => {
                    if (attempt !== joinAttempt || hostLink !== conn) return;
                    if (msg.type === 'error') {
                        reset(msg.message);
                        peer.destroy();
                    } else if (msg.type === 'state') {
                        note('notice', '');
                        show(msg.snapshot);
                    }
                });
            },
            onLost() {
                if (attempt !== joinAttempt) return;
                releaseControls();
                hostLink = null;
            },
            onGiveUp() {
                if (attempt === joinAttempt) reset('Could not connect to room ' + code + '.');
            }
        });
    }

    function start(mission, carry = false) {
        for (const id of pilots.keys()) {
            if (id !== pilotId && !guests.has(id)) pilots.delete(id);
        }
        if (!pilots.size) {
            world = null;
            publish();
            return;
        }
        const roster = [...pilots.values()].sort((a, b) => a.slot - b.slot).map(p => {
            const last = carry && world?.planes.find(plane => plane.id === p.id);
            return { ...p, score: last?.score || 0, lives: last ? Math.max(1, last.lives) : 3 };
        });
        world = SkyKid.create(roster, mission, ++sortie);
        for (const plane of world.planes) plane.action = plane.id === pilotId ? action : inputs.get(plane.id)?.action;
        releaseControls();
        publish();
    }

    function command(value) {
        SkyKidSound.unlock();
        if (mode === 'guest') {
            if (hostLink?.open) hostLink.send({ type: 'command', command: value });
            return;
        }
        if (value === 'launch' && !world && pilots.size) start(1);
        if (world?.phase !== 'results') return;
        if (value === 'again') start(1);
        if (value === 'next') {
            const landed = world.planes.some(p => p.state === 'landed');
            if (landed && world.mission < SkyKid.missionCount) start(world.mission + 1, true);
            if (!landed && world.planes.some(p => p.lives > 0)) start(world.mission, true);
        }
    }

    function readInput() {
        const down = new Set([...held].map(key => directions.get(key)));
        return {
            x: stickX || Number(down.has('left')) - Number(down.has('right')),
            y: stickY || Number(down.has('down')) - Number(down.has('up')),
            fire: held.has('Space') || firePointer !== null || performance.now() < fireUntil,
            action
        };
    }

    function sendInput() {
        if (mode === 'guest' && hostLink?.open && state.phase === 'flight') hostLink.send({ type: 'input', ...readInput() });
    }

    function clearStick() {
        stickPointer = null;
        stickX = stickY = 0;
        $('thumb').style.transform = 'translate(-50%, -50%)';
    }

    function releaseControls() {
        held.clear();
        clearStick();
        firePointer = null;
        fireUntil = 0;
        $('fire').removeAttribute('data-active');
        $('loop').removeAttribute('data-active');
        sendInput();
    }

    function updateStick(event) {
        const box = $('stick').getBoundingClientRect();
        const radius = box.width * .34 || 1;
        const x = (event.clientX - (box.left + box.width / 2)) / radius;
        const y = (event.clientY - (box.top + box.height / 2)) / radius;
        const magnitude = Math.hypot(x, y);
        const limit = Math.max(1, magnitude);
        stickX = Math.abs(x) < .15 ? 0 : -x / limit;
        stickY = Math.abs(y) < .15 ? 0 : y / limit;
        $('thumb').style.transform = 'translate(-50%, -50%) translate(' + (-stickX * radius) + 'px,' + (stickY * radius) + 'px)';
        sendInput();
    }

    $('join').addEventListener('submit', join);
    $('pilot').value = savedName().slice(0, 16);
    $('code').value = (new URLSearchParams(location.search).get('room') || '').slice(0, 4).toUpperCase();
    $('choices').hidden = /^[A-Z]{4}$/.test($('code').value);
    $('code').oninput = () => { if (!$('code').value) $('choices').hidden = false; };
    $('host').onclick = () => openRoom(false);
    $('tv').onclick = () => openRoom(true);
    $('solo').onclick = () => {
        if (mode) return;
        SkyKidSound.unlock();
        mode = 'solo';
        note('notice', '');
        assignPilot(pilotId, pilotName());
        start(1);
    };
    $('launch').onclick = () => command('launch');
    $('next').onclick = () => command('next');
    $('again').onclick = () => command('again');
    $('sound').onclick = () => {
        soundChosen = true;
        setSound(!soundOn);
        if (soundOn) SkyKidSound.unlock();
        try { localStorage.setItem('skykid-sound', soundOn ? 'on' : 'off'); } catch (_) {}
    };
    setSound(soundOn);
    $('fullscreen').onclick = () => {
        SkyKidSound.unlock();
        const operation = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        operation?.catch(() => {});
    };
    document.addEventListener('fullscreenchange', () => note('fullscreen', document.fullscreenElement ? 'Exit full screen' : 'Full screen'));
    $('share').onclick = async () => {
        try {
            await navigator.clipboard.writeText(joinUrl());
            note('notice', 'Join link copied.');
        } catch (_) {
            note('notice', 'Share room code ' + code + '.');
        }
    };

    function performLoop() {
        action++;
        sendInput();
    }

    document.addEventListener('keydown', event => {
        if ($('controls').hidden || event.target instanceof HTMLInputElement || !(directions.has(event.code) || ['KeyX', 'Space'].includes(event.code))) return;
        event.preventDefault();
        if (event.repeat) return;
        held.add(event.code);
        if (event.code === 'KeyX') performLoop();
        else {
            if (event.code === 'Space') fireUntil = performance.now() + 85;
            sendInput();
        }
    });
    document.addEventListener('keyup', event => {
        if (held.delete(event.code)) sendInput();
    });
    window.addEventListener('blur', releaseControls);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) releaseControls();
    });
    $('stick').onpointerdown = event => {
        if (stickPointer !== null) return;
        event.preventDefault();
        stickPointer = event.pointerId;
        $('stick').setPointerCapture(stickPointer);
        updateStick(event);
    };
    $('stick').onpointermove = event => {
        if (event.pointerId === stickPointer) updateStick(event);
    };
    $('stick').onlostpointercapture = event => {
        if (event.pointerId !== stickPointer) return;
        clearStick();
        sendInput();
    };
    $('fire').onpointerdown = event => {
        if (firePointer !== null) return;
        event.preventDefault();
        firePointer = event.pointerId;
        fireUntil = performance.now() + 85;
        $('fire').setPointerCapture(firePointer);
        $('fire').dataset.active = '';
        sendInput();
    };
    $('fire').onlostpointercapture = event => {
        if (event.pointerId !== firePointer) return;
        firePointer = null;
        $('fire').removeAttribute('data-active');
        sendInput();
    };
    $('fire').onclick = event => {
        if (event.detail === 0) {
            fireUntil = performance.now() + 85;
            sendInput();
        }
    };
    $('loop').onpointerdown = event => {
        event.preventDefault();
        $('loop').setPointerCapture(event.pointerId);
        $('loop').dataset.active = '';
        performLoop();
    };
    $('loop').onlostpointercapture = () => $('loop').removeAttribute('data-active');
    $('loop').onclick = event => { if (event.detail === 0) performLoop(); };

    setInterval(() => {
        ticks++;
        if (mode === 'guest') {
            if (ticks % 3 === 0) sendInput();
        } else if (world && world.phase !== 'results') {
            if (mode !== 'tv') inputs.set(pilotId, readInput());
            for (const [id, remote] of inputs) {
                if (performance.now() - remote.received > 550) inputs.delete(id);
            }
            // Establish the remote button counter on its first packet in a new sortie.
            for (const p of world.planes) {
                if (p.action === undefined && inputs.has(p.id)) p.action = inputs.get(p.id).action ?? 0;
            }
            SkyKid.step(world, inputs);
            if (ticks % 2 === 0 || world.phase === 'results') publish();
        }
        SkyKidSound.update(!document.hidden && state.phase === 'flight' && !(mode === 'guest' && state.tv));
    }, SkyKid.STEP * 1000);

    function frame(now) {
        if (!$('sky').hidden && !$('flight').hidden && state.planes) {
            draw(state, previous, Math.min(1, Math.max(0, (now - receivedAt) / 50)), top);
        }
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
})();

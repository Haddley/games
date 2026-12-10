// Bindings used by the repository's shared tone() function.
let AC;
let sfxGain;

(() => {
    const $ = id => document.getElementById(id);
    const { WIDTH, HEIGHT, GROUND, FLOOR } = CityBomber;
    const ctx = $('screen').getContext('2d');
    const prefix = 'citybomber-';
    const colors = [
        ['#79689d', '#514574', '#f7c581'], ['#657bb2', '#405780', '#a8e6ee'],
        ['#ad758a', '#744f71', '#ffe293'], ['#6d929d', '#456a7e', '#c6e7a0']
    ];
    const planeSprite = [
        '....cbb.......',
        '...cbbbc..ww..',
        '.cwbbbccccw...',
        'cccccccccccccw',
        '..bbbbbbbbbc..',
        '....bccc......',
        '......c.......'
    ];
    const planeColors = { c: '#ffc877', b: '#a85a4a', w: '#fff2bd' };
    let mode = '';
    let roomCode = '';
    let tvPeer;
    let pilotLink;
    let hostLink;
    let joinAttempt = 0;
    let game;
    let phase = 'menu';
    let best = 0;
    let soundOn = true;
    let heldPointer = null;
    let heldKey = false;
    let lastFrame = 0;
    let snapshot = null;
    let lastStatus = '';
    let nextBeat = 0;
    let beat = 0;

    try {
        soundOn = localStorage.getItem('citybomber-sound') !== 'off';
        best = Math.max(0, Number(localStorage.getItem('citybomber-best')) || 0);
    } catch (_) {}

    function note(id, value) {
        const el = $(id);
        if (el.textContent !== value) el.textContent = value;
    }

    function unlockSound() {
        if (!soundOn || mode === 'controller') return;
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return;
        try {
            if (!AC) {
                AC = new Context();
                sfxGain = AC.createGain();
                sfxGain.gain.value = .46;
                sfxGain.connect(AC.destination);
            }
            if (AC.state === 'suspended') AC.resume().catch(() => {});
        } catch (_) { /* The game still runs when Web Audio is unavailable. */ }
    }

    function sound(event) {
        if (!soundOn || AC?.state !== 'running') return;
        const voice = (freq, dur, slide, vol, type = 'square', when = 0) =>
            tone(freq, dur, { type, vol, slide, when, lp: 1650, attack: .004 });
        if (event === 'drop') voice(695, .28, 108, .20, 'triangle');
        if (event === 'hit') voice(155, .18, 52, .29, 'sawtooth');
        if (event === 'miss') voice(102, .12, 41, .16, 'triangle');
        if (event === 'crash') voice(188, .46, 29, .32, 'sawtooth');
        if (event === 'land') [523, 659, 784, 1047].forEach((freq, i) => voice(freq, .24, 0, .18, 'square', i * .13));
    }

    const melody = [330, 0, 392, 330, 440, 0, 392, 294, 330, 0, 294, 262, 294, 330, 0, 262];
    const bass = [110, 110, 98, 98, 130.81, 130.81, 98, 110];

    function music() {
        if (!soundOn || AC?.state !== 'running' || phase !== 'flying' || (mode === 'tv' && !pilotLink) || document.hidden) {
            nextBeat = 0;
            beat = 0;
            return;
        }
        const now = AC.currentTime;
        if (nextBeat < now - .08) nextBeat = now + .025;
        if (nextBeat >= now + .09) return;
        const when = Math.max(0, nextBeat - now);
        const freq = melody[beat % melody.length];
        if (freq) tone(freq, .14, { type: 'square', vol: .054, when, lp: 1250 });
        if (beat % 2 === 0) tone(bass[(beat / 2) % bass.length], .21, { type: 'triangle', vol: .09, when });
        beat++;
        nextBeat += .18;
    }

    function setSoundLabel() {
        $('sound').textContent = soundOn ? 'Sound on' : 'Sound off';
        $('sound').setAttribute('aria-pressed', String(soundOn));
    }

    function drop() {
        if (mode === 'controller') {
            if (hostLink?.open && snapshot?.phase === 'flying') hostLink.send({ type: 'drop' });
        } else if (game && (mode !== 'tv' || pilotLink) && CityBomber.drop(game)) {
            sound('drop');
            publish();
        }
    }

    function title(phaseName) {
        return phaseName === 'landed' ? 'Safe landing' : 'Plane down';
    }

    function setView(state) {
        const before = snapshot?.phase;
        snapshot = state;
        const remote = mode === 'controller';
        const tv = mode === 'tv';
        const playing = state.phase === 'flying';
        const finished = state.phase === 'landed' || state.phase === 'crash';
        document.body.classList.toggle('controller', remote);
        document.body.classList.toggle('tv', tv);
        $('landing-menu').hidden = state.phase !== 'menu';
        $('lobby').hidden = !tv || state.phase !== 'waiting';
        $('brief').hidden = state.phase !== 'setup' || tv;
        $('run').hidden = (!playing && !finished) || (remote && finished);
        $('screen-wrap').hidden = remote;
        $('sound').hidden = remote;
        $('bomb').hidden = tv || !playing;
        $('bomb').toggleAttribute('data-busy', Boolean(state.busy));
        $('result').hidden = !finished;
        if (tv && state.phase === 'setup') {
            $('lobby').hidden = false;
            note('lobby-hint', 'Controller connected. Start the flight on your phone.');
        } else note('lobby-hint', 'Scan with a phone to fly.');
        if (state.phase === 'setup' && before !== 'setup' && state.difficulty) {
            $('difficulty').value = String(state.difficulty);
            $('speed').value = state.fast ? 'fast' : 'slow';
        }
        if (playing || finished) {
            note('score', 'CITY ' + state.stage + '  ·  ' + state.score.toLocaleString() + ' PTS');
            note('remaining', state.remaining ? state.remaining + ' obstacles left' : 'Runway clear');
            if (!state.paused) note('run-hint', tv ? '' : remote ? 'Watch the TV. Press, then release to drop.' : 'Space or press and release the button.');
            else note('run-hint', 'Flight paused. Waiting for the controller to reconnect.');
            note('bomb', state.busy ? 'Bomb falling' : 'Drop bomb');
        }
        if (finished) {
            note('result-title', title(state.phase));
            note('result-score', state.score.toLocaleString() + ' points · Best ' + state.best.toLocaleString());
            note('result-hint', tv ? 'Use the controller to continue.' : state.phase === 'landed' ? 'The next city has a taller skyline.' : 'Try the same skyline again, or change the flight settings.');
            $('result-actions').hidden = tv;
            note('next', state.phase === 'landed' ? 'Next city' : 'Retry city');
        }
        if (!playing) release();
    }

    function currentState() {
        if (!game) return { phase };
        return {
            phase, score: game.score, best, stage: game.stage, difficulty: game.difficulty, fast: game.fast,
            remaining: game.buildings.filter(b => b.floors).length, busy: Boolean(game.bomb),
            paused: mode === 'tv' && !pilotLink
        };
    }

    function publish() {
        const state = currentState();
        const signature = JSON.stringify(state);
        if (signature !== lastStatus) {
            setView(state);
            lastStatus = signature;
        }
        if (pilotLink?.open) pilotLink.send({ type: 'view', state });
    }

    function showQr() {
        const url = new URL(location.href);
        url.search = '';
        url.hash = '';
        url.searchParams.set('room', roomCode);
        const svg = qrModulesSVG(url.href, '#ffffff', '#211633');
        $('qr').innerHTML = svg;
        $('qr').hidden = !svg;
        $('qr').setAttribute('aria-label', 'Scan to join room ' + roomCode);
        note('room', roomCode);
    }

    function start(settings, previous) {
        const difficulty = Number(settings.difficulty);
        if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > 5 || typeof settings.fast !== 'boolean') return;
        const following = previous?.phase === 'landed';
        game = CityBomber.create({
            difficulty, fast: settings.fast, seed: previous?.seed ?? Math.floor(Math.random() * 2 ** 32),
            stage: following ? previous.stage + 1 : previous?.stage || 1,
            score: following ? previous.score : 0
        });
        phase = 'flying';
        release();
        note('notice', '');
        publish();
    }

    function accept(msg) {
        if (!msg || typeof msg.type !== 'string') return;
        if (msg.type === 'drop' && phase === 'flying') drop();
        if (msg.type === 'start' && phase === 'setup') start(msg);
        if (msg.type === 'continue' && ['landed', 'crash'].includes(phase)) start(game, game);
        if (msg.type === 'settings' && ['landed', 'crash'].includes(phase)) {
            phase = 'setup';
            publish();
        }
    }

    function sendCommand(msg) {
        if (mode === 'controller') {
            if (hostLink?.open) hostLink.send(msg);
        } else {
            unlockSound();
            accept(msg);
        }
    }

    function bindPhone(conn) {
        let admitted = false;
        conn.on('data', msg => {
            if (!admitted && msg?.type === 'join') {
                if (pilotLink?.open) {
                    conn.send({ type: 'rejected' });
                    return;
                }
                admitted = true;
                pilotLink = conn;
                if (phase === 'waiting') phase = 'setup';
                note('notice', '');
                publish();
            } else if (admitted && pilotLink === conn) accept(msg);
        });
        conn.on('close', () => {
            if (pilotLink !== conn) return;
            pilotLink = null;
            if (phase === 'setup') phase = 'waiting';
            publish();
            if (phase !== 'waiting') note('notice', 'Controller disconnected. Rejoin room ' + roomCode + ' to continue.');
        });
    }

    function host() {
        if (mode) return;
        if (typeof Peer !== 'function') {
            note('notice', 'TV rooms are unavailable. You can still play solo.');
            return;
        }
        unlockSound();
        mode = 'opening';
        roomCode = makeRoomCode();
        note('notice', 'Opening TV room…');
        tvPeer = hostPeer(prefix + roomCode, {
            onOpen() {
                if (mode !== 'opening') return;
                mode = 'tv';
                saveRole('tv');
                phase = 'waiting';
                note('notice', '');
                showQr();
                publish();
            },
            onConnection: bindPhone,
            onFatalError() {
                if (mode === 'opening') {
                    tvPeer.destroy();
                    mode = '';
                    note('notice', 'Could not open the TV room. Try again.');
                } else note('notice', 'The room broker disconnected.');
            }
        });
    }

    function returnToMenu(message) {
        joinAttempt++;
        hostLink = null;
        mode = '';
        phase = 'menu';
        setView({ phase });
        note('notice', message);
    }

    function join(event) {
        event.preventDefault();
        if (mode) return;
        roomCode = $('code').value.trim().toUpperCase();
        if (typeof Peer !== 'function' || !/^[A-Z]{4}$/.test(roomCode)) {
            note('notice', typeof Peer !== 'function' ? 'TV rooms are unavailable.' : 'Enter a four-letter room code.');
            return;
        }
        mode = 'controller';
        saveRole('player');
        note('notice', 'Joining room ' + roomCode + '…');
        const attempt = ++joinAttempt;
        joinPeer({
            hostFullId: prefix + roomCode,
            onReady(peer, id, conn, fail) {
                if (attempt !== joinAttempt) {
                    conn.on('open', () => peer.destroy());
                    return;
                }
                hostLink = conn;
                conn.on('open', () => conn.send({ type: 'join' }));
                conn.on('error', fail);
                conn.on('data', msg => {
                    if (attempt !== joinAttempt || hostLink !== conn) return;
                    if (msg?.type === 'rejected') {
                        returnToMenu('This room already has a controller.');
                        peer.destroy();
                    } else if (msg?.type === 'view') {
                        note('notice', '');
                        setView(msg.state);
                    }
                });
            },
            onLost() {
                if (attempt !== joinAttempt) return;
                hostLink = null;
                release();
            },
            onGiveUp() {
                if (attempt === joinAttempt) returnToMenu('Could not connect to room ' + roomCode + '.');
            }
        });
    }

    function release() {
        heldPointer = null;
        heldKey = false;
        $('bomb').removeAttribute('data-held');
    }

    $('solo').onclick = () => {
        if (mode) return;
        mode = 'solo';
        unlockSound();
        phase = 'setup';
        note('notice', '');
        publish();
    };
    $('tv').onclick = host;
    $('qr-library').addEventListener('load', () => { if (mode === 'tv') showQr(); });
    $('join').onsubmit = join;
    $('setup').onsubmit = event => {
        event.preventDefault();
        sendCommand({ type: 'start', difficulty: Number($('difficulty').value), fast: $('speed').value === 'fast' });
    };
    $('next').onclick = () => sendCommand({ type: 'continue' });
    $('settings').onclick = () => sendCommand({ type: 'settings' });
    $('code').value = (new URLSearchParams(location.search).get('room') || '').slice(0, 4).toUpperCase();
    $('choices').hidden = /^[A-Z]{4}$/.test($('code').value);
    $('code').oninput = () => { if (!$('code').value) $('choices').hidden = false; };
    $('sound').onclick = () => {
        soundOn = !soundOn;
        if (sfxGain) sfxGain.gain.value = soundOn ? .46 : 0;
        if (soundOn) unlockSound();
        try { localStorage.setItem('citybomber-sound', soundOn ? 'on' : 'off'); } catch (_) {}
        setSoundLabel();
    };
    setSoundLabel();
    $('bomb').onpointerdown = event => {
        if (heldPointer !== null || event.button !== 0) return;
        event.preventDefault();
        heldPointer = event.pointerId;
        $('bomb').setPointerCapture(event.pointerId);
        $('bomb').setAttribute('data-held', '');
    };
    $('bomb').onpointerup = event => {
        if (heldPointer !== event.pointerId) return;
        release();
        drop();
    };
    $('bomb').onlostpointercapture = event => {
        if (heldPointer === event.pointerId) release();
    };
    $('bomb').onclick = event => { if (event.detail === 0) drop(); };
    document.addEventListener('keydown', event => {
        if (event.code !== 'Space' || snapshot?.phase !== 'flying' || event.target.matches('input, select, a, button:not(#bomb)')) return;
        event.preventDefault();
        if (event.repeat) return;
        heldKey = true;
        $('bomb').setAttribute('data-held', '');
    });
    document.addEventListener('keyup', event => {
        if (event.code === 'Space' && heldKey) {
            event.preventDefault();
            release();
            drop();
        }
    });
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });

    function rect(x, y, width, height, color) {
        ctx.fillStyle = color;
        ctx.fillRect(Math.round(x), Math.round(y), width, height);
    }

    function draw() {
        rect(0, 0, WIDTH, HEIGHT, '#0d1027');
        const skyline = Math.min(36, game.time * 1.15);
        for (let i = 0; i < 23; i++) rect((i * 53 + 29) % WIDTH, 21 + (i * 31) % 105, i % 4 === 0 ? 2 : 1, 1, '#746990');
        for (let y = -19; y <= 19; y += 2) {
            const w = Math.floor(Math.sqrt(400 - y * y));
            rect(257 - w, 132 + y + skyline, w * 2, 2, y < 1 ? '#ffb679' : '#d98478');
        }
        rect(0, 150, WIDTH, 15, '#241931');
        rect(0, 165, WIDTH, 14, '#33233b');
        for (let i = 0; i < 16; i++) rect(i * 22, 147 + (i * 7) % 17, 19, 25, i % 2 ? '#261b34' : '#30213d');
        rect(0, GROUND, WIDTH, 15, '#624653');
        rect(0, GROUND, WIDTH, 2, '#e5a17e');
        for (let x = 2; x < WIDTH; x += 21) rect(x, GROUND + 8, 11, 1, '#a47473');
        for (const b of game.buildings) {
            if (!b.floors) continue;
            const x = b.x - Math.floor(b.width / 2);
            const y = GROUND - FLOOR * b.floors;
            if (b.tree) {
                rect(b.x - 1, GROUND - 9, 3, 9, '#c48d61');
                rect(x, y + 4, b.width, 7, '#4d926c');
                rect(x + 2, y, b.width - 4, 8, '#79b888');
                continue;
            }
            const [front, side, window] = colors[b.palette];
            rect(x, y, b.width, FLOOR * b.floors, front);
            rect(x + b.width - 4, y, 4, FLOOR * b.floors, side);
            rect(x, y, b.width, 2, '#c0a5b9');
            for (let floor = 0; floor < b.floors; floor++) {
                rect(x + 2, y + floor * FLOOR + 3, 3, 3, window);
                rect(x + 7, y + floor * FLOOR + 3, 3, 3, floor % 3 ? window : '#312640');
            }
        }
        if (game.phase !== 'crash') {
            ctx.save();
            ctx.translate(Math.round(game.x), Math.round(game.y));
            ctx.scale(game.direction, 1);
            planeSprite.forEach((row, y) => {
                [...row].forEach((pixel, x) => {
                    if (planeColors[pixel]) rect(x - 7, y - 3, 1, 1, planeColors[pixel]);
                });
            });
            ctx.restore();
        }
        if (game.bomb) rect(game.bomb.x - 1, game.bomb.y - 2, 3, 5, '#fff4ae');
        if (game.blast) {
            const { x, y, age } = game.blast;
            const size = 5 + Math.floor(age * 26);
            rect(x - size, y - 2, size * 2, 5, age < .2 ? '#ffc377' : '#db725d');
            rect(x - 2, y - size, 5, size * 2, '#d37c64');
            rect(x - 3, y - 3, 7, 7, '#ffefac');
        }
    }

    function frame(now) {
        const dt = Math.min(.04, (now - (lastFrame || now)) / 1000);
        lastFrame = now;
        if (game && (mode !== 'tv' || pilotLink)) {
            const event = CityBomber.step(game, dt);
            if (event) {
                sound(event);
                phase = game.phase;
                if (game.score > best) {
                    best = game.score;
                    try { localStorage.setItem('citybomber-best', String(best)); } catch (_) {}
                }
                publish();
            }
        }
        if (game && !$('run').hidden) draw();
        music();
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
})();

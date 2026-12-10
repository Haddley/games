// Bindings used by the repository's shared tone() function.
let AC;
let sfxGain;

(() => {
    const $ = id => document.getElementById(id);
    const { WIDTH, HEIGHT, GROUND, FLOOR } = CityBomber;
    const renderBoards = RetroRooms.makeBoards($('boards'), WIDTH, HEIGHT);
    const localCtx = $('screen').getContext('2d');
    const colors = [
        ['#79689d', '#514574', '#f7c581'], ['#657bb2', '#405780', '#a8e6ee'],
        ['#ad758a', '#744f71', '#ffe293'], ['#6d929d', '#456a7e', '#c6e7a0']
    ];
    const planeSprite = [
        '....cbb.......', '...cbbbc..ww..', '.cwbbbccccw...', 'cccccccccccccw',
        '..bbbbbbbbbc..', '....bccc......', '......c.......'
    ];
    const planeColors = { c: '#ffc877', b: '#a85a4a', w: '#fff2bd' };
    const melody = [330, 0, 392, 330, 440, 0, 392, 294, 330, 0, 294, 262, 294, 330, 0, 262];
    const bass = [110, 110, 98, 98, 130.81, 130.81, 98, 110];
    let solo = false;
    let entries = [];
    let round = null;
    let phase = 'menu';
    let snapshot = { phase: 'menu' };
    let best = 0;
    let soundOn = true;
    let heldPointer = null;
    let heldKey = false;
    let lastFrame = 0;
    let nextPreview = 0;
    let preview = null;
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
        if (!soundOn || room.mode === 'phone') return;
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

    function music() {
        if (!soundOn || AC?.state !== 'running' || phase !== 'playing' || document.hidden) {
            nextBeat = beat = 0;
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
        note('sound', soundOn ? 'Sound on' : 'Sound off');
        $('sound').setAttribute('aria-pressed', String(soundOn));
    }

    function active(pilot) {
        return !pilot.forfeit && pilot.game.phase === 'flying';
    }

    function label(row) {
        if (row.status === 'landed') return 'Landed · ' + row.score + ' pts';
        if (row.status === 'crash') return 'Plane down · ' + row.score + ' pts';
        if (row.status === 'forfeit') return 'Disconnected · ' + row.score + ' pts';
        return row.score + ' pts · ' + row.remaining + ' left';
    }

    function stateFor(pilot) {
        return {
            id: pilot.id, name: pilot.name, slot: pilot.slot, score: pilot.game.score, time: pilot.game.time,
            remaining: pilot.game.buildings.filter(b => b.floors).length, busy: Boolean(pilot.game.bomb),
            status: pilot.forfeit ? 'forfeit' : pilot.game.phase
        };
    }

    function show(state) {
        const before = snapshot.phase;
        snapshot = state;
        const tv = room.mode === 'tv';
        const remote = room.mode === 'phone';
        const self = state.rows?.find(p => p.id === (remote ? state.self : 'solo'));
        const captain = !remote || state.self === state.captain;
        const playing = state.phase === 'playing';
        const over = state.phase === 'results';
        const setup = state.phase === 'lobby';
        const flying = playing && self?.status === 'flying';
        document.body.classList.toggle('tv', tv);
        document.body.classList.toggle('controller', remote);
        $('menu').hidden = state.phase !== 'menu';
        $('lobby').hidden = !tv || !setup;
        $('brief').hidden = !setup || tv;
        $('setup').hidden = !captain;
        $('run').hidden = !playing;
        if (!playing || before !== 'playing') preview = null;
        $('screen-wrap').hidden = !solo && !(remote && self);
        $('boards').hidden = !tv;
        $('sound').hidden = remote;
        $('bomb').hidden = !flying;
        $('bomb').toggleAttribute('data-busy', Boolean(self?.busy));
        $('controller-name').hidden = !remote || !self;
        $('result').hidden = !over;
        $('standings').hidden = solo;
        if (!flying) release();

        if (setup) {
            const roster = state.roster || [];
            const names = roster.map(p => (p.slot + 1) + 'P ' + p.name).join('  ·  ');
            const lead = roster.find(p => p.id === state.captain);
            note('roster', names || 'Waiting for pilots…');
            const hint = lead ? lead.name + ' starts the flight from their phone.' : 'Scan to join. Up to four pilots can fly together.';
            note('lobby-hint', hint);
            note('brief-title', captain ? 'Ready to fly' : 'Waiting for the captain');
            note('brief-roster', names);
            if (before !== 'lobby' && state.settings) {
                $('difficulty').value = String(state.settings.difficulty);
                $('speed').value = state.settings.fast ? 'fast' : 'slow';
            }
        }
        if (playing) {
            note('controller-name', self ? (self.slot + 1) + 'P ' + self.name : '');
            note('score', 'CITY ' + state.stage + (self ? '  ·  ' + self.score.toLocaleString() + ' PTS' : ''));
            note('remaining', self ? (self.remaining ? self.remaining + ' obstacles left' : 'Runway clear') : '');
            note('run-hint', tv ? '' : !flying ? (self ? label(self) + '. ' : '') + 'Waiting for the round to finish.'
                : remote ? 'Press and release to drop a bomb.' : 'Space or press and release the button.');
            note('bomb', self?.busy ? 'Bomb falling' : 'Drop bomb');
        }
        if (over) {
            const landed = state.rows.some(p => p.status === 'landed');
            note('result-title', solo ? (landed ? 'Safe landing' : 'Plane down') : 'Flight results');
            note('result-score', solo ? self.score.toLocaleString() + ' points · Best ' + state.best.toLocaleString() : 'City ' + state.stage);
            const lead = state.roster?.find(p => p.id === state.captain);
            note('result-hint', captain && !tv ? (landed ? 'The next city has a taller skyline.' : 'Retry this skyline or change the flight settings.')
                : lead ? lead.name + ' can start the next flight.' : 'Join room ' + room.code + ' to start another flight.');
            $('result-actions').hidden = tv || !captain;
            note('next', landed ? 'Next city' : 'Retry city');
            if (!solo) RetroRooms.scorecard($('standings'), state.rows, label);
        }
    }

    function publish() {
        const roster = room.roster().filter(p => p.online);
        const rows = entries.map(stateFor);
        if (phase === 'results') rows.sort((a, b) =>
            Number(b.status === 'landed') - Number(a.status === 'landed')
            || Number(a.status === 'forfeit') - Number(b.status === 'forfeit') || b.score - a.score || a.time - b.time);
        const state = { phase, roster, rows, captain: room.captain(), stage: round?.stage, settings: round, best };
        show(state);
        if (room.mode === 'tv') room.publish(state);
    }

    function bindRoster() {
        if (phase === 'menu') {
            phase = 'lobby';
            note('room-code', room.code);
            room.qr($('qr'));
        }
        publish();
    }

    const room = RetroRooms.connect('citybomber-v2-', {
        accepting: () => phase !== 'playing', notice: message => note('notice', message),
        onRoster: bindRoster, onInput: command, onView: show,
        onFrame(game) {
            if (snapshot.phase !== 'playing') return;
            const previous = preview?.game;
            const dt = game.time - (previous?.time ?? game.time);
            const vx = dt > 0 && previous.direction === game.direction && game.phase === 'flying'
                ? (game.x - previous.x) / dt : 0;
            preview = { game, vx, at: performance.now() };
        }
    });

    function start(settings, carry = false) {
        const difficulty = Number(settings.difficulty);
        if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > 5 || typeof settings.fast !== 'boolean') return;
        const prior = entries;
        const advanced = carry && prior.some(p => p.game.phase === 'landed');
        const stage = carry ? round.stage + Number(advanced) : 1;
        const seed = carry ? round.seed : Math.floor(Math.random() * 2 ** 32);
        const pilotList = solo ? [{ id: 'solo', name: 'You', slot: 0 }] : room.roster().filter(p => p.online);
        if (!pilotList.length) return;
        room.prune();
        round = { difficulty, fast: settings.fast, seed, stage };
        entries = pilotList.map(p => ({
            ...p, online: true, forfeit: false,
            game: CityBomber.create({ ...round, score: solo && advanced ? prior[0].game.score : 0 })
        }));
        phase = 'playing';
        release();
        publish();
        if (solo) $('bomb').focus({ preventScroll: true });
    }

    function command(id, msg, captain) {
        if (msg.type === 'drop' && phase === 'playing') {
            const pilot = entries.find(p => p.id === id && active(p));
            if (pilot && CityBomber.drop(pilot.game)) {
                sound('drop');
                publish();
            }
        } else if (captain) {
            if (msg.type === 'start' && phase === 'lobby') start(msg);
            if (msg.type === 'continue' && phase === 'results') start(round, true);
            if (msg.type === 'settings' && phase === 'results') {
                phase = 'lobby';
                publish();
            }
        }
    }

    function send(msg) {
        if (room.mode === 'phone') room.send(msg);
        else if (solo) {
            unlockSound();
            command('solo', msg, true);
        }
    }

    function drop() {
        const self = snapshot.rows?.find(p => p.id === (solo ? 'solo' : snapshot.self));
        if (snapshot.phase === 'playing' && self?.status === 'flying') send({ type: 'drop' });
    }

    function release() {
        heldPointer = null;
        heldKey = false;
        $('bomb').removeAttribute('data-held');
    }

    $('solo').onclick = () => {
        if (solo || room.mode) return;
        solo = true;
        unlockSound();
        phase = 'lobby';
        publish();
    };
    $('host').onclick = () => { if (!solo) { unlockSound(); room.host(); } };
    $('qr-library').addEventListener('load', () => { if (room.mode === 'tv') room.qr($('qr')); });
    $('join').onsubmit = event => {
        event.preventDefault();
        if (!solo) room.join($('code').value, $('pilot').value);
    };
    $('setup').onsubmit = event => {
        event.preventDefault();
        send({ type: 'start', difficulty: Number($('difficulty').value), fast: $('speed').value === 'fast' });
    };
    $('next').onclick = () => send({ type: 'continue' });
    $('settings').onclick = () => send({ type: 'settings' });
    $('pilot').value = savedName().slice(0, 16);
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
    $('bomb').onlostpointercapture = event => { if (heldPointer === event.pointerId) release(); };
    $('bomb').onclick = event => { if (event.detail === 0) drop(); };
    document.addEventListener('keydown', event => {
        if (event.code !== 'Space' || $('bomb').hidden || event.target.matches('input, select, a, button:not(#bomb)')) return;
        event.preventDefault();
        if (event.repeat) return;
        heldKey = true;
        $('bomb').setAttribute('data-held', '');
    });
    document.addEventListener('keyup', event => {
        if (event.code !== 'Space' || !heldKey) return;
        event.preventDefault();
        release();
        drop();
    });
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });

    function draw(ctx, game) {
        function rect(x, y, width, height, color) {
            ctx.fillStyle = color;
            ctx.fillRect(Math.round(x), Math.round(y), width, height);
        }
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
        if (phase === 'playing' && entries.length) {
            const seats = room.roster();
            const sounds = new Set();
            let changed = false;
            for (const pilot of entries) {
                const seat = seats.find(p => p.id === pilot.id);
                pilot.online = solo || Boolean(seat?.online);
                if (!active(pilot)) continue;
                if (pilot.online) {
                    const event = CityBomber.step(pilot.game, dt);
                    if (event) sounds.add(event);
                } else if (seat?.awaySince != null && now - seat.awaySince >= RetroRooms.AWAY_LIMIT) {
                    pilot.forfeit = true;
                    changed = true;
                }
                if (pilot.game.score > best) {
                    best = pilot.game.score;
                    try { localStorage.setItem('citybomber-best', String(best)); } catch (_) {}
                }
            }
            sounds.forEach(sound);
            if (!entries.some(active)) {
                phase = 'results';
                room.prune();
                changed = true;
            }
            if (changed || sounds.size) publish();
            if (solo) draw(localCtx, entries[0].game);
            else {
                renderBoards(entries, pilot => active(pilot) && !pilot.online ? 'Reconnecting…' : label(stateFor(pilot)), draw);
                if (phase === 'playing' && now >= nextPreview) {
                    nextPreview = now + 50;
                    for (const pilot of entries) room.sendFrame(pilot.id, pilot.game);
                }
            }
        } else if (room.mode === 'phone' && preview) {
            const elapsed = Math.max(0, Math.min(.05, (now - preview.at) / 1000));
            const x = Math.max(12, Math.min(WIDTH - 12, preview.game.x + elapsed * preview.vx));
            draw(localCtx, { ...preview.game, x });
        }
        music();
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
})();

// Bindings used by the shared Web Audio oscillator in audio.js.
let AC;
let sfxGain;

(() => {
    const $ = id => document.getElementById(id);
    const { WIDTH, HEIGHT, NET, POSITIONS } = BouncingBabies;
    const localCtx = $('field').getContext('2d');
    const renderBoards = RetroRooms.makeBoards($('boards'), WIDTH, HEIGHT);
    const pads = [...$('pad').querySelectorAll('button')];
    const magenta = '#ff55ef';
    const cyan = '#55f5ff';
    const white = '#fff8ff';
    const floor = 191;
    const pixelColors = { m: magenta, c: cyan, w: white, d: '#34142f' };
    const fire = [
        '.....m......', '.....mm.....', '......mm.m..', '..m...mmmm..',
        '..mm..mmmm..', '..mmm.mmwmm.', '.mmmmmmwwmm.', '.mmwmmwwwmm.',
        'mmmmwwwwmmm.', '.mmmmwmmmm..', '..mmmmmmm...'
    ];
    const child = [
        '.......ww...', '......wmmw..', '......wwww..', '...wwwwww...',
        '.wwmwwwwwcw.', '.mmwwwmww...', '...wwwwmww..', '...ww..www..'
    ];
    const firefighter = [
        '...mmmm....', '..mmmmmmm..', '..wwwwwwww.', '...wddw....',
        '...wwww....', '..ccccc....', '..cccccc...', '..ccccccccc',
        '..ccwwcc...', '...mmmmm...', '..mm..mm...', '..mm..mm...',
        '.mmm..mmm..'
    ];
    let solo = false;
    let entries = [];
    let phase = 'menu';
    let view = { phase: 'menu' };
    let top = 0;
    let sound = true;
    let previousFrame = 0;

    try {
        top = Math.max(0, Number(localStorage.getItem('bouncingbabies-best')) || 0);
        sound = localStorage.getItem('bouncingbabies-sound') !== 'off';
    } catch (_) {}

    function text(id, value) {
        const el = $(id);
        if (el.textContent !== value) el.textContent = value;
    }

    function unlock() {
        if (!sound || room.mode === 'phone') return;
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return;
        try {
            if (!AC) {
                AC = new Context();
                sfxGain = AC.createGain();
                sfxGain.gain.value = .43;
                sfxGain.connect(AC.destination);
            }
            if (AC.state === 'suspended') AC.resume().catch(() => {});
        } catch (_) { /* A browser can play without Web Audio support. */ }
    }

    const notes = {
        jump: [[350, .07, 241, .077]],
        bounce: [[403, .10, 730, .20]],
        save: [[645, .14, 812, .17], [816, .20, 650, .15]],
        miss: [[205, .22, 70, .21]],
        wave: [[523, .10, 0, .15], [659, .10, 0, .15], [784, .2, 0, .15]],
        over: [[392, .13, 0, .13], [294, .13, 0, .13], [196, .29, 0, .13]]
    };

    function beep(event) {
        if (!sound || AC?.state !== 'running') return;
        let when = 0;
        for (const [freq, dur, slide, vol] of notes[event]) {
            tone(freq, dur, { type: 'square', vol, slide, when, lp: 2250, attack: .004 });
            when += dur * .83;
        }
    }

    function active(pilot) {
        return !pilot.forfeit && pilot.game.phase === 'playing';
    }

    function rowFor(pilot) {
        return {
            id: pilot.id, slot: pilot.slot, name: pilot.name, lane: pilot.game.lane, saved: pilot.game.saved,
            wave: pilot.game.wave, chances: pilot.game.chances, time: pilot.game.time,
            status: pilot.forfeit ? 'forfeit' : pilot.game.phase
        };
    }

    function label(row) {
        const count = row.saved + ' saved · Wave ' + row.wave;
        return row.status === 'forfeit' ? count + ' · Disconnected' : count;
    }

    function show(state) {
        view = state;
        const tv = room.mode === 'tv';
        const remote = room.mode === 'phone';
        const playing = state.phase === 'playing';
        const over = state.phase === 'results';
        const lobby = state.phase === 'lobby';
        const self = state.rows?.find(p => p.id === (solo ? 'solo' : state.self));
        const captain = !remote || state.self === state.captain;
        const catching = playing && self?.status === 'playing';
        const lead = state.roster?.find(p => p.id === state.captain);
        document.body.classList.toggle('tv', tv);
        document.body.classList.toggle('controller', remote);
        $('menu').hidden = state.phase !== 'menu';
        $('sound').hidden = remote;
        $('lobby').hidden = !tv || !lobby;
        $('remote-start').hidden = !remote || !lobby;
        $('start').hidden = !captain;
        $('game').hidden = !playing;
        $('field').hidden = !solo;
        $('boards').hidden = !tv;
        $('pad').hidden = !catching;
        $('keys').hidden = tv;
        $('controller-name').hidden = !remote || !self;
        $('results').hidden = !over;
        $('again').hidden = tv || !captain;
        $('result-hint').hidden = solo;
        $('standings').hidden = solo;
        if (lobby) {
            const names = state.roster.map(p => (p.slot + 1) + 'P ' + p.name).join('  ·  ');
            text('roster', names || 'Waiting for players…');
            text('brief-roster', names);
            text('lobby-hint', lead ? lead.name + ' starts the rescue from their phone.' : 'Scan to join. Up to four players can rescue together.');
            text('start-hint', captain ? 'Watch your playfield on the TV. Tap a position to move your net.'
                : 'Waiting for ' + (lead?.name || 'the captain') + ' to start.');
        }
        if (playing) {
            text('controller-name', self ? (self.slot + 1) + 'P ' + self.name : '');
            text('scoreline', self ? 'Wave ' + self.wave + ' · Saved ' + self.saved + ' · Chances ' + self.chances : '');
            text('keys', !catching ? 'Rescue over. Waiting for the round to finish.'
                : remote ? 'Watch your playfield on the TV. Tap a position to move the net.' : 'Press 1, 2, 3, or the arrow keys to move the net.');
            for (const [i, button] of pads.entries()) button.setAttribute('aria-pressed', String(i === self?.lane));
        }
        if (over) {
            text('result-score', solo ? self.saved + ' rescued · Wave ' + self.wave + ' · Best ' + state.top : 'Rescue scores');
            text('result-hint', tv || !captain ? (lead ? lead.name + ' can start another rescue.'
                : 'Join room ' + room.code + ' to play again.') : '');
            if (!solo) RetroRooms.scorecard($('standings'), state.rows, label);
        }
    }

    function publish() {
        const roster = room.roster().filter(p => p.online);
        const rows = entries.map(rowFor);
        if (phase === 'results') rows.sort((a, b) =>
            Number(a.status === 'forfeit') - Number(b.status === 'forfeit') || b.saved - a.saved || b.wave - a.wave || b.time - a.time);
        const state = { phase, roster, rows, top, captain: room.captain() };
        show(state);
        if (room.mode === 'tv') room.publish(state);
    }

    function bindRoster() {
        if (phase === 'menu') {
            phase = 'lobby';
            text('room-code', room.code);
            room.qr($('qr'));
        }
        publish();
    }

    const room = RetroRooms.connect('bouncingbabies-v2-', {
        accepting: () => phase !== 'playing', notice: message => text('notice', message),
        onRoster: bindRoster, onInput: command, onView: show
    });

    function start() {
        const pilots = solo ? [{ id: 'solo', name: 'You', slot: 0 }] : room.roster().filter(p => p.online);
        if (!pilots.length) return;
        const seed = Math.floor(Math.random() * 2 ** 32);
        room.prune();
        entries = pilots.map(p => ({ ...p, online: true, forfeit: false, game: BouncingBabies.create(seed) }));
        phase = 'playing';
        publish();
    }

    function command(id, msg, captain) {
        if (msg.type === 'lane' && phase === 'playing') {
            const pilot = entries.find(p => p.id === id && active(p));
            if (pilot && BouncingBabies.move(pilot.game, msg.lane)) publish();
        } else if (msg.type === 'start' && captain && ['lobby', 'results'].includes(phase)) {
            start();
        }
    }

    function send(msg) {
        if (room.mode === 'phone') room.send(msg);
        else if (solo) {
            unlock();
            command('solo', msg, true);
        }
    }

    function updateSoundLabel() {
        text('sound', sound ? 'Sound on' : 'Sound off');
        $('sound').setAttribute('aria-pressed', String(sound));
    }

    function playSolo() {
        if (solo || room.mode) return;
        solo = true;
        unlock();
        start();
    }

    $('solo').onclick = playSolo;
    $('host').onclick = () => { if (!solo) { unlock(); room.host(); } };
    $('qr-library').addEventListener('load', () => { if (room.mode === 'tv') room.qr($('qr')); });
    $('join').onsubmit = event => {
        event.preventDefault();
        if (!solo) room.join($('code').value, $('pilot').value);
    };
    $('start').onclick = $('again').onclick = () => send({ type: 'start' });
    $('pilot').value = savedName().slice(0, 16);
    $('code').value = (new URLSearchParams(location.search).get('room') || '').slice(0, 4).toUpperCase();
    $('choices').hidden = /^[A-Z]{4}$/.test($('code').value);
    $('code').oninput = () => { if (!$('code').value) $('choices').hidden = false; };
    $('sound').onclick = () => {
        sound = !sound;
        if (sfxGain) sfxGain.gain.value = sound ? .43 : 0;
        if (sound) unlock();
        try { localStorage.setItem('bouncingbabies-sound', sound ? 'on' : 'off'); } catch (_) {}
        updateSoundLabel();
    };
    updateSoundLabel();

    for (const [lane, button] of pads.entries()) {
        button.onpointerdown = event => { if (event.button === 0) send({ type: 'lane', lane }); };
        button.onclick = event => { if (event.detail === 0) send({ type: 'lane', lane }); };
    }

    document.addEventListener('keydown', event => {
        if (event.target.matches('input') || event.repeat) return;
        if (event.code === 'Space' && event.target.matches('button, a')) return;
        if (event.code === 'Space' && !$('choices').hidden && !solo && !room.mode) {
            event.preventDefault();
            playSolo();
        } else if (event.code === 'Space' && view.phase === 'results' && room.mode !== 'tv') {
            event.preventDefault();
            send({ type: 'start' });
        } else if (!$('pad').hidden) {
            const self = view.rows.find(p => p.id === (solo ? 'solo' : view.self));
            const digit = /^(?:Digit|Numpad)([123])$/.exec(event.code);
            const lane = digit ? Number(digit[1]) - 1 : event.code === 'ArrowLeft' ? Math.max(0, self.lane - 1)
                : event.code === 'ArrowRight' ? Math.min(2, self.lane + 1) : null;
            if (lane !== null) {
                event.preventDefault();
                send({ type: 'lane', lane });
            }
        }
    });

    function draw(ctx, game) {
        function rect(x, y, width, height, color) {
            ctx.fillStyle = color;
            ctx.fillRect(Math.round(x), Math.round(y), width, height);
        }

        function sprite(pattern, x, y, mirror = false) {
            for (const [r, row] of pattern.entries()) {
                for (let c = 0; c < row.length; c++) {
                    const color = pixelColors[row[c]];
                    if (color) rect(x + (mirror ? row.length - c - 1 : c), y + r, 1, 1, color);
                }
            }
        }

        function caption(label, x, y, color = white, size = 9, align = 'left') {
            ctx.font = 'bold ' + size + 'px monospace';
            ctx.textAlign = align;
            ctx.fillStyle = color;
            ctx.fillText(label, x, y);
        }

        function building(time, wave) {
            rect(0, 27, 24, floor - 27, magenta);
            rect(0, 27, 24, 2, white);
            rect(23, 28, 1, floor - 28, white);
            for (const y of [39, 65, 91, 117, 143]) {
                rect(0, y, 23, 15, white);
                rect(0, y + 1, 22, 13, '#000');
                const burning = y === 65 || (Math.floor(time * 3 + y + wave) % 6 < 3);
                if (burning) sprite(fire, 5 + Math.floor(time * 8 + y) % 5, y + 1, Math.floor(time * 5 + y) % 2 === 0);
            }
            sprite(fire, 5 + Math.floor(time * 7) % 5, 16, Math.floor(time * 4) % 2 === 0);
            if (Math.floor(time * 6) % 2 === 0) rect(18, 61, 5, 3, cyan);
        }

        function ambulance(time) {
            rect(281, 157, 39, 25, white);
            rect(294, 178, 26, 6, magenta);
            rect(285, 162, 12, 13, '#140d17');
            rect(285, 176, 36, 1, magenta);
            rect(301, 163, 12, 3, magenta);
            rect(305, 159, 3, 11, magenta);
            rect(309, 152, 7, 4, Math.floor(time * 5) % 2 ? cyan : magenta);
            rect(301, 180, 17, 9, magenta);
            rect(299, 182, 21, 5, magenta);
            rect(303, 182, 13, 5, '#000');
            rect(307, 183, 5, 3, white);
        }
        const { time, lane, babies, effects, wave, saved, chances } = game;
        rect(0, 0, WIDTH, HEIGHT, '#000');
        building(time, wave);
        ambulance(time);
        rect(0, floor, WIDTH, 1, white);
        for (let i = 0; i < chances; i++) sprite(child, 31 + i * 16, 5);
        caption('WAVE ' + String(wave).padStart(2, '0'), 130, 12, cyan);
        caption('SAVED ' + String(saved).padStart(3, '0'), 311, 12, white, 9, 'right');
        for (let i = 0; i < 3; i++) {
            const x = POSITIONS[i + 1].x;
            const active = i === lane;
            rect(x - 16, floor + 1, 32, 1, active ? cyan : '#63345d');
            caption(String(i + 1), x, 199, active ? cyan : '#c898c3', 8, 'center');
        }
        const x = POSITIONS[lane + 1].x;
        sprite(firefighter, x - 28, 177);
        sprite(firefighter, x + 17, 177, true);
        const bounce = effects.some(e => e.kind === 'bounce' && e.lane === lane && time - e.at < .12);
        rect(x - 18, NET, 36, 1, magenta);
        rect(x - 12, NET + (bounce ? 3 : 1), 24, 1, white);
        for (const baby of babies) {
            const p = BouncingBabies.pointFor(baby, time);
            sprite(child, p.x - 6, p.y - 7);
        }
        for (const effect of effects) {
            const cx = POSITIONS[effect.lane + 1].x;
            if (effect.kind === 'miss') caption('MISS', cx, 166, magenta, 9, 'center');
            else if (time - effect.at < .20) {
                rect(cx - 9, NET - 4, 2, 2, cyan);
                rect(cx + 8, NET - 5, 2, 2, white);
            }
        }
        if (game.phase === 'over') caption('RESCUE OVER', WIDTH / 2, 83, magenta, 16, 'center');
        else if (game.launched === 0) caption(wave === 1 ? 'READY' : 'WAVE ' + wave, WIDTH / 2, 83, cyan, 14, 'center');
    }

    function frame(now) {
        const dt = Math.min(.04, (now - (previousFrame || now)) / 1000);
        previousFrame = now;
        if (phase === 'playing' && entries.length) {
            const seats = room.roster();
            const sounds = new Set();
            let changed = false;
            for (const pilot of entries) {
                const seat = seats.find(p => p.id === pilot.id);
                pilot.online = solo || Boolean(seat?.online);
                if (!active(pilot)) continue;
                if (pilot.online) {
                    const events = BouncingBabies.step(pilot.game, dt);
                    for (const event of events) sounds.add(event);
                } else if (seat?.awaySince != null && now - seat.awaySince >= RetroRooms.AWAY_LIMIT) {
                    pilot.forfeit = true;
                    changed = true;
                }
                if (pilot.game.saved > top) {
                    top = pilot.game.saved;
                    try { localStorage.setItem('bouncingbabies-best', String(top)); } catch (_) {}
                }
            }
            sounds.forEach(beep);
            if (!entries.some(active)) {
                phase = 'results';
                room.prune();
                changed = true;
            }
            if (changed || [...sounds].some(event => ['save', 'miss', 'wave', 'over'].includes(event))) publish();
            if (solo) draw(localCtx, entries[0].game);
            else renderBoards(entries, pilot => active(pilot) && !pilot.online ? 'Reconnecting…' : label(rowFor(pilot)), draw);
        }
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
})();

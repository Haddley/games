// audio.js uses these two bindings for its oscillator and envelope.
let AC;
let sfxGain;

const SkyKidSound = (() => {
    let muted = false;
    let nextNote = 0;
    let beat = 0;
    const tune = [67, 72, 76, 74, 72, null, 69, 72, 74, 77, 76, 74, 71, null, 67, null,
        69, 74, 77, 76, 74, 72, 69, null, 67, 71, 74, 72, 76, 72, 67, null];
    const bass = [48, 48, 45, 45, 50, 50, 43, 43, 50, 50, 45, 45, 43, 43, 48, 48];
    const hz = note => 440 * 2 ** ((note - 69) / 12);

    function unlock() {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return;
        try {
            if (!AC) {
                AC = new Context();
                sfxGain = AC.createGain();
                sfxGain.gain.value = muted ? 0 : .52;
                sfxGain.connect(AC.destination);
            }
            if (AC.state === 'suspended') AC.resume().catch(() => {});
        } catch (_) { /* Audio support varies on TV browsers. */ }
    }

    function mute(value) {
        muted = value;
        if (sfxGain) sfxGain.gain.value = value ? 0 : .52;
    }

    function notes(melody, length = .17, volume = .19) {
        melody.forEach((note, i) => tone(hz(note), length, {
            type: 'square', vol: volume, when: i * length * .84, attack: .004, lp: 2400
        }));
    }

    const effects = {
        ready: () => notes([67], .09),
        takeoff: () => notes([60, 64, 67, 72], .13),
        pickup: () => notes([72, 79, 84], .08),
        land: () => notes([69, 72, 77], .15),
        clear: () => notes([72, 76, 79, 84], .2),
        gameOver: () => notes([67, 64, 61, 55], .19),
        recover: () => notes([65, 72, 79], .08),
        fire: () => tone(260, .045, { type: 'square', slide: 150, vol: .048, attack: .002, lp: 1200 }),
        loop: () => tone(218, .22, { type: 'square', slide: 840, vol: .08, lp: 1800 }),
        drop: () => tone(600, .34, { type: 'triangle', slide: 115, vol: .16 }),
        hit: () => tone(164, .21, { type: 'sawtooth', slide: 70, vol: .16, lp: 870 }),
        burst: () => tone(126, .13, { type: 'square', slide: 48, vol: .16, lp: 1000 }),
        crash: () => tone(143, .41, { type: 'sawtooth', slide: 34, vol: .24, lp: 650 }),
        explode: () => tone(125, .3, { type: 'sawtooth', slide: 28, vol: .25, lp: 890 })
    };

    function play(type) {
        if (AC?.state === 'running' && !muted) effects[type]?.();
    }

    function update(flying) {
        if (!flying || muted || AC?.state !== 'running') {
            nextNote = 0;
            beat = 0;
            return;
        }
        const now = AC.currentTime;
        if (nextNote < now - .08) nextNote = now + .025;
        while (nextNote < now + .095) {
            const options = { when: Math.max(0, nextNote - now), lp: 1600, attack: .004 };
            const lead = tune[beat % tune.length];
            if (lead) tone(hz(lead), .14, { ...options, type: 'square', vol: .061 });
            if (beat % 2 === 0) tone(hz(bass[(beat / 2) % bass.length]), .19, { ...options, type: 'triangle', vol: .09 });
            nextNote += .182;
            beat++;
        }
    }

    return { unlock, mute, play, update };
})();

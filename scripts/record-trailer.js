#!/usr/bin/env node
// Records a short trailer of the games built in this stretch: real Playwright video of each
// game's own simulation, cut around its best moment, assembled with title cards by ffmpeg.
//
//   node scripts/record-trailer.js          # records clips + cards, leaves segments in trailers/
//
// Why record rather than screenshot: a trailer of a party game has to show the thing moving —
// votes sliding in, a clock dropping, a drawing landing in a frame. Stills of a scoreboard
// prove nothing. Playwright records the actual browser surface, so what you see is the game
// running, not a mock-up of it.
//
// The clipping offsets are measured, not guessed: the script notes how long after navigation
// the interesting phase arrived and hands that timestamp to ffmpeg as -ss. Everything is
// normalised to 1280x720 / 30fps / h264 so the segments concatenate cleanly.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'trailers');
const RAW = path.join(OUT, 'raw');
const SEG = path.join(OUT, 'seg');
const BASE = process.env.TRAILER_BASE || 'http://127.0.0.1:8231';
const W = 1280, H = 720, FPS = 30;
const HOLD_MS = 9500;             // how much of the highlight each clip keeps
const CARD_SECS = 2.6;

// ── the reel: one scene per game, with the moment worth showing ──
const SCENES = [
    { game: 'bigmouth', players: 6, title: 'BIGMOUTH',
      hook: 'Two people. One prompt. Nobody knows who wrote what.',
      caption: 'two answers, no authors — the room picks the funnier one',
      // bigmouth names its phases its own way: viewer_write → vote_phase → viewer_pair_reveal
      // → viewer_lash_write. Guessing "viewer_reveal" recorded three minutes of lobby and put
      // the QR code in the trailer, twice, which is how this comment got written.
      wait: 'vD && vD.type === "viewer_pair_reveal"' },
    { game: 'splitsville', players: 6, title: 'SPLITSVILLE',
      hook: 'Fill the blank. Then make the room disagree.',
      caption: 'you score for splitting the vote as close to 50/50 as possible',
      wait: 'vD && vD.type === "viewer_reveal"' },
    { game: 'glossary', players: 6, title: 'GLOSSARY',
      hook: 'A word that does not exist. Three rounds. One chain.',
      caption: 'each round builds on the last winner, so the joke compounds',
      wait: 'vD && vD.type === "viewer_reveal"' },
    { game: 'fauxgallery', players: 5, title: 'FAUXGALLERY',
      hook: 'Draw it badly. Title it beautifully.',
      caption: 'the real title is one of the lies on the wall — the room must pick it',
      wait: 'vD && vD.type === "viewer_reveal"' },
    { game: 'chorewars', players: 5, title: 'CHOREWARS',
      hook: 'One family, one day, one shared clock. Nobody wins.',
      caption: 'three chores at once, racing the clock towards six o\u2019clock',
      wait: 'vD && vD.type === "viewer_chore"' },
];
const INTRO = {
    title: 'FIVE NEW GAMES',
    hook: 'multiplayer browser games \u2014 phones as controllers, no installs, no server',
    caption: 'every one runs peer-to-peer: the room is the machine',
};
const OUTRO = {
    title: 'GAME NIGHT',
    hook: '29 games \u00b7 pick a face once, it follows you into all of them',
    caption: 'haddley.github.io',
};

function fontFile() {
    const cands = [
        '/System/Library/Fonts/Supplemental/Arial.ttf',
        '/System/Library/Fonts/Helvetica.ttc',
        '/Library/Fonts/Arial.ttf',
    ];
    return cands.find(f => fs.existsSync(f)) || null;
}

// a title card, rendered as a page and screenshotted — cheaper than drawing text in ffmpeg
async function card(browser, spec, index, total) {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    await page.setContent(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>
      @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@700&family=Nunito:wght@800;900&display=swap');
      html,body{margin:0;height:100%}
      body{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;
        background:radial-gradient(120% 120% at 50% 0%,#241a2e,#0d0a12 70%);color:#f4eede;
        font-family:'Nunito',system-ui,sans-serif;text-align:center;padding:60px}
      .n{font-family:'JetBrains Mono',monospace;font-size:15px;letter-spacing:.5em;color:#c9a227;opacity:.9}
      h1{font-family:'Caveat',cursive;font-size:110px;margin:0;line-height:.95;letter-spacing:-.01em}
      p{font-size:26px;font-weight:800;margin:0;max-width:900px;line-height:1.35;color:#d9d0c0}
      .cap{font-size:17px;font-weight:600;color:#8f8676;margin-top:10px}
      .rule{width:120px;height:3px;background:#c9a227;border-radius:2px;opacity:.8}
    </style></head><body>
      <div class="n">${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}</div>
      <h1>${spec.title}</h1>
      <div class="rule"></div>
      <p>${spec.hook}</p>
      ${spec.caption ? `<div class="cap">${spec.caption}</div>` : ''}
    </body></html>`);
    await page.waitForTimeout(700);            // let the webfonts land
    const p = path.join(SEG, `card-${String(index).padStart(2, '0')}.png`);
    await page.screenshot({ path: p });
    await page.close();
    return p;
}

async function record(browser, scene) {
    const dest = path.join(RAW, `${scene.game}.webm`);
    const atFile = path.join(RAW, `${scene.game}.at`);
    if (process.env.TRAILER_REUSE === '1' && fs.existsSync(dest) && fs.existsSync(atFile)) {
        const at = Number(fs.readFileSync(atFile, 'utf8')) || 0;
        console.log(`  ${scene.game}: reusing clip (highlight at ${at.toFixed(1)}s)`);
        return { file: dest, at };
    }
    const dir = path.join(RAW, scene.game);
    fs.mkdirSync(dir, { recursive: true });
    const ctx = await browser.newContext({
        viewport: { width: W, height: H }, recordVideo: { dir, size: { width: W, height: H } },
    });
    const page = await ctx.newPage();
    const t0 = Date.now();
    const url = `${BASE}/${scene.game}.html?mode=tvsimulation&players=${scene.players}`;
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    let at = 0;
    try {
        await page.waitForFunction(new Function(`return (${scene.wait});`), null, { timeout: 180000 });
        at = (Date.now() - t0) / 1000;
    } catch (e) {
        console.log(`  ! ${scene.game}: never reached the highlight (${scene.wait}) \u2014 using 0`);
    }
    await page.waitForTimeout(HOLD_MS);
    const video = page.video();
    await ctx.close();
    const src = await video.path();
    fs.copyFileSync(src, dest);
    fs.writeFileSync(atFile, String(at));
    console.log(`  ${scene.game}: highlight at ${at.toFixed(1)}s, clip ${(HOLD_MS / 1000).toFixed(1)}s`);
    return { file: dest, at };
}

function ff(args) { return execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args]); }

// A lower third, as a transparent PNG. `drawtext` is not in this ffmpeg build (no freetype), and
// the browser is already here — so the caption is rendered as HTML and overlaid with `overlay`.
async function captionPNG(browser, text, out) {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    await page.setContent(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>
      @import url('https://fonts.googleapis.com/css2?family=Nunito:wght@800&display=swap');
      html,body{margin:0;height:100%;background:transparent}
      .wrap{position:absolute;left:0;right:0;bottom:34px;display:flex;justify-content:center}
      .cap{font-family:'Nunito',system-ui,sans-serif;font-weight:800;font-size:25px;color:#fff;
        background:rgba(10,8,14,.62);padding:12px 22px;border-radius:12px;max-width:1050px;
        text-align:center;line-height:1.3;box-shadow:0 6px 20px rgba(0,0,0,.35)}
    </style></head><body><div class="wrap"><div class="cap">${text}</div></div></body></html>`);
    await page.waitForTimeout(500);
    await page.screenshot({ path: out, omitBackground: true });
    await page.close();
}

function segmentFromCard(png, out) {
    ff(['-loop', '1', '-i', png, '-t', String(CARD_SECS),
        '-vf', `scale=${W}:${H},fps=${FPS},format=yuv420p`, '-c:v', 'libx264', '-crf', '20', out]);
}
function segmentFromClip(clip, out, scene, caption) {
    const ss = Math.max(0, clip.at - 0.5);
    ff(['-ss', String(ss), '-t', String(HOLD_MS / 1000), '-i', clip.file, '-i', caption,
        '-filter_complex',
        `[0:v]scale=${W}:${H},fps=${FPS},format=yuv420p[bg];[bg][1:v]overlay=0:0:format=auto,format=yuv420p[v]`,
        '-map', '[v]', '-c:v', 'libx264', '-crf', '21', '-preset', 'medium', out]);
}

(async () => {
    fs.mkdirSync(RAW, { recursive: true });
    fs.mkdirSync(SEG, { recursive: true });
    const browser = await chromium.launch();

    console.log('title cards…');
    const cards = [];
    cards.push(await card(browser, INTRO, 0, SCENES.length + 2));
    for (let i = 0; i < SCENES.length; i++) cards.push(await card(browser, SCENES[i], i + 1, SCENES.length + 2));
    cards.push(await card(browser, OUTRO, SCENES.length + 1, SCENES.length + 2));

    console.log('recording…');
    const clips = [];
    for (const scene of SCENES) clips.push(await record(browser, scene));
    await browser.close();

    console.log('captions…');
    const caps = [];
    const capBrowser = await chromium.launch();
    for (let i = 0; i < SCENES.length; i++) {
        const png = path.join(SEG, `cap-${i}.png`);
        await captionPNG(capBrowser, SCENES[i].caption, png);
        caps.push(png);
    }
    await capBrowser.close();

    console.log('cutting…');
    const list = [];
    for (let i = 0; i < SCENES.length; i++) {
        const a = path.join(SEG, `seg-${i}-card.mp4`);
        const b = path.join(SEG, `seg-${i}-clip.mp4`);
        segmentFromCard(cards[i], a);
        try { segmentFromClip(clips[i], b, SCENES[i], caps[i]); list.push(a, b); }
        catch (e) { console.log(`  ! ${SCENES[i].game}: cut failed (${e.message.split('\n')[0]})`); list.push(a); }
    }
    const outro = path.join(SEG, 'seg-outro.mp4');
    segmentFromCard(cards[cards.length - 1], outro);
    list.push(outro);

    const concatList = path.join(SEG, 'list.txt');
    fs.writeFileSync(concatList, list.map(f => `file '${f}'`).join('\n') + '\n');
    const final = path.join(OUT, 'new-games-trailer.mp4');
    ff(['-f', 'concat', '-safe', '0', '-i', concatList, '-c', 'copy', final]);
    console.log(`\n${final}`);
    console.log(fs.statSync(final).size ? `  ${(fs.statSync(final).size / 1048576).toFixed(1)} MB` : '');
})();

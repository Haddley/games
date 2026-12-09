#!/usr/bin/env node
// Reads an image and reports the things that actually transfer to CSS: the dominant palette
// (with proportions), overall brightness, and where the content sits in a coarse grid.
//
//   node scripts/image-palette.js screenshots/foo.png [more.png…]
//
// WHY THIS EXISTS: this agent cannot see images (the harness refuses image input to the model
// it runs), so "look at a screenshot of the game we're styling after" is not possible. What IS
// possible is measurement — decoding the pixels and reporting the numbers a stylesheet needs:
// which colours dominate and in what proportion, how bright the surface is, and whether the
// frame is busy at the top or bottom. That is the honest 80% of styling by reference.
//
// Decoding is done by ffmpeg (already required for the trailer script), scaled to 160px wide so
// a 4K screenshot and a phone shot give comparable answers.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const SAMPLES = 160;               // analysis width; height follows the aspect ratio

function decode(file) {
    const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', file,
        '-vf', `scale=${SAMPLES}:-1`, '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'],
        { maxBuffer: 1 << 26 });
    const probe = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0',
        '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file]).toString().trim();
    const [w, h] = probe.split(',').map(Number);
    const ow = SAMPLES, oh = Math.max(1, Math.round(h / w * SAMPLES));
    return { buf, ow, oh, w, h };
}

const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const hex = (r, g, b) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v)))
    .toString(16).padStart(2, '0')).join('');

function analyse(file) {
    const { buf, ow, oh, w, h } = decode(file);
    // quantise to 5 bits per channel so near-identical pixels merge into one swatch
    const counts = new Map();
    let sr = 0, sg = 0, sb = 0, n = 0;
    for (let i = 0; i < buf.length; i += 3) {
        const r = buf[i], g = buf[i + 1], b = buf[i + 2];
        const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
        const c = counts.get(key) || { r: 0, g: 0, b: 0, n: 0 };
        c.r += r; c.g += g; c.b += b; c.n++;
        counts.set(key, c);
        sr += r; sg += g; sb += b; n++;
    }
    const total = n;
    const palette = [...counts.values()]
        .sort((a, b) => b.n - a.n)
        .slice(0, 8)
        .map(c => {
            const r = c.r / c.n, g = c.g / c.n, b = c.b / c.n;
            return { hex: hex(r, g, b), share: +(100 * c.n / total).toFixed(1), lum: Math.round(lum(r, g, b)) };
        });

    // a coarse 4x3 luminance map: where is it busy/bright?
    const cols = 4, rows = 3, cell = new Float64Array(cols * rows), cn = new Float64Array(cols * rows);
    for (let y = 0; y < oh; y++) {
        for (let x = 0; x < ow; x++) {
            const i = (y * ow + x) * 3;
            const cx = Math.min(cols - 1, Math.floor(x / ow * cols));
            const cy = Math.min(rows - 1, Math.floor(y / oh * rows));
            cell[cy * cols + cx] += lum(buf[i], buf[i + 1], buf[i + 2]);
            cn[cy * cols + cx]++;
        }
    }
    const grid = [];
    for (let r = 0; r < rows; r++) {
        grid.push([...Array(cols)].map((_, c) => Math.round(cell[r * cols + c] / cn[r * cols + c])));
    }
    return { file: path.basename(file), size: `${w}×${h}`,
             meanLum: Math.round(lum(sr / total, sg / total, sb / total)), palette, grid };
}

for (const f of process.argv.slice(2)) {
    if (!fs.existsSync(f)) { console.log(`missing: ${f}`); continue; }
    const a = analyse(f);
    console.log(`\n${a.file}  ${a.size}  mean luminance ${a.meanLum}/255`);
    console.log('  palette: ' + a.palette.map(p => `${p.hex} ${String(p.share).padStart(5)}% (lum ${p.lum})`).join('  '));
    console.log('  layout (luminance, 4 cols × 3 rows, darker = quieter):');
    a.grid.forEach(row => console.log('    ' + row.map(v => String(v).padStart(4)).join('')));
}

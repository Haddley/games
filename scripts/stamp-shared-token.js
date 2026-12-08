#!/usr/bin/env node
// Stamps the shared-script cache-busting token onto every page, and records what it stamped.
//
// WHY THIS EXISTS. The rules that decide rejoining, room codes and the whole shared UI live in
// common.js / p2p.js / cards.js / … and GitHub Pages caches them. A phone (or a CDN) holding
// yesterday's copy runs yesterday's rules while the game's own inline code is new — which looks
// exactly like "the fix didn't work". The token is how a page asks for a fresh copy.
//
// The convention was documented but only half-guarded: unit/presence.test.js asserted that a
// token was PRESENT and that pages AGREED, not that it had been BUMPED when a shared file
// changed. So it was possible to edit common.js six times in an afternoon, never bump, and have
// every test pass — while real browsers kept serving a copy that had no `roleSwitchHTML`, so the
// "This device:" switch silently vanished everywhere (`typeof x === 'function'` guards make a
// stale copy degrade quietly, which is right, but it means nobody gets told).
//
// Now the digest of the shared files is recorded alongside the token, and the unit suite fails
// when they disagree. Fixing that means running this script:
//
//     node scripts/stamp-shared-token.js
//
// which picks the token, rewrites every page and re-records the digest in one step.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const RECORD = path.join(__dirname, 'shared-token.json');
// every first-party script a page can load from the repo root
const SHARED = ['common.js', 'p2p.js', 'fx.js', 'audio.js', 'ambient.js',
    'dice.js', 'cards.js', 'character.js', 'bracket.js', 'buzzin-puzzles.js'];

function digest() {
    const h = crypto.createHash('sha256');
    SHARED.forEach(f => {
        const p = path.join(ROOT, f);
        h.update(f);
        h.update(fs.existsSync(p) ? fs.readFileSync(p) : '');
    });
    return h.digest('hex').slice(0, 16);
}

function shortHash() {
    try { return execSync('git rev-parse --short HEAD', { cwd: ROOT }).toString().trim(); }
    catch (_) { return 'dev'; }                       // no git: still produce a usable token
}

function today() {
    const d = new Date();
    return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
}

const nextToken = process.argv[2] || `${today()}-${shortHash()}`;
const record = { token: nextToken, digest: digest(), files: SHARED };

// rewrite every page that loads a shared script
let touched = 0;
fs.readdirSync(ROOT).filter(f => f.endsWith('.html')).forEach(file => {
    const p = path.join(ROOT, file);
    const before = fs.readFileSync(p, 'utf8');
    let after = before;
    SHARED.forEach(js => {
        const esc = js.replace('.', '\\.');
        after = after.replace(new RegExp(`src="${esc}(\\?v=[^"]*)?"`, 'g'), `src="${js}?v=${nextToken}"`);
    });
    if (after !== before) { fs.writeFileSync(p, after); touched += 1; }
});

fs.writeFileSync(RECORD, JSON.stringify(record, null, 2) + '\n');
console.log(`token ${nextToken}`);
console.log(`digest ${record.digest}`);
console.log(`rewrote ${touched} page(s), recorded ${path.relative(ROOT, RECORD)}`);

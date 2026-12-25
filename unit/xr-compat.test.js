const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'xr-compat.js'), 'utf8');
const run = (userAgent, window) => new Function('window', 'navigator', source)(window, { userAgent });
const browser = () => { class XRRenderState { get layers() { return []; } } return { XRRenderState }; };

test('a Windows PC is not offered WebXR layers; a Quest still is; no VR at all is fine', () => {
    const pc = browser(); run('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edg/143', pc);
    assert.equal(new pc.XRRenderState().layers, undefined);
    const quest = browser(); run('Mozilla/5.0 (X11; Linux x86_64; Quest 3) OculusBrowser/40', quest);
    assert.deepEqual(new quest.XRRenderState().layers, []);
    run('Mozilla/5.0 (Windows NT 10.0)', {});
});

test('every page that draws with Three.js loads it', () => {
    for (const page of fs.readdirSync(root).filter(f => f.endsWith('.html'))) {
        const html = fs.readFileSync(path.join(root, page), 'utf8');
        if (html.includes('"three":')) assert.match(html, /<script src="xr-compat\.js\?v=\d+"><\/script>/, page);
    }
});

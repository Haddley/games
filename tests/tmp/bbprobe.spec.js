const { test, expect } = require('@playwright/test');
test.setTimeout(120_000);
test('probe', async ({ browser }) => {
    const tv = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    const errors = [];
    tv.on('console', m => errors.push('tv log: ' + m.text()));
    tv.on('pageerror', e => errors.push('tv pageerror: ' + e.message));
    tv.on('console', m => errors.push('tv log: ' + m.text()));
    await tv.goto('http://localhost:8231/bouncingbabies.html');
    await tv.getByRole('button', { name: /Host the party on this TV/ }).first().click();
    await tv.waitForTimeout(3000);
    const code = await tv.evaluate(() => (typeof roomCode !== 'undefined' ? roomCode : null));
    console.log('CODE:', code);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    const perr = [];
    p.on('console', m => perr.push('phone log: ' + m.text()));
    p.on('pageerror', e => perr.push('phone pageerror: ' + e.message));
    p.on('console', m => perr.push('phone log: ' + m.text()));
    await p.goto('http://localhost:8231/bouncingbabies.html?room=' + code);
    await p.locator('input[placeholder="Enter name"]').first().fill('Ava');
    await p.getByRole('button', { name: /Join with your phone/ }).first().click();
    await p.waitForTimeout(500);
    console.log('notice@0.5s:', await p.evaluate(() => { const n = document.getElementById('notice'); return n ? n.textContent : '(none)'; }));
    await p.waitForTimeout(2500);
    console.log('diag:', JSON.stringify(await p.evaluate(() => ({
        joinBtn: !!document.getElementById('join-btn'),
        joinDisabled: document.getElementById('join-btn') ? document.getElementById('join-btn').disabled : null,
        name: window.bb ? window.bb.name : null,
        code: window.bb ? window.bb.code : null,
        hasPeer: typeof Peer !== 'undefined',
        menuHidden: document.getElementById('menu') ? document.getElementById('menu').hidden : null
    }))));
    await p.waitForTimeout(5000);
    console.log('phone notice:', await p.evaluate(() => { const n = document.getElementById('notice'); return n ? n.textContent : '(none)'; }));
    console.log('tv notice:', await tv.evaluate(() => { const n = document.getElementById('notice'); return n ? n.textContent : '(none)'; }));
    console.log('phone mode:', await p.evaluate(() => { try { return eval('room.mode'); } catch (e) { return '?'; } }));
    console.log('H:', JSON.stringify(await tv.evaluate(() => (typeof H !== 'undefined' ? H : null))));
    console.log('roster:', JSON.stringify(await tv.evaluate(() => {
        try { return eval('room.roster()'); } catch (e) { return 'no room: ' + e.message; }
    })));
    console.log('errors:', JSON.stringify([...errors, ...perr]));
});

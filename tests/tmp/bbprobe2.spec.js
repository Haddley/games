const { test } = require('@playwright/test');
test.setTimeout(120_000);
test('silence probe', async ({ browser }) => {
    const tv = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    await tv.goto('http://localhost:8231/bouncingbabies.html');
    await tv.getByRole('button', { name: /Host the party on this TV/ }).first().click();
    await tv.waitForTimeout(2500);
    const code = await tv.evaluate(() => (typeof roomCode !== 'undefined' ? roomCode : null));
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    await p.goto('http://localhost:8231/bouncingbabies.html?room=' + code);
    await p.locator('input[placeholder="Enter name"]').first().fill('Ben');
    await p.getByRole('button', { name: /Join with your phone/ }).first().click();
    await tv.waitForTimeout(6000);
    console.log('seats:', JSON.stringify(await tv.evaluate(() => H ? H.players.map(x => x.name) : null)));
    console.log('present:', JSON.stringify(await tv.evaluate(() => typeof connectedPlayers === 'function' ? connectedPlayers().map(x => x.name) : null)));
    await p.evaluate(() => { if (typeof stopHeartbeat === 'function') stopHeartbeat(); });
    for (let i = 0; i < 5; i++) {
        await tv.waitForTimeout(5000);
        console.log('t+' + (i + 1) * 5 + 's present:', JSON.stringify(await tv.evaluate(() => typeof connectedPlayers === 'function' ? connectedPlayers().map(x => x.name) : null)));
    }
    console.log('phone hb timer:', await p.evaluate(() => { try { return eval('typeof _hbTimer !== "undefined" ? (_hbTimer ? "on" : "off") : "?"'); } catch (e) { return 'err'; } }));
});

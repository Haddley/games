// E2E for Splitsville — the split-down-the-middle game.
//
//  1. TV-first round over real PeerJS: three phones join, the captain starts, everyone fills
//     the blank, then the statements are put to the room one at a time. Asserts the things that
//     only this game can get wrong: an author cannot vote on their own statement, and the
//     points are exactly the closeness-to-centre maths.
//  2. The self-playing simulation must reach the podium with no console errors.
//
// Screenshots land in screenshots/ (splitsville-*.png).
//
// Run:  npx playwright test tests/splitsville.e2e.spec.js   (needs internet: PeerJS broker)

const { test, expect } = require('@playwright/test');
const fs = require('fs');

const PHONE = { width: 390, height: 844 };
const TV = { width: 1920, height: 1080 };
const SHOTS = 'screenshots';
const shot = (page, name) => page.screenshot({ path: `${SHOTS}/${name}.png` });

async function joinPhone(browser, code, name) {
    const p = await browser.newPage({ viewport: PHONE });
    await p.goto('/splitsville.html?room=' + code);
    await p.locator('input[placeholder="Enter name"]').fill(name);
    await p.getByRole('button', { name: /Join with your phone/ }).click();
    return p;
}

test('TV-first: fill the blank, argue, and score on the split', async ({ browser }) => {
    fs.mkdirSync(SHOTS, { recursive: true });
    const errors = [];

    const tv = await browser.newPage({ viewport: TV });
    tv.on('pageerror', e => errors.push('tv: ' + e.message));
    await tv.goto('/splitsville.html');
    await shot(tv, 'splitsville-01-home');
    await tv.getByRole('button', { name: /Host the party on this TV/ }).click();
    await expect(tv.locator('.cxl-code')).toBeVisible({ timeout: 30_000 });
    const code = await tv.evaluate(() => roomCode);
    expect(code).toMatch(/^[A-Z]{4}$/);

    const names = ['Ann', 'Bo', 'Cal'];
    const phones = [];
    for (const n of names) phones.push(await joinPhone(browser, code, n));
    await expect(tv.locator('.cxl-chip')).toHaveCount(3, { timeout: 30_000 });

    // one round keeps the test brisk; the game is played the same way either way
    await tv.evaluate(() => { H.settings.rounds = 1; broadcastLobby(); });

    // ── the captain starts, everyone gets the blank ──
    await phones[0].getByRole('button', { name: /Start the arguing/ }).click();
    for (const p of phones) await expect(p.locator('#fill-in')).toBeVisible({ timeout: 30_000 });
    await shot(phones[0], 'splitsville-02-phone-write');
    await shot(tv, 'splitsville-03-tv-write');

    // different fills, so no two statements read the same
    const fills = ['a very small cannon', 'the phrase "not again"', 'someone else\'s problem'];
    for (let i = 0; i < phones.length; i++) {
        await phones[i].locator('#fill-in').fill(fills[i]);
        await phones[i].getByRole('button', { name: /Lock it in/ }).click();
        await phones[i].waitForTimeout(150);
    }

    // ── the statements are judged one at a time ──
    await expect(tv.locator('.tv-title')).toContainText(/Yes or no/i, { timeout: 30_000 });
    await shot(tv, 'splitsville-04-tv-vote');

    // whoever is not the author gets YES/NO; the author gets told to sit still
    const authorIdx = await tv.evaluate(() => H.order.indexOf(H.order[H.qi]) >= 0 ? H.qi : -1);
    expect(authorIdx).toBeGreaterThanOrEqual(0);
    const statementsDone = [];
    for (let guard = 0; guard < 8; guard++) {
        // each statement is followed by a reveal, so WAIT for the next vote rather than
        // sampling the phase once — the reveal auto-advances after ~4s.
        const ready = await tv.waitForFunction(
            () => H.phase === 'vote' || H.phase === 'podium', null, { timeout: 25_000 }
        ).then(() => true).catch(() => false);
        if (!ready) break;
        if (await tv.evaluate(() => H.phase) === 'podium') break;
        const pid = await tv.evaluate(() => H.order[H.qi]);
        const authorName = await tv.evaluate(id => (H.players.find(p => p.id === id) || {}).name, pid);
        const authorPhone = phones[names.indexOf(authorName)];
        // the author must NOT be offered a vote
        await expect(authorPhone.getByRole('button', { name: /^YES$/ }),
            `${authorName} must not be able to vote on their own statement`).toHaveCount(0);
        // everyone else must be
        for (const p of phones) {
            if (p === authorPhone) continue;
            const yes = p.getByRole('button', { name: /^YES$/ });
            if (await yes.count()) await yes.click({ timeout: 3000 }).catch(() => {});
        }
        // reveal
        await expect.poll(() => tv.evaluate(() => H.phase), { timeout: 20_000 }).toBe('reveal');
        const r = await tv.evaluate(() => ({
            yes: H.lastReveal.yes, no: H.lastReveal.no, pts: H.lastReveal.pts,
            author: H.lastReveal.author, statement: H.lastReveal.statement
        }));
        statementsDone.push(r);
        // the maths must be exactly the closeness-to-centre rule
        const total = r.yes + r.no;
        const want = total ? Math.round(1000 * (1 - Math.abs(r.yes - r.no) / total)) : 0;
        expect(r.pts, `${r.statement} scored ${r.pts} for ${r.yes}-${r.no}`).toBe(want);
        if (statementsDone.length === 1) {
            await shot(tv, 'splitsville-05-tv-reveal');
            await shot(authorPhone, 'splitsville-06-phone-reveal');
        }
    }

    expect(statementsDone.length, 'every fill should have been judged').toBe(3);

    // ── then the podium ──
    await expect(tv.locator('.podium-big')).toBeVisible({ timeout: 40_000 });
    await shot(tv, 'splitsville-07-tv-podium');

    expect(errors, 'no console/page errors').toEqual([]);
    await Promise.all([tv, ...phones].map(p => p.close()));
});

test('the simulation self-plays a whole game to the podium', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

    await page.setViewportSize(TV);
    await page.goto('/splitsville.html?mode=tvsimulation&players=5');

    await expect(page.locator('.podium-big')).toBeVisible({ timeout: 150_000 });
    await expect(page.locator('.award').first()).toBeVisible({ timeout: 15_000 });
    await shot(page, 'splitsville-08-sim-podium');

    const rows = await page.locator('.podium-big .p').allInnerTexts();
    expect(rows.length).toBe(5);
    rows.forEach(r => expect(r).toMatch(/[A-Za-z]/));

    expect(errors, 'no console/page errors during a full simulated game').toEqual([]);
});

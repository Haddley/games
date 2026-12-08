// E2E for Glossary — invent a word, then invent its life.
//
//  1. TV-first, all three rounds over real PeerJS. Asserts the thing only this game does:
//     the CHAIN. Round 2 is played against round 1's winning definition, and round 3 against
//     round 2's winning synonym. Also asserts authors are hidden while voting, that you
//     cannot vote for your own entry, and that points are the vote-share maths.
//  2. The self-playing simulation reaches the podium with no console errors.
//
// Run:  npx playwright test tests/glossary.e2e.spec.js   (needs internet: PeerJS broker)

const { test, expect } = require('@playwright/test');
const fs = require('fs');

const PHONE = { width: 390, height: 844 };
const TV = { width: 1920, height: 1080 };
const SHOTS = 'screenshots';
const shot = (page, name) => page.screenshot({ path: `${SHOTS}/${name}.png` });

async function joinPhone(browser, code, name) {
    const p = await browser.newPage({ viewport: PHONE });
    await p.goto('/glossary.html?room=' + code);
    await p.locator('input[placeholder="Enter name"]').fill(name);
    await p.getByRole('button', { name: /Join with your phone/ }).click();
    return p;
}

test('TV-first: three rounds, each building on the last winner', async ({ browser }) => {
    fs.mkdirSync(SHOTS, { recursive: true });
    const errors = [];

    const tv = await browser.newPage({ viewport: TV });
    tv.on('pageerror', e => errors.push('tv: ' + e.message));
    await tv.goto('/glossary.html');
    await shot(tv, 'glossary-01-home');
    await tv.getByRole('button', { name: /Host the party on this TV/ }).click();
    await expect(tv.locator('.cxl-code')).toBeVisible({ timeout: 30_000 });
    const code = await tv.evaluate(() => roomCode);
    expect(code).toMatch(/^[A-Z]{4}$/);

    const names = ['Ann', 'Bo', 'Cal'];
    const phones = [];
    for (const n of names) phones.push(await joinPhone(browser, code, n));
    await expect(tv.locator('.cxl-chip')).toHaveCount(3, { timeout: 30_000 });

    await phones[0].getByRole('button', { name: /Open the dictionary/ }).click();
    await expect(phones[0].locator('#text-in')).toBeVisible({ timeout: 30_000 });

    const word = await tv.evaluate(() => H.word);
    expect(word, 'a headword is chosen').toBeTruthy();

    const winners = [];   // what each round's winner wrote, in order
    let scoreBefore = 0;
    const KINDS = ['definition', 'synonym', 'sentence'];
    const WRITES = {
        definition: ['a device for ruining a shirt', 'the noise a drawer makes', 'an apology by post'],
        synonym: ['faffing', 'a palaver', 'carrying on'],
        sentence: ['He grombled until the kettle apologised.', 'She grombled through the wedding.', 'They grombled into a hedge.']
    };

    for (let round = 0; round < 3; round++) {
        // ── it is this round's turn to write ──
        await expect.poll(() => tv.evaluate(() => H.phase), { timeout: 40_000 }).toBe('write');
        expect(await tv.evaluate(() => H.round)).toBe(round);
        await expect(phones[0].locator('#text-in')).toBeVisible({ timeout: 30_000 });

        // the round's prompt must carry the previous winner forward
        if (round > 0) {
            // `round` lives in Node, so it has to be passed into the page explicitly
            const ctx = await tv.evaluate(r => ({
                text: r === 1 ? H.canvas.definition : H.canvas.synonym
            }), round);
            expect(ctx.text, `round ${round + 1} must build on round ${round}`).toBe(winners[round - 1]);
            await expect(phones[0].locator('.canvas')).toContainText(winners[round - 1], { timeout: 10_000 });
        }
        if (round === 0) await shot(phones[0], 'glossary-02-phone-write');
        if (round === 1) await shot(tv, 'glossary-03-tv-write-synonym');

        const texts = WRITES[KINDS[round]];
        for (let i = 0; i < phones.length; i++) {
            await phones[i].locator('#text-in').fill(texts[i]);
            await phones[i].getByRole('button', { name: /Lock it in/ }).click();
            await phones[i].waitForTimeout(140);
        }

        // ── the vote ──
        await expect.poll(() => tv.evaluate(() => H.phase), { timeout: 40_000 }).toBe('vote');
        // authors must be hidden: the TV wall must not name anybody
        const wall = await tv.locator('.tv-wall').innerText().catch(() => '');
        for (const n of names) expect(wall, 'authors are hidden while voting').not.toContain(n);
        // and nobody may vote for their own entry
        const myKey = await phones[0].evaluate(() => D && D.myKey);
        expect(myKey).not.toBeNull();
        await expect(phones[0].locator('.entry.mine'), 'your own entry is marked and disabled').toHaveCount(1);
        if (round === 0) await shot(tv, 'glossary-04-tv-vote');

        // each phone votes for the first entry that is not their own
        for (const p of phones) {
            const key = await p.evaluate(() => (D.entries.find(e => e.key !== D.myKey) || {}).key);
            await p.evaluate(k => { castVote(k); }, key);
            await p.waitForTimeout(120);
        }

        // ── the reveal ──
        await expect.poll(() => tv.evaluate(() => H.phase), { timeout: 40_000 }).toBe('reveal');
        const r = await tv.evaluate(() => ({
            entries: H.lastReveal.entries.map(e => ({ text: e.text, votes: e.votes, author: e.author, winner: e.winner })),
            winnerText: H.lastReveal.winnerText, cast: H.lastReveal.cast,
            score: H.players.reduce((a, p) => a + p.score, 0)
        }));
        // points are exactly the vote-share maths — compared as this round's DELTA, because
        // scores accumulate across the three rounds
        const want = r.entries.reduce((a, e) => a + (r.cast ? Math.round(1000 * e.votes / r.cast) : 0), 0);
        expect(r.score - scoreBefore, `round ${round + 1} should pay out ${want}`).toBe(want);
        scoreBefore = r.score;
        expect(r.winnerText, 'a winner is carried forward').toBeTruthy();
        winners.push(r.winnerText);
        if (round === 0) await shot(tv, 'glossary-05-tv-reveal');
    }

    // all three kinds were played, in order
    const kinds = await tv.evaluate(() => H.lastReveal.kind);
    expect(kinds).toBe('sentence');

    // ── podium ──
    await expect(tv.locator('.podium-big')).toBeVisible({ timeout: 40_000 });
    await shot(tv, 'glossary-06-tv-podium');

    expect(errors, 'no console/page errors').toEqual([]);
    await Promise.all([tv, ...phones].map(p => p.close()));
});

test('the simulation self-plays all three rounds to the podium', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

    await page.setViewportSize(TV);
    await page.goto('/glossary.html?mode=tvsimulation&players=5');

    await expect(page.locator('.podium-big')).toBeVisible({ timeout: 180_000 });
    await expect(page.locator('.award').first()).toBeVisible({ timeout: 15_000 });
    await shot(page, 'glossary-07-sim-podium');

    const rows = await page.locator('.podium-big .p').allInnerTexts();
    expect(rows.length).toBe(5);

    expect(errors, 'no console/page errors during a full simulated game').toEqual([]);
});

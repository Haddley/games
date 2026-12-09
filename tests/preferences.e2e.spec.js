// The two shared comfort preferences — larger text and calm mode — must exist on EVERY page and
// must actually do something there. They are mounted once, in common.js's control strip, so this
// suite is the thing that notices if a game ever replaces the strip or loses the buttons.
//
// Why these two and not, say, the day/night toggle: they are the two the gap analysis against a
// commercial party game honestly exposes. Large text is accessibility; calm mode is
// photosensitivity. Both are one localStorage key each, shared like the name and the face.
const { test, expect } = require('@playwright/test');
const { GAMES } = require('./games');

const PHONE = { width: 390, height: 844 };

for (const spec of GAMES) {
    test(`${spec.g}: offers larger text and calm mode, and remembers them`, async ({ browser }) => {
        const ctx = await browser.newContext({ viewport: PHONE });
        const page = await ctx.newPage();
        await page.goto(`/${spec.g}.html`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(400);

        // 1. both controls are in the shared strip
        await expect(page.locator('#textsize-btn'), `${spec.g}: no large-text control`)
            .toHaveCount(1);
        await expect(page.locator('#calm-btn'), `${spec.g}: no calm-mode control`).toHaveCount(1);

        const before = await page.evaluate(() => ({
            fs: parseFloat(getComputedStyle(document.documentElement).fontSize),
            calm: document.documentElement.classList.contains('calm'),
            reduced: (typeof REDUCED === 'undefined' ? null : REDUCED),
        }));
        expect(before.calm, 'calm is off by default').toBe(false);

        // 2. larger text really scales the root, and is written to the shared key
        await page.locator('#textsize-btn').click();
        await page.waitForTimeout(200);
        const big = await page.evaluate(() => ({
            fs: parseFloat(getComputedStyle(document.documentElement).fontSize),
            lg: document.documentElement.classList.contains('text-lg'),
            stored: localStorage.getItem('games-textsize'),
            glyph: document.getElementById('textsize-btn').textContent,
        }));
        expect(big.lg, 'the root carries the class').toBe(true);
        expect(big.fs, `root type should grow (was ${before.fs}px)`).toBeGreaterThan(before.fs * 1.1);
        expect(big.stored, 'and the choice is shared, not per-game').toBe('lg');
        expect(big.glyph, 'the button shows the state').toBe('A⁺');

        // 3. calm mode applies the class AND flips the live motion flag the games check
        await page.locator('#calm-btn').click();
        await page.waitForTimeout(200);
        const calm = await page.evaluate(() => ({
            calm: document.documentElement.classList.contains('calm'),
            stored: localStorage.getItem('games-calm'),
            reduced: (typeof REDUCED === 'undefined' ? null : REDUCED),
            glyph: document.getElementById('calm-btn').textContent,
        }));
        expect(calm.calm, 'the root carries the class').toBe(true);
        expect(calm.stored).toBe('1');
        expect(calm.reduced, 'game code must see reduced motion too, not just the CSS').toBe(true);
        expect(calm.glyph).toBe('😌');

        // 4. both survive a reload — a preference that resets is a decoration
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(400);
        const kept = await page.evaluate(() => ({
            lg: document.documentElement.classList.contains('text-lg'),
            calm: document.documentElement.classList.contains('calm'),
            reduced: (typeof REDUCED === 'undefined' ? null : REDUCED),
        }));
        expect(kept, `${spec.g}: preferences must persist`).toEqual({ lg: true, calm: true, reduced: true });

        await ctx.close();
    });
}

test('calm mode actually stops a running game from moving', async ({ browser }) => {
    // The preferences above are worthless if the animation keeps going. This watches a real
    // game — Chorewars, whose tokens and clock animate — count what is running with calm on.
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await ctx.addInitScript(() => { try { localStorage.setItem('games-calm', '1'); } catch (e) {} });
    const page = await ctx.newPage();
    await page.goto('/chorewars.html?mode=tvsimulation&players=5');
    await page.waitForTimeout(3000);
    const running = await page.evaluate(() => {
        let live = 0;
        document.querySelectorAll('*').forEach(el => {
            el.getAnimations().forEach(a => {
                // a 1ms one-shot is how calm mode lets an element arrive without animating
                if (a.effect && a.effect.getTiming().duration > 10) live++;
            });
        });
        return { live, calm: document.documentElement.classList.contains('calm') };
    });
    expect(running.calm, 'calm is on for this device').toBe(true);
    expect(running.live, 'nothing is still animating for more than a frame').toBe(0);
    await ctx.close();
});

test('large text does not break a game layout into horizontal overflow', async ({ browser }) => {
    // Scaling type by 18% can push a tight phone layout over the edge. This is the cheap guard
    // for the three screens most at risk: home, lobby and an in-game screen.
    const ctx = await browser.newContext({ viewport: PHONE });
    await ctx.addInitScript(() => { try { localStorage.setItem('games-textsize', 'lg'); } catch (e) {} });
    const page = await ctx.newPage();
    for (const g of ['fauxgallery', 'chorewars', 'bigmouth']) {
        await page.goto(`/${g}.html`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(400);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(over, `${g}'s home screen overflows by ${over}px with large text`).toBeLessThanOrEqual(1);
    }
    await ctx.close();
});

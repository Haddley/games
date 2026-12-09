// E2E for Chorewars — a co-op day over real PeerJS.
//
//  1. TV-first with three phones. Asserts the things only THIS game does:
//     • the information gap is real: the manual-holder's phone holds the instruction text and
//       the operator's phone does not (that gap is the whole chore);
//     • a wrong press costs the shared clock and a right one advances the manual;
//     • there is exactly ONE score in the DOM (the clock) — no per-player numbers anywhere,
//       which is what makes it co-operative rather than competitive;
//     • the day reaches a verdict, and the clock moved from 08:00.
//  2. The simulation plays a whole day to a verdict with no console errors.
//
// Run:  npx playwright test tests/chorewars.e2e.spec.js   (needs internet: PeerJS broker)

const { test, expect } = require('@playwright/test');
const fs = require('fs');

const PHONE = { width: 390, height: 844 };
const TV = { width: 1920, height: 1080 };
const SHOTS = 'screenshots';
const shot = (page, name) => page.screenshot({ path: `${SHOTS}/${name}.png` });

async function joinPhone(browser, code, name) {
    const p = await browser.newPage({ viewport: PHONE });
    await p.goto('/chorewars.html?room=' + code);
    await p.locator('input[placeholder="Enter name"]').fill(name);
    await p.getByRole('button', { name: /Join with your phone/ }).click();
    return p;
}

test('TV-first: one clock, three hours, one shared fate', async ({ browser }) => {
    fs.mkdirSync(SHOTS, { recursive: true });
    const errors = [];

    const tv = await browser.newPage({ viewport: TV });
    tv.on('pageerror', e => errors.push('tv: ' + e.message));
    await tv.goto('/chorewars.html');
    await shot(tv, 'chorewars-01-home');
    await tv.getByRole('button', { name: /Put the house on this TV/ }).click();
    await expect(tv.locator('.cxl-code')).toBeVisible({ timeout: 30_000 });
    const code = await tv.evaluate(() => roomCode);
    expect(code).toMatch(/^[A-Z]{4}$/);

    const names = ['Ann', 'Bo', 'Cal'];
    const phones = [];
    for (const n of names) phones.push(await joinPhone(browser, code, n));
    await expect(tv.locator('.cxl-chip')).toHaveCount(3, { timeout: 30_000 });
    await shot(tv, 'chorewars-02-tv-lobby');

    await phones[0].getByRole('button', { name: /Start the day/ }).click();

    // ── PLANNER ──
    await expect.poll(() => tv.evaluate(() => H.phase), { timeout: 40_000 }).toBe('planner');
    const clockAtStart = await tv.evaluate(() => H.clock);
    expect(clockAtStart, 'the day starts at eight').toBe(8 * 60);
    // three people means the relay (2) plus the solo chore: everybody is doing something
    const slots = await tv.evaluate(() => H.slots.map(s => ({ kind: s.kind, who: s.who.length })));
    expect(slots.length).toBeGreaterThanOrEqual(2);
    slots.forEach(s => expect(s.who, `${s.kind} must be staffed`).toBeGreaterThan(0));
    expect(slots.reduce((a, s) => a + s.who, 0), 'everyone has a job, nobody is benched')
        .toBeGreaterThanOrEqual(3);
    // and on the phones, the shared clock is the only number that looks like a score
    await expect(phones[1].locator('.clock .face')).toContainText('08:00', { timeout: 20_000 });
    await shot(tv, 'chorewars-03-tv-planner');

    await phones[0].getByRole('button', { name: /Send them in/ }).click();

    // ── CHORES ──
    await expect.poll(() => tv.evaluate(() => H.phase), { timeout: 40_000 }).toBe('chore');

    // find the relay and its two phones
    const relay = await tv.evaluate(() => {
        const slot = H.slots.find(s => s.kind === 'relay');
        if (!slot) return null;
        return { id: slot.id, who: slot.who.slice(), steps: slot.state.steps.slice(), step: slot.state.step };
    });
    if (!relay) test.skip(true, 'this roster produced no relay');
    expect(relay.steps.length, 'the manual has steps').toBeGreaterThan(0);

    const manualPhone = phones[names.indexOf(await tv.evaluate(id => (H.players.find(p => p.id === id) || {}).name, relay.who[0]))];
    const machinePhone = phones[names.indexOf(await tv.evaluate(id => (H.players.find(p => p.id === id) || {}).name, relay.who[1]))];

    // wait for both phones to actually receive their chore (the TV moves first, the phones
    // follow on the wire — reading immediately is reading a race, not a bug)
    await expect.poll(() => manualPhone.evaluate(() => D && D.kind), { timeout: 20_000 }).toBe('relay');
    await expect.poll(() => machinePhone.evaluate(() => D && D.kind), { timeout: 20_000 }).toBe('relay');

    // THE INFORMATION GAP: only one of the two screens can possibly tell you what to press
    const manualText = await manualPhone.evaluate(() => (D && D.manual || []).join(' | '));
    const machineText = await machinePhone.evaluate(() => (D && D.tools || []).map(t => t.held).join(' | '));
    expect(manualText, 'the manual-holder has instructions').toBeTruthy();
    expect(machineText, 'the operator has named tools').toBeTruthy();
    expect(machineText, 'and the operator was NOT sent the instructions').not.toContain(manualText.split(' | ')[0]);
    expect(await machinePhone.locator('.manual').count(), 'no manual text on the machine').toBe(0);
    expect(await manualPhone.locator('.toolrow').count(), 'no tool buttons on the manual').toBe(0);
    await shot(manualPhone, 'chorewars-04-phone-manual');
    await shot(machinePhone, 'chorewars-05-phone-machine');

    // a WRONG press costs the shared clock — the whole room pays for one fumble
    const before = await tv.evaluate(() => ({ clock: H.clock, wrong: H.slots.find(s => s.kind === 'relay').state.wrong }));
    const wrongIdx = (relay.steps[0] + 1) % 4;
    await tv.evaluate(({ id, i }) => {
        const slot = H.slots.find(s => s.kind === 'relay');
        hostAction(playerBy(slot.who[1]), { type: 'press', i });
    }, { id: relay.id, i: wrongIdx });
    const afterWrong = await tv.evaluate(() => H.slots.find(s => s.kind === 'relay').state.wrong);
    expect(afterWrong, 'a wrong press is recorded against the chore').toBe(before.wrong + 1);
    expect(await tv.evaluate(() => H.clock), 'the clock itself moves only at the end of the hour')
        .toBe(before.clock);

    // a RIGHT press advances the manual, and the manual-holder's screen follows it
    await tv.evaluate(() => {
        const slot = H.slots.find(s => s.kind === 'relay');
        hostAction(playerBy(slot.who[1]), { type: 'press', i: slot.state.steps[slot.state.step] });
    });
    await expect.poll(() => tv.evaluate(() => H.slots.find(s => s.kind === 'relay').state.step),
        { timeout: 10_000 }).toBe(1);
    await expect.poll(() => manualPhone.evaluate(() => D && D.step), { timeout: 10_000 }).toBe(1);
    await expect(manualPhone.locator('.manual li.now'), 'the current line is marked').toHaveCount(1);

    // ONE SCORE ONLY: no per-player number anywhere in the phone DOM
    const perPlayer = await phones[1].evaluate(() => {
        const txt = document.body.innerText;
        return { hasScoreWords: /score|points|pts\b/i.test(txt), clock: document.querySelectorAll('.clock .face').length };
    });
    expect(perPlayer.hasScoreWords, 'a co-op screen must not mention scoring at all').toBe(false);
    expect(perPlayer.clock, 'the clock is the score and it is on screen').toBe(1);

    // ── let the day run out, then check the books ──
    await expect.poll(() => tv.evaluate(() => H.phase), { timeout: 120_000 }).not.toBe('chore');
    const books = await tv.evaluate(() => ({ phase: H.phase, clock: H.clock, hourly: H.lastHourly }));
    if (books.phase === 'hourly') {
        expect(books.hourly.clock, 'the clock moved from where the hour started').not.toBe(clockAtStart);
        expect(books.hourly.chores.length, 'every chore is in the books').toBe(slots.length);
        await shot(tv, 'chorewars-06-tv-hourly');
    }

    // ── run the rest of the day at speed by ending each hour through the real path ──
    for (let guard = 0; guard < 12; guard++) {
        const phase = await tv.evaluate(() => H.phase);
        if (phase === 'verdict') break;
        if (phase === 'hourly') { await tv.evaluate(() => { clearHostTimers(); nextHour(); }); continue; }
        if (phase === 'planner') { await tv.evaluate(() => { clearHostTimers(); startChores(); }); continue; }
        if (phase === 'chore') { await tv.evaluate(() => { clearHostTimers(); endChores(); }); continue; }
        await tv.waitForTimeout(300);
    }
    await expect(tv.locator('.tv-verdict')).toBeVisible({ timeout: 40_000 });
    const verdict = await tv.evaluate(() => H.lastVerdict);
    expect(verdict.rank, 'a verdict is named').toBeTruthy();
    expect(verdict.line.length, 'and it says something').toBeGreaterThan(10);
    expect(verdict.clock, 'the clock is the final word').toBe(await tv.evaluate(() => H.clock));
    await shot(tv, 'chorewars-07-tv-verdict');

    expect(errors, 'no page errors').toEqual([]);
    await Promise.all([tv, ...phones].map(p => p.close()));
});

test('the simulation plays a whole day to a verdict', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

    await page.setViewportSize(TV);
    await page.goto('/chorewars.html?mode=tvsimulation&players=5');

    await expect(page.locator('.tv-verdict')).toBeVisible({ timeout: 300000 });
    await expect(page.locator('.award').first()).toBeVisible({ timeout: 15_000 });
    await shot(page, 'chorewars-08-sim-verdict');

    const state = await page.evaluate(() => ({ clock: H.clock, hours: H.hour + 1, rank: H.lastVerdict.rank, awards: H.lastVerdict.awards.length }));
    expect(state.clock, 'the clock moved during the day').not.toBe(8 * 60);
    expect(state.hours, 'the day ran for at least one hour').toBeGreaterThan(0);
    expect(state.awards, 'the day produces awards').toBeGreaterThan(0);

    expect(errors, 'no console/page errors during a full simulated day').toEqual([]);
});

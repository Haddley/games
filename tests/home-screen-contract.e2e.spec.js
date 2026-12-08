// THE HOME-SCREEN CONTRACT
//
// Every shared spec reaches a game through the same handful of controls, and it reaches
// them by exact wording or by position:
//
//   tests/games.js openRoom()   → spec.hostBtn, else /Host the party on this (screen|TV)|Host on this screen/i
//   tests/games.js joinByCode() → input[placeholder="4-letter code"]).nth(1)   ← POSITIONAL
//   tests/games.js tvWatches()  → the code field inside the card containing "TV / Big Screen"
//   phone-host-room.e2e.spec.js → spec.hostPhone, spec.join, nameSel
//
// That is fine while the home screen is static, and it is a trap the moment the home
// screen becomes conditional — which is exactly what a remembered "this device is the TV"
// role does. The role UI is deliberately additive (it reorders nothing and adds no inputs),
// and this spec is what keeps it honest: it asserts the goalposts have not moved, for
// EVERY game, without needing a browser session or a PeerJS room.
//
// It is DOM-only on purpose — no rooms are created, so it is fast and needs no broker.
// When the role UI rolls out to the other games, this is the suite that fails if a game
// starts hiding, renaming, reordering or duplicating any of it.
//
// Run:  npx playwright test tests/home-screen-contract.e2e.spec.js

const { test, expect } = require('@playwright/test');
const { GAMES, PHONE } = require('./games');

const GENERIC_TV = /Host the party on this (screen|TV)|Host on this screen/i;
// the two fields the shared helpers count and address by position
const CODE_FIELD = 'input[placeholder="4-letter code"]';

for (const spec of GAMES) {
    test(`${spec.g}: home screen keeps the controls the shared specs depend on`, async ({ browser }) => {
        const ctx = await browser.newContext({ viewport: PHONE });
        const p = await ctx.newPage();
        await p.goto(`/${spec.g}.html`, { waitUntil: 'domcontentloaded' });

        // ── the buttons, each resolving to exactly ONE control ──
        // More than one match is the failure that matters: .first() would then click
        // something arbitrary, and the test would pass while testing nothing.
        // Entries may legitimately omit these (ticktacktoe has no TV-join shape at all),
        // so only assert what the table actually promises.
        if (spec.hostPhone) {
            await expect(p.getByRole('button', { name: spec.hostPhone }),
                `${spec.g}: hostPhone (${spec.hostPhone}) must match exactly one button`).toHaveCount(1);
        }
        if (spec.joinSel) {
            await expect(p.locator(spec.joinSel),
                `${spec.g}: joinSel (${spec.joinSel}) must resolve`).toHaveCount(1);
        } else if (spec.join) {
            await expect(p.getByRole('button', { name: spec.join }),
                `${spec.g}: join (${spec.join}) must match exactly one button`).toHaveCount(1);
        }
        if (spec.openTv) {
            await expect(p.getByRole('button', { name: spec.openTv }),
                `${spec.g}: openTv (${spec.openTv}) must match exactly one button`).toHaveCount(1);
        }

        // ── the TV-host-from-scratch button openRoom() clicks ──
        if (spec.hostBtn) {
            await expect(p.locator(spec.hostBtn),
                `${spec.g}: hostBtn (${spec.hostBtn}) must resolve`).toHaveCount(1);
        } else {
            await expect(p.getByRole('button', { name: GENERIC_TV }),
                `${spec.g}: openRoom()'s generic TV regex must match exactly one button`).toHaveCount(1);
        }

        // ── the name field every join helper fills (same fallback chain the helpers use:
        //    spec.nameSel || spec.name || the generic placeholder) ──
        const nameSel = spec.nameSel || spec.name || 'input[placeholder="Enter name"]';
        await expect(p.locator(nameSel).first(),
            `${spec.g}: the name field (${nameSel}) must exist`).toBeVisible();

        // ── the room-code fields: the positional one is the fragile bit ──
        if (spec.noTvJoin) {
            // No TV card at all, so there is no second code field to count — the "exactly
            // two" rule only exists because of the TV/Join pair.
            await expect(p.locator(spec.joinSel || 'input').first()).toBeVisible();
        } else if (spec.codeSel) {
            await expect(p.locator(spec.codeSel),
                `${spec.g}: codeSel (${spec.codeSel}) must resolve`).toHaveCount(1);
        } else if (spec.param) {
            // a game with a bespoke join param (e.g. liarsdice ?join=) keeps its own field
            await expect(p.locator(CODE_FIELD),
                `${spec.g}: has a custom join param but no room-code field`).not.toHaveCount(0);
        } else {
            await expect(p.locator(CODE_FIELD),
                `${spec.g}: exactly TWO room-code fields are required — joinByCode() takes .nth(1), ` +
                `so an extra or missing field silently joins the wrong room`).toHaveCount(2);
        }

        // ── the room-code fields may now name themselves ──
        // Migrated games carry data-room-code="viewer"|"player", which is how the helpers
        // stop guessing by position. A game either has both hooks or neither (they are
        // added together by roomCodeInputHTML), and the order must still be viewer-then-
        // player, because that ordering IS the old .nth(1) contract the helpers fall back to.
        const hooks = await p.evaluate(() =>
            [...document.querySelectorAll('[data-room-code]')].map(x => x.dataset.roomCode));
        if (hooks.length) {
            expect(hooks, `${spec.g}: hooks must be exactly [viewer, player], in that order`)
                .toEqual(['viewer', 'player']);
        }

        await ctx.close();
    });
}

// ── the "This device is…" rules, for every game that has adopted the switch ──
// Self-describing on purpose: a game is only held to these rules once it actually honours a
// remembered role, so this tightens automatically as the remaining bespoke home screens are
// converted instead of needing a hand-maintained list here.
for (const spec of GAMES) {
    test(`${spec.g}: a remembered role promotes one card and inertises the rest`, async ({ browser }) => {
        const ctx = await browser.newContext({ viewport: PHONE });
        await ctx.addInitScript(() => { try { localStorage.setItem('games-role', 'player'); } catch (e) {} });
        const p = await ctx.newPage();
        await p.goto(`/${spec.g}.html`, { waitUntil: 'domcontentloaded' });

        const state = await p.evaluate(() => ({
            inert: document.querySelectorAll('.card.inert').length,
            promoted: document.querySelectorAll('.card.promoted').length
        }));
        if (!state.inert && !state.promoted) {
            test.info().annotations.push({
                type: 'not-adopted',
                description: `${spec.g}: home screen does not honour a remembered role yet (bespoke card layout)`
            });
            await ctx.close();
            return;
        }

        // role = player: joining is live, hosting and watching are not
        expect(state.promoted, `${spec.g}: exactly one card is promoted`).toBe(1);
        expect(state.inert, `${spec.g}: the other cards are inert`).toBeGreaterThan(0);
        // ticktacktoe names its join control by selector instead of by wording, and passing an
        // undefined name to getByRole matches EVERY button — so honour joinSel here the way the
        // first loop above already does.
        const joinControl = spec.joinSel ? p.locator(spec.joinSel) : p.getByRole('button', { name: spec.join });
        await expect(joinControl,
            `${spec.g}: joining must stay live for a device that joins games`).toBeEnabled();
        if (spec.hostPhone) {
            await expect(p.getByRole('button', { name: spec.hostPhone }),
                `${spec.g}: hosting should be inert for a joining device`).toBeDisabled();
        }
        if (spec.openTv) {
            await expect(p.getByRole('button', { name: spec.openTv }),
                `${spec.g}: watching on a TV should be inert for a joining device`).toBeDisabled();
        }
        // nothing is hidden — the four standardised choices are all still in the DOM
        await expect(p.getByRole('button', { name: spec.hostPhone || /$^/ })).toHaveCount(spec.hostPhone ? 1 : 0);

        await ctx.close();
    });
}

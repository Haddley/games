// WCAG contrast audit for every game's home screen, in both palettes.
//
// This exists because a person said "the fibbers colour scheme makes it impossible to read
// button text", and they were right: common.js's shared "This device:" switch styled itself
// `color: var(--ink, #eee)`, and thirteen games define `--ink` as PAPER ink (dark), so the
// switch drew dark text on a dark panel — contrast 1.06. No unit test could have caught that,
// because it depends on every game's palette at once.
//
// So: measure the real thing. For every visible control, walk the ancestor chain compositing
// backgrounds in paint order (translucent panels, gradient stops included), then compute the
// WCAG ratio of the text colour against the worst-case backdrop it might sit on.
//
//   npx playwright test tests/contrast.e2e.spec.js
//
// Judgement calls, written down so the pass/fail is honest:
//   • emoji-only labels (🦊, ⛶) are excluded: an emoji is a multicolour glyph, not text, and
//     text-contrast maths does not describe it. Their tap target is a separate question.
//   • disabled controls and anything inside common.js's `.inert` cards are excluded — WCAG
//     1.4.3 exempts inactive components. A greyed-out card is meant to look greyed out.
//   • the worst case wins: if a gradient has four stops, all four are tried.
const { test, expect } = require('@playwright/test');

const GAMES = [
    'letterstorm', 'familytrivia', 'fibbers', 'doodleparty', 'oddsheep', 'herdmind',
    'categoryclash', 'bestguess', 'brokenpencil', 'moonlightvillage', 'goinggone', 'bingo',
    'liarsdice', 'cornerthemarket', 'rockpaperscissors', 'lastlaugh', 'buzzin', 'plumptrek',
    'kingscorner', 'blackjack', 'gofish', 'idoubtit', 'lastcard', 'ticktacktoe',
    'bigmouth', 'splitsville', 'glossary', 'fauxgallery',
    'chorewars',
    'slipstream',
    'index',        // the launcher: it shows the same role switch and the face picker
];

const PHONE = { width: 390, height: 844 };

// ── deliberate exceptions, each MEASURED and PINNED ─────────────────────────────────────────
// AA is the target, not a law of physics. A game may keep a look that its owner has looked at
// and prefers — but it has to say so here, with the number, and the number is re-measured every
// run: `min` is a FLOOR, so a palette that drifts darker fails even though it is allowlisted.
//
// What is NOT allowed near this list: the bug that started it. common.js's role switch measured
// 1.06:1 — not "low contrast", invisible — and nothing may be added here below about 3:1.
const ACCEPTED = {
    letterstorm: [{
        cls: /\bbtn-p\b/, min: 3.5,
        why: 'white on the house pink (--pink #ff2d78) — 3.56:1. It is the CTA the whole palette ' +
            'is built on. Deepening the gradient to clear 4.5 made the button a different pink from ' +
            'the eighteen other --pink accents in that file, which is the worse defect; the owner ' +
            'looked at it and the original reads fine.',
    }],
};

// Runs in the page. Returns every visible control whose text fails WCAG AA.
function probe() {
    const parse = s => {
        const m = String(s).match(/rgba?\(([^)]+)\)/);
        if (!m) return null;
        const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
        return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
    };
    const over = (f, b) => ({
        r: f.r * f.a + b.r * (1 - f.a),
        g: f.g * f.a + b.g * (1 - f.a),
        b: f.b * f.a + b.b * (1 - f.a), a: 1,
    });
    const lum = c => {
        const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
        return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    };
    const ratio = (a, b) => {
        const l1 = lum(a), l2 = lum(b), hi = Math.max(l1, l2), lo = Math.min(l1, l2);
        return (hi + 0.05) / (lo + 0.05);
    };
    const stopsOf = bi => (bi && /gradient/.test(bi)) ? (bi.match(/rgba?\([^)]+\)/g) || []).map(parse) : null;

    // paint order: html first, then each ancestor, then the element. A gradient multiplies the
    // candidates (every stop is a real possibility); a node with no background leaves them be.
    const backdrops = el => {
        const chain = [];
        for (let n = el; n; n = n.parentElement) chain.unshift(n);
        let acc = [{ r: 255, g: 255, b: 255, a: 1 }];
        for (const n of chain) {
            const cs = getComputedStyle(n);
            const stops = stopsOf(cs.backgroundImage);
            const bc = parse(cs.backgroundColor);
            if (stops && stops.length) acc = stops.flatMap(s => acc.map(a => over(s, a)));
            else if (bc && bc.a > 0) acc = acc.map(a => over(bc, a));
        }
        return acc;
    };

    // letters or digits — an emoji-only label is a graphic, not text
    const isText = s => /[\p{L}\p{N}]/u.test(s);

    const out = [];
    document.querySelectorAll('button, .btn, [onclick]').forEach(el => {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        if (el.disabled) return;
        if (el.closest('.inert')) return;
        const txt = (el.innerText || '').trim().replace(/\s+/g, ' ');
        if (!txt || !isText(txt)) return;
        const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.opacity === '0') return;
        const fgRaw = parse(cs.color) || { r: 0, g: 0, b: 0, a: 1 };
        let worst = 99, worstBg = null;
        for (const bg of backdrops(el)) {
            const cr = ratio(over(fgRaw, bg), bg);
            if (cr < worst) { worst = cr; worstBg = bg; }
        }
        const size = parseFloat(cs.fontSize), bold = Number(cs.fontWeight) >= 700;
        // WCAG AA: 3:1 for large text (>=24px, or >=18.66px bold), 4.5:1 otherwise
        const need = (size >= 24 || (bold && size >= 18.66)) ? 3 : 4.5;
        if (worst >= need) return;
        out.push({
            label: txt.slice(0, 40), cls: el.className.toString().slice(0, 40),
            contrast: +worst.toFixed(2), need, font: Math.round(size) + 'px/' + cs.fontWeight,
            fg: cs.color, bg: `rgb(${Math.round(worstBg.r)},${Math.round(worstBg.g)},${Math.round(worstBg.b)})`,
        });
    });
    return out;
}

for (const g of GAMES) {
    test(`${g}: every control's text is readable in both palettes`, async ({ browser }) => {
        const bad = [];
        for (const theme of ['dark', 'day']) {
            const ctx = await browser.newContext({ viewport: PHONE });
            const p = await ctx.newPage();
            await p.goto(`/${g}.html`, { waitUntil: 'domcontentloaded' });
            await p.waitForTimeout(450);
            if (theme === 'day') {
                // every game opts into the light palette by the same body class
                await p.evaluate(() => document.body.classList.add('day'));
                await p.waitForTimeout(350);
            }
            const rows = await p.evaluate(probe);
            for (const r of rows) bad.push({ ...r, theme });
            await ctx.close();
        }

        // split the failures into pinned-and-still-above-its-floor, versus genuinely unreadable
        const allowed = (ACCEPTED[g] || []);
        const real = [];
        for (const b of bad) {
            const rule = allowed.find(a => a.cls.test(b.cls));
            if (!rule) { real.push(b); continue; }
            expect(b.contrast, `${g}: "${b.label}" is pinned at ${rule.min}:1 but now measures ` +
                `${b.contrast}:1 — the accepted look has drifted, so re-measure and re-decide`)
                .toBeGreaterThanOrEqual(rule.min);
        }
        expect(real, '\n  ' + real.map(b =>
            `${b.theme}: "${b.label}" (.${b.cls}) ${b.contrast}:1, needs ${b.need}:1 — ${b.fg} on ${b.bg} ${b.font}`
        ).join('\n  ')).toEqual([]);

        // an allowance that no longer applies is stale advice, so it fails too
        for (const rule of allowed) {
            expect(bad.some(b => rule.cls.test(b.cls)),
                `${g}: the allowance for ${rule.cls} no longer matches anything — the defect is ` +
                'fixed, so remove the exception rather than leaving a stale one behind').toBe(true);
        }
    });
}

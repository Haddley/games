const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const [url, label, vp] of [
    ['http://127.0.0.1:8231/chorewars.html?mode=tvsimulation&players=5', 'TV', { width: 1920, height: 1080 }],
    ['http://127.0.0.1:8231/chorewars.html?mode=playersimulation&players=4', 'PHONE', { width: 390, height: 844 }],
  ]) {
    const p = await b.newPage({ viewport: vp });
    const errs = [];
    p.on('pageerror', e => errs.push('pageerror: ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/favicon|ERR_INTERNET|PeerJS|net::ERR/i.test(m.text())) errs.push('console: ' + m.text()); });
    await p.goto(url);
    const seen = []; let done = false; const t0 = Date.now();
    while (Date.now() - t0 < 240000) {
      const st = await p.evaluate(() => ({ ph: (typeof H !== 'undefined' ? H.phase : '?'), clock: (typeof H !== 'undefined' ? H.clock : 0), slots: (typeof H !== 'undefined' ? H.slots.length : 0) }));
      const key = st.ph + ':' + st.slots;
      if (seen[seen.length - 1] !== key) seen.push(key);
      if (st.ph === 'verdict') { done = true; console.log(label, 'VERDICT clock', st.clock, '=', await p.evaluate(() => fmtClock(H.clock))); break; }
      await p.waitForTimeout(400);
    }
    console.log(label, done ? 'reached verdict' : 'TIMEOUT', 'phases:', seen.join(' → ').slice(0, 200));
    if (errs.length) console.log(label, 'ERRORS:', errs.slice(0, 5));
    await p.close();
  }
  await b.close();
})();

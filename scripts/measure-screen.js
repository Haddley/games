// Render a game, screenshot it, and measure it the same way as the references.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
(async () => {
  const b = await chromium.launch();
  const out = [];
  for (const g of process.argv.slice(2)) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    await p.goto('http://127.0.0.1:8231/' + g + '.html', { waitUntil: 'load' });
    await p.waitForTimeout(700);
    const f = '/tmp/shot-' + g + '.png';
    await p.screenshot({ path: f });
    await p.close();
    const buf = execFileSync('ffmpeg', ['-v','error','-i',f,'-vf','scale=160:-1','-pix_fmt','rgb24','-f','rawvideo','-'], {maxBuffer:1<<26});
    const counts = new Map(); let sr=0,sg=0,sb=0,n=0;
    for (let i=0;i<buf.length;i+=3){
      const r=buf[i],g2=buf[i+1],b2=buf[i+2];
      const k=((r>>3)<<10)|((g2>>3)<<5)|(b2>>3);
      const c=counts.get(k)||{r:0,g:0,b:0,n:0}; c.r+=r;c.g+=g2;c.b+=b2;c.n++; counts.set(k,c);
      sr+=r;sg+=g2;sb+=b2;n++;
    }
    const lum=(r,g2,b2)=>0.2126*r+0.7152*g2+0.0722*b2;
    const top=[...counts.values()].sort((x,y)=>y.n-x.n).slice(0,3).map(c=>{
      const r=c.r/c.n,g2=c.g/c.n,b2=c.b/c.n;
      const hex='#'+[r,g2,b2].map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
      // saturation as (max-min)/max
      const sat=(Math.max(r,g2,b2)-Math.min(r,g2,b2))/Math.max(1,Math.max(r,g2,b2));
      return { hex, share:+(100*c.n/n).toFixed(1), sat:+sat.toFixed(2) };
    });
    out.push({ game:g, meanLum: Math.round(lum(sr/n,sg/n,sb/n)), top });
  }
  await b.close();
  for (const r of out) console.log(`${r.game.padEnd(12)} meanLum ${String(r.meanLum).padStart(3)}/255  ` +
    r.top.map(t=>`${t.hex} ${String(t.share).padStart(4)}% (sat ${t.sat})`).join('  '));
})();

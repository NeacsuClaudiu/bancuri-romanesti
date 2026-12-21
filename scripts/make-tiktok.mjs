// Clipuri TikTok verticale (1080x1920, 30 fps) din bancuri.
//   node scripts/make-tiktok.mjs store/tiktok/set1.json
// Fiecare banc: replicile apar pe rând, poanta „sare" în galben, apoi ecran final
// cu logo-ul și „caută pe Google Play". Cadrele sunt randate determinist în Chrome
// (puppeteer, timp setat manual pe fiecare cadru) și trimise direct în ffmpeg.
// Conținutul stă în zona sigură TikTok (fără margini de jos/dreapta, unde sunt butoanele).
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FFMPEG = 'D:/Claude workshop/tools/ffmpeg/node_modules/ffmpeg-static/ffmpeg.exe';
const FPS = 30;
const END_CARD = 2.2;
// v2: titlu-cârlig mare din primul cadru, prima replică deja pe ecran, ritm mai alert
const VERSION = 'v2';

const src = process.argv[2] || 'store/tiktok/set1.json';
const only = process.argv[3]; // opțional: un singur id, pentru test
const jokes = JSON.parse(fs.readFileSync(src, 'utf8')).filter((j) => !only || j.id === only);
const outDir = path.join(path.dirname(src), path.basename(src, '.json') + '-' + VERSION);
fs.mkdirSync(outDir, { recursive: true });
const logo = 'data:image/png;base64,' + fs.readFileSync('public/logo.png').toString('base64');

function timeline(j) {
  // prima replică e vizibilă din cadrul 0 (at < 0), restul vin mai repede
  let t = 0;
  const lines = j.setup.map((text, i) => {
    const at = i === 0 ? -1 : t;
    t += 0.35 + text.length / 21;
    return { text, at };
  });
  const punchAt = t + 0.25;
  const endAt = punchAt + 1.3 + j.punch.length / 17;
  return { lines, punchAt, endAt, total: endAt + END_CARD };
}

const html = (j, tl) => { const len = j.setup.join('').length + j.punch.length; const fs = len > 260 ? 50 : len > 180 ? 56 : 60; return `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700;800&display=block" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0}
html,body{width:1080px;height:1920px;overflow:hidden;font-family:'Plus Jakarta Sans',system-ui,sans-serif}
#bg{position:absolute;inset:0;background:linear-gradient(160deg,#2d1475 0%,#200E57 55%,#150a33 100%)}
#glow{position:absolute;width:900px;height:900px;border-radius:50%;background:radial-gradient(circle,rgba(252,186,10,.22),rgba(252,186,10,0) 65%)}
#brand{position:absolute;top:110px;left:80px;display:flex;align-items:center;gap:18px}
#brand img{width:72px;height:72px}
#brand b{color:#fff;font-size:32px;font-weight:800}
#cat{color:rgba(255,255,255,.75);font-weight:700;font-size:30px;margin-left:12px}
#title{position:absolute;top:230px;left:80px;width:900px;color:#FCBA0A;font-size:84px;font-weight:800;line-height:1.12;text-shadow:0 6px 30px rgba(0,0,0,.35);transform-origin:left center}
#stage{position:absolute;left:80px;width:900px;top:420px;display:flex;flex-direction:column;justify-content:flex-start;gap:26px}
.line{color:#f8f5ff;font-size:${fs}px;font-weight:600;line-height:1.3}
#punch{position:relative;margin-top:14px;background:#FCBA0A;color:#200E57;font-size:${fs + 6}px;font-weight:800;line-height:1.22;padding:28px 34px;border-radius:34px;box-shadow:0 20px 60px rgba(252,186,10,.35)}
#emoji{position:absolute;right:-20px;bottom:-95px;font-size:130px}
#bar{position:absolute;left:0;top:0;height:12px;background:#FCBA0A}
#end{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;padding-bottom:280px;background:linear-gradient(160deg,#2d1475 0%,#200E57 55%,#150a33 100%)}
#end img{width:430px;height:430px}
#end h1{color:#fff;font-size:72px;font-weight:800}
#end p{color:rgba(255,255,255,.85);font-size:44px;font-weight:600}
#end .cta{margin-top:24px;background:#FCBA0A;color:#200E57;font-size:46px;font-weight:800;padding:22px 44px;border-radius:999px}
</style></head><body>
<div id="bg"></div><div id="glow"></div>
<div id="bar"></div>
<div id="brand"><img src="${logo}"><b>Bancuri Românești</b><span id="cat">${j.cat}</span></div>
<div id="title">${j.hook}</div>
<div id="stage">
${tl.lines.map((l, i) => `<div class="line" id="l${i}">${l.text}</div>`).join('\n')}
<div id="punch">${j.punch}<div id="emoji">🤣</div></div>
</div>
<div id="end"><img src="${logo}"><h1>Bancuri Românești</h1><p>Peste 6.000 de bancuri, gratis</p><div class="cta">Caută pe Google Play</div></div>
<script>
(()=>{
const TL=${JSON.stringify(tl)};
{const ti=document.getElementById('title'),st=document.getElementById('stage');st.style.top=(ti.offsetTop+ti.offsetHeight+50)+'px';}
const ease=(k)=>1-Math.pow(1-Math.min(1,Math.max(0,k)),3);
const back=(k)=>{k=Math.min(1,Math.max(0,k));const c=1.7;return 1+(c+1)*Math.pow(k-1,3)+c*Math.pow(k-1,2)};
window.setTime=(t)=>{
  const g=document.getElementById('glow');
  document.getElementById('bar').style.width=(Math.min(1,t/TL.endAt)*1080)+'px';
  const ti=document.getElementById('title'); ti.style.transform='scale('+(1+.025*Math.sin(t*5))+')';
  g.style.left=(560+Math.sin(t*.6)*160)+'px'; g.style.top=(-250+Math.cos(t*.45)*120)+'px';
  TL.lines.forEach((l,i)=>{const k=ease((t-l.at)/.45),e=document.getElementById('l'+i);
    e.style.opacity=k; e.style.transform='translateY('+(1-k)*40+'px)';});
  const p=document.getElementById('punch'),kp=(t-TL.punchAt)/.5;
  p.style.opacity=ease(kp*1.6); p.style.transform='scale('+(.6+.4*back(kp))+')';
  const em=document.getElementById('emoji'),ke=(t-TL.punchAt-.35)/.5;
  em.style.opacity=ease(ke); em.style.transform='rotate('+(Math.sin(t*9)*10*ease(ke))+'deg) scale('+back(ke)+')';
  const end=document.getElementById('end'),kn=ease((t-TL.endAt)/.4);
  end.style.opacity=kn; end.style.transform='scale('+(1.08-.08*kn)+')';
  const im=end.querySelector('img'); im.style.transform='scale('+(1+.03*Math.sin(t*4))+')';
};
})();
</script></body></html>`; };

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  defaultViewport: { width: 1080, height: 1920, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
const meta = [];

for (const [i, j] of jokes.entries()) {
  const tl = timeline(j);
  for (let a = 0; ; a++) {
    try {
      await page.setContent(html(j, tl), { waitUntil: 'load', timeout: 60000 });
      const ok = await page.evaluate(async () => {
        await document.fonts.ready;
        return document.fonts.check("800 58px 'Plus Jakarta Sans'") && document.fonts.check("600 52px 'Plus Jakarta Sans'");
      });
      if (!ok) throw new Error('fontul nu s-a încărcat');
      break;
    } catch (e) {
      if (a >= 3) throw e;
      console.log('reîncerc', j.id, e.message);
    }
  }
  const n = Math.ceil(tl.total * FPS);
  const name = `${String(jokes.length > 1 ? i + 1 : 0).padStart(2, '0')}-${j.id}.mp4`;
  const out = path.join(outDir, name);
  if (fs.existsSync(out) && fs.existsSync(out.replace('.mp4', '-final.jpg'))) { // cadrele de verificare se pot șterge după control
    meta.push({ file: name, seconds: +tl.total.toFixed(1) });
    console.log(`${name}  (există deja)`);
    continue;
  }
  await page.waitForSelector('#end');
  const ff = spawn(FFMPEG, [
    '-y', '-loglevel', 'error',
    '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', String(FPS),
    '-c:a', 'aac', '-b:a', '96k', '-shortest', '-movflags', '+faststart', out,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let f = 0; f < n; f++) {
    await page.evaluate((t) => window.setTime(t), f / FPS);
    const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await new Promise((r, x) => ff.on('close', (c) => (c ? x(new Error('ffmpeg ' + c)) : r())));
  // captură cu poanta vizibilă, pentru verificare
  await page.evaluate((t) => window.setTime(t), 0);
  await page.screenshot({ path: out.replace('.mp4', '-start.jpg'), type: 'jpeg', quality: 80 });
  await page.evaluate((t) => window.setTime(t), tl.endAt - 0.3);
  await page.screenshot({ path: out.replace('.mp4', '-poanta.jpg'), type: 'jpeg', quality: 80 });
  await page.evaluate((t) => window.setTime(t), tl.total - 0.5);
  await page.screenshot({ path: out.replace('.mp4', '-final.jpg'), type: 'jpeg', quality: 80 });
  meta.push({ file: name, seconds: +tl.total.toFixed(1) });
  console.log(`${name}  ${tl.total.toFixed(1)}s`);
}
await browser.close();
fs.writeFileSync(path.join(outDir, 'durate.json'), JSON.stringify(meta, null, 2));

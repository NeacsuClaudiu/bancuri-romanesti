// Imaginea evenimentului de Crăciun din Play (1920x1080, FĂRĂ TEXT, cerință Google):
// fața care râde din logo + căciulă de Moș Crăciun, zăpadă, globuri și brăduți.
// node scripts/make-xmas-event.mjs -> store/promo/event-craciun-1920x1080.png
import sharp from 'sharp';

const W = 1920, H = 1080;
// fața din logo-ul la rezoluție mare (fără bula „HA HA!" și fără nume)
const SRC = 'src-data/logo-source.png', k = 1254 / 512;
const cx = Math.round(207 * k), cy = Math.round(200 * k), r = Math.round(112 * k);
const circ = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1254" height="1254"><circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff"/></svg>`);
const masked = await sharp(SRC).ensureAlpha().composite([{ input: circ, blend: 'dest-in' }]).png().toBuffer();
const FACE = 560;
const face = await sharp(masked).extract({ left: cx - r, top: cy - r, width: 2 * r, height: 2 * r }).resize(FACE, FACE).png().toBuffer();

// zăpadă deterministă
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
let snow = '';
for (let i = 0; i < 140; i++) {
  const x = rnd() * W, y = rnd() * H, s = 2 + rnd() * 6;
  snow += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${s.toFixed(1)}" fill="#fff" opacity="${(0.25 + rnd() * 0.6).toFixed(2)}"/>`;
}
const flake = (x, y, s, o) => `<g transform="translate(${x} ${y}) scale(${s})" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="${o}">
  ${[0, 60, 120].map((a) => `<g transform="rotate(${a})"><line x1="-20" y1="0" x2="20" y2="0"/><line x1="12" y1="0" x2="18" y2="-6"/><line x1="12" y1="0" x2="18" y2="6"/><line x1="-12" y1="0" x2="-18" y2="-6"/><line x1="-12" y1="0" x2="-18" y2="6"/></g>`).join('')}</g>`;
const bauble = (x, y, rr, c) => `<line x1="${x}" y1="0" x2="${x}" y2="${y - rr}" stroke="#FCBA0A" stroke-width="3" opacity="0.8"/>
  <rect x="${x - rr * 0.3}" y="${y - rr - 12}" width="${rr * 0.6}" height="14" rx="3" fill="#FCBA0A"/>
  <circle cx="${x}" cy="${y}" r="${rr}" fill="${c}"/><circle cx="${x - rr * 0.35}" cy="${y - rr * 0.35}" r="${rr * 0.25}" fill="#fff" opacity="0.55"/>`;
const tree = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">
  <rect x="-14" y="150" width="28" height="40" fill="#7c4a1e"/>
  <polygon points="0,-10 -110,160 110,160" fill="#0f9d58"/><polygon points="0,-60 -85,80 85,80" fill="#12b866"/><polygon points="0,-110 -60,10 60,10" fill="#16cc74"/>
  <polygon points="0,-150 10,-122 40,-122 16,-104 25,-76 0,-93 -25,-76 -16,-104 -40,-122 -10,-122" fill="#FCBA0A"/>
  <circle cx="-40" cy="120" r="10" fill="#e11d48"/><circle cx="35" cy="60" r="9" fill="#FCBA0A"/><circle cx="-20" cy="20" r="8" fill="#38bdf8"/><circle cx="50" cy="130" r="9" fill="#fff"/></g>`;

const bg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a168f"/><stop offset="0.55" stop-color="#200E57"/><stop offset="1" stop-color="#120733"/></linearGradient>
    <radialGradient id="glow" cx="50%" cy="52%" r="38%"><stop offset="0" stop-color="#FCBA0A" stop-opacity="0.45"/><stop offset="1" stop-color="#FCBA0A" stop-opacity="0"/></radialGradient>
    <radialGradient id="red" cx="15%" cy="85%" r="45%"><stop offset="0" stop-color="#e11d48" stop-opacity="0.35"/><stop offset="1" stop-color="#e11d48" stop-opacity="0"/></radialGradient>
    <radialGradient id="grn" cx="85%" cy="85%" r="45%"><stop offset="0" stop-color="#10b981" stop-opacity="0.3"/><stop offset="1" stop-color="#10b981" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#g)"/><rect width="${W}" height="${H}" fill="url(#red)"/><rect width="${W}" height="${H}" fill="url(#grn)"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  ${snow}
  ${flake(250, 230, 1.6, 0.7)}${flake(1680, 260, 1.9, 0.7)}${flake(420, 760, 1.1, 0.5)}${flake(1530, 720, 1.2, 0.5)}
  ${bauble(560, 150, 36, '#e11d48')}${bauble(700, 90, 26, '#FCBA0A')}${bauble(1240, 110, 30, '#10b981')}${bauble(1380, 170, 38, '#e11d48')}
  ${tree(300, 820, 1.15)}${tree(1640, 830, 1.25)}
  <path d="M0 1000 Q 480 950 960 995 T 1920 985 L1920 1080 L0 1080 Z" fill="#fff" opacity="0.92"/>
</svg>`;

// căciula lui Moș Crăciun, pusă pe fața care râde
const HW = 640, HH = 470;
const hat = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${HW}" height="${HH}"><g transform="rotate(-8 300 360)">
  <path d="M90 330 C 140 150, 300 40, 470 70 C 540 85, 575 160, 560 250 L 520 255 C 520 190, 495 150, 450 145 C 360 140, 300 230, 250 330 Z" fill="#e11d48"/>
  <path d="M120 330 C 170 170, 300 70, 450 95" stroke="#9f1239" stroke-width="10" fill="none" opacity="0.35"/>
  <circle cx="548" cy="268" r="48" fill="#fff"/>
  <path d="M60 352 Q 240 280 430 318 L 438 392 Q 250 352 70 430 Z" fill="#fff"/>
  <circle cx="68" cy="390" r="40" fill="#fff"/><circle cx="432" cy="355" r="40" fill="#fff"/>
</g></svg>`);

const fx = (W - FACE) / 2, fy = 330;
await sharp(Buffer.from(bg)).composite([
  { input: face, left: fx, top: fy },
  { input: hat, left: fx + 10, top: fy - 280 },
]).png().toFile('store/promo/event-craciun-1920x1080.png');
console.log('store/promo/event-craciun-1920x1080.png');

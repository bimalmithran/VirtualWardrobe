/**
 * Redraws the pictures on the Digital Twin form (assets/guide/*.png).
 * Needs Playwright, which is not an app dependency: run `npx -p playwright node scripts/draw-guides.js`,
 * or any Node with `playwright` installed.
 */
const path = require('path');
const { chromium } = require('playwright');

const OUT = path.join(__dirname, '..', 'assets', 'guide');
const BODY = '#B9AFA3';
const LINE = '#3A5A40';

const svg = (w, h, inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>`;
const guide = (x1, y, x2) =>
  `<path d="M${x1} ${y}H${x2}M${x1} ${y - 4}v8M${x2} ${y - 4}v8" stroke="${LINE}" stroke-width="2" fill="none"/>`;

/** A front-view figure from half-widths at the shoulder, chest, waist and hip. */
function figure(sh, ch, wa, hp, { belly = false, lines = true } = {}) {
  const c = 60;
  const side = (s) => {
    const x = (v) => c + s * v;
    const waist = belly
      ? `C${x(ch + 4)} 72 ${x(wa)} 80 ${x(wa)} 92 C${x(wa)} 104 ${x(hp)} 108 ${x(hp)} 116`
      : `C${x(ch - 1)} 70 ${x(wa)} 78 ${x(wa)} 88 C${x(wa)} 98 ${x(hp)} 102 ${x(hp)} 116`;
    return { x, waist };
  };
  const r = side(1);
  const l = side(-1);
  const torso =
    `M${c - 7} 34 L${c + 7} 34 C${r.x(8)} 42 ${r.x(sh - 6)} 41 ${r.x(sh)} 48 ` +
    `C${r.x(sh)} 56 ${r.x(ch)} 58 ${r.x(ch)} 64 ${r.waist} ` +
    `C${r.x(hp)} 128 ${r.x(hp - 4)} 140 ${r.x(hp - 7)} 154 L${r.x(10)} 208 L${r.x(3)} 208 L${c} 138 ` +
    `L${l.x(3)} 208 L${l.x(10)} 208 L${l.x(hp - 7)} 154 C${l.x(hp - 4)} 140 ${l.x(hp)} 128 ${l.x(hp)} 116 ` +
    (belly
      ? `C${l.x(hp)} 108 ${l.x(wa)} 104 ${l.x(wa)} 92 C${l.x(wa)} 80 ${l.x(ch + 4)} 72 ${l.x(ch)} 64 `
      : `C${l.x(hp)} 102 ${l.x(wa)} 98 ${l.x(wa)} 88 C${l.x(wa)} 78 ${l.x(ch - 1)} 70 ${l.x(ch)} 64 `) +
    `C${l.x(ch)} 58 ${l.x(sh)} 56 ${l.x(sh)} 48 C${l.x(sh - 6)} 41 ${l.x(8)} 42 ${c - 7} 34 Z`;
  const arm = (s) =>
    `<path d="M${c + s * (sh - 3)} 50 L${c + s * (Math.max(sh, hp) + 9)} 122" stroke="${BODY}" stroke-width="7" stroke-linecap="round"/>`;
  return (
    arm(1) + arm(-1) + `<circle cx="${c}" cy="20" r="14" fill="${BODY}"/><path d="${torso}" fill="${BODY}"/>` +
    (lines ? guide(c - sh, 50, c + sh) + guide(c - wa, belly ? 92 : 88, c + wa) + guide(c - hp, 116, c + hp) : '')
  );
}

/** Torso length: the same height with the waist and hips higher or lower. */
function torso(hipY) {
  const c = 60;
  return (
    `<circle cx="${c}" cy="20" r="14" fill="${BODY}"/>` +
    `<path d="M${c - 7} 34h14c2 8 14 6 18 14l-5 ${hipY - 48}h-40l-5 ${48 - hipY}c4-8 16-6 18-14z" fill="${LINE}"/>` +
    `<path d="M${c - 20} ${hipY}h40l-9 ${208 - hipY}h-7l-4 ${hipY - 196}l-4 ${196 - hipY}h-7z" fill="${BODY}"/>` +
    `<path d="M14 ${hipY}h92" stroke="${LINE}" stroke-width="2" stroke-dasharray="4 4" fill="none"/>`
  );
}

/** A wrist with the veins showing, and the metal that tends to suit that undertone. */
function wrist(skin, veins, metals) {
  const vein = (d, colour) => `<path d="${d}" stroke="${colour}" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.85"/>`;
  return (
    `<path d="M0 34C30 36 52 30 74 26C92 18 112 20 120 30V66C112 76 92 78 74 70C52 66 30 62 0 64Z" fill="${skin}"/>` +
    vein('M4 45C24 46 40 42 58 46S78 44 88 40', veins[0]) +
    vein('M4 55C22 54 36 58 52 53S70 56 82 58', veins[1]) +
    vein('M30 44C38 50 44 52 52 53', veins[0]) +
    metals.map((m, i) => `<path d="M${18 + i * 9} 33q9 15 0 31" stroke="${m}" stroke-width="6" fill="none"/>`).join('')
  );
}

const PICTURES = {
  'shape-rectangle': [120, 216, figure(24, 21, 19, 22)],
  'shape-triangle': [120, 216, figure(20, 18, 17, 31)],
  'shape-inverted-triangle': [120, 216, figure(34, 26, 19, 19)],
  'shape-hourglass': [120, 216, figure(29, 23, 13, 29)],
  'shape-oval': [120, 216, figure(25, 26, 32, 27, { belly: true })],
  'torso-short': [120, 216, torso(100)],
  'torso-balanced': [120, 216, torso(118)],
  'torso-long': [120, 216, torso(136)],
  'undertone-warm': [120, 96, wrist('#D9A577', ['#6E7F45', '#62814E'], ['#D4A72C'])],
  'undertone-cool': [120, 96, wrist('#DCAFA4', ['#4F5FA8', '#6A4E9C'], ['#C3C8CE'])],
  'undertone-neutral': [120, 96, wrist('#D3A98C', ['#4F6D92', '#5E7F6A'], ['#D4A72C', '#C3C8CE'])],
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 3 });
  for (const [name, [w, h, inner]] of Object.entries(PICTURES)) {
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(`<body style="margin:0;background:transparent">${svg(w, h, inner)}</body>`);
    await page.screenshot({ path: path.join(OUT, `${name}.png`), omitBackground: true });
  }
  await browser.close();
})();

// Mockup: three two-dimensional takes on the Spoor (trail per thought). Static pages built from the
// app's real styles.css, trail CSS and Lucide icons; screenshotted with Playwright. Not app code.
// Run: PW_CHROMIUM_PATH=/opt/pw-browsers/chromium node mockups/spoor-2d/build.mjs [outdir]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import * as L from 'lucide';
import { petalPath } from './petal.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const out = process.argv[2] ?? path.join(here, 'out');
fs.mkdirSync(out, { recursive: true });

const icon = (node, size = 24) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${node
    .map(([t, a]) => `<${t} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`)
    .join('')}</svg>`;
const I = {
  back: icon(L.ChevronLeft), next: icon(L.ChevronRight), nextSm: icon(L.ChevronRight, 18), down: icon(L.ChevronDown, 20),
  fiveG: icon(L.Layers, 20), challenge: icon(L.Scale, 20), experiment: icon(L.FlaskConical, 20),
  outcome: icon(L.Eye, 20), arrow: icon(L.ArrowDownToDot, 20), log: icon(L.NotebookPen, 20),
  fiveGs: icon(L.Layers, 16), challenges: icon(L.Scale, 16), experiments: icon(L.FlaskConical, 16),
  outcomes: icon(L.Eye, 16), arrows: icon(L.ArrowDownToDot, 16), logs: icon(L.NotebookPen, 16),
  home: icon(L.House), circle: icon(L.Target), mood: icon(L.CalendarHeart), fiveGTab: icon(L.Layers),
  target: icon(L.Target, 14),
};

const EMO = ['ashamed', 'afraid', 'sad', 'angry', 'happy'];
const mini = (s, before, size = 44) => {
  const p = (sc, cls) => EMO.map((e, i) => {
    const d = petalPath(i, 5, sc[i], 20, 20, 18);
    return d ? `<path d="${d}" fill="var(--emo-${e})" ${cls ? 'class="before"' : 'fill-opacity="0.85"'}/>` : '';
  }).join('');
  return `<svg class="mini" viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="none" stroke="var(--line)"/>${p(s)}${before ? p(before, true) : ''}</svg>`;
};

const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8')
  .replace(/@import '@fontsource\/nunito\/latin-(\d+)\.css';/g, (_, w) =>
    `@font-face{font-family:'Nunito';font-weight:${w};src:url('file://${root}/node_modules/@fontsource/nunito/files/nunito-latin-${w}-normal.woff2') format('woff2');}`);
const appCss = fs.readFileSync(path.join(root, 'src/app/app.css'), 'utf8');
const trailCss = fs.readFileSync(path.join(root, 'src/app/features/trail/trail.ts'), 'utf8')
  .match(/styles: `([\s\S]*?)`,\n\}\)/)[1].replaceAll('app-icon', 'svg');

const extra = `
  .mini { flex: none; }
  .mini .before { fill-opacity: .25; stroke: var(--soft); stroke-opacity: .6; stroke-width: .6; }
  .tabs a svg { width: 24px; height: 24px; }
  .bl { display:flex; align-items:center; gap:.6rem; color:var(--soft); font-size:.9rem; margin-top:.35rem; }
  .phone { width: 390px; min-height: 844px; position: relative; padding-bottom: 76px; box-sizing: border-box; }
  .tabs { position: absolute; }
  .page { padding-bottom: 1.5rem; }

  /* Compact card used in all 2D layouts. */
  .c { background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: .65rem .7rem; position: relative; }
  .c .t { display:flex; align-items:center; gap:.4rem; font-weight:700; font-size:.95rem; }
  .c .t svg { color: var(--soft); flex:none; }
  .c .m { color: var(--soft); font-size: .8rem; margin: .1rem 0 0; }
  .c .x { margin: .3rem 0 0; font-size: .9rem; line-height: 1.3; }
  .c .b { margin: .35rem 0 0; font-weight: 700; font-size: .9rem; }
  .c .row2 { display:flex; justify-content:space-between; align-items:flex-end; gap:.3rem; }
  .c.faded { background: transparent; }
  .c.faded .t { color: var(--soft); }
  .lbl { color: var(--soft); font-size: .75rem; display:block; }

  /* Option A: two lanes, the thought on the left, what lies under it on the right. */
  .lanes { display:grid; grid-template-columns: 1fr 22px 1fr; column-gap: 0; row-gap: 0; align-items:start; }
  .lane-h { color: var(--soft); font-size: .8rem; font-weight: 600; margin: 0 0 .4rem .2rem; }
  .vchev { display:flex; justify-content:center; color: var(--soft); padding: .2rem 0; }
  .hchev { display:flex; align-items:center; justify-content:center; color: var(--soft); align-self: center; }
  .also { font-size: .85rem; color: var(--soft); margin:.55rem .2rem 0; }
  .also a { display:flex; align-items:center; justify-content:space-between; gap:.3rem; color: var(--ink); font-weight:600; margin-top:.2rem; text-decoration:none; }

  /* Option B: belief as height, steps as columns. */
  .map { background: var(--card); border:1px solid var(--line); border-radius: 16px; padding: .8rem .4rem .6rem; }
  .map svg.grid { display:block; overflow: visible; }
  .chip { position:absolute; transform: translate(-50%, -50%); background: var(--card); border:1px solid var(--line); border-radius: 12px;
    padding: .3rem .45rem; display:flex; flex-direction:column; align-items:center; gap:.05rem; min-width: 52px; }
  .chip svg { color: var(--soft); }
  .chip b { font-size: .85rem; }
  .chip.on { border: 2px solid var(--acc); }
  .xlab { position:absolute; transform: translateX(-50%); font-size:.72rem; color: var(--soft); white-space: nowrap; text-align:center; line-height:1.25; }
  .under { margin-top: .9rem; }

  /* Option C: one core belief with every thought it came up under, as rows of steps. */
  .core { background: var(--card); border:1px solid var(--line); border-radius: 16px; padding: .9rem 1rem; }
  .core h2 { margin:.15rem 0 0; font-size: 1.15rem; }
  .tree { list-style:none; margin: 0; padding: 0 0 0 1.1rem; position: relative; }
  .tree::before { content:''; position:absolute; left: 1.1rem; top: 0; bottom: 2.1rem; border-left: 1.5px solid var(--line); }
  .tree > li { position: relative; padding: .7rem 0 0 1rem; }
  .tree > li::before { content:''; position:absolute; left: 0; top: 2.1rem; width: 1rem; border-top: 1.5px solid var(--line); }
  .tree .c { padding: .7rem .8rem; }
  .tree .c.here { border: 2px solid var(--acc); }
  .strip { display:flex; align-items:center; gap:.15rem; margin-top:.5rem; color: var(--ink); }
  .strip .s { display:inline-flex; }
  .strip .s.off { color: var(--soft); opacity: .45; }
  .strip .sep { color: var(--soft); opacity: .6; display:inline-flex; }
  .strip .pct { margin-left:auto; color: var(--soft); font-size:.85rem; }
  .here-l { color: var(--acc); font-size: .75rem; font-weight: 700; }
  .loghang { margin: .7rem 0 0 2.1rem; }
`;

const tabs = (active) => `<nav class="tabs">
  ${[['home', 'Overzicht'], ['fiveGTab', 'Gedachten'], ['circle', 'Cirkel'], ['mood', 'Dagboek']]
    .map(([k, t]) => `<a${k === active ? ' class="active"' : ''}>${I[k]}<span>${t}</span></a>`).join('')}</nav>`;

const page = (body) => `<!doctype html><html><head><meta charset="utf-8">
<style>${css}\n${appCss}\n${trailCss}\n${extra}</style></head>
<body><div class="phone">${body}${tabs('fiveGTab')}</div></body></html>`;

const THOUGHT = 'Ik ga het verpesten en iedereen ziet dat';
const CORE = 'Ik ben niet goed genoeg';
const NEW = 'Ik ben op veel punten best oké';
const BEFORE = [4, 8, 3, 0, 0], AFTER = [2, 4, 2, 0, 3];

const beliefLine = (() => {
  const v = [80, 50, 40, 30], w = 72, h = 28, x = (i) => 4 + (i / (v.length - 1)) * (w - 8), y = (p) => 24 - 0.2 * p;
  return `<div class="bl"><svg width="${w}" height="${h}"><line x1="4" x2="${w - 4}" y1="24" y2="24" stroke="var(--line)"/>
  <polyline points="${v.map((p, i) => `${x(i)},${y(p)}`).join(' ')}" fill="none" stroke="var(--soft)" stroke-width="1.5" opacity=".7"/>
  <circle cx="${x(v.length - 1)}" cy="${y(v.at(-1))}" r="3" fill="var(--soft)"/></svg>
  <span>Geloof 80% → 30%</span></div>`;
})();
const head = (eyebrow, title, line = beliefLine) => `<div class="page-head"><a class="icon-btn">${I.back}</a><div>
    <p class="eyebrow">${eyebrow}</p><h1>${title}</h1>${line}</div></div>`;

// ---- Option A: two lanes. Down = the order things happened. Right = deeper (thought → core belief).
const vchev = `<div class="vchev">${I.down}</div>`;
const optionA = page(`<div class="page">${head('Spoor', THOUGHT)}
  <div class="lanes">
    <p class="lane-h">De gedachte</p><span></span><p class="lane-h">Wat eronder zit</p>

    <div class="c"><div class="t">${I.fiveG}5G-schema</div><p class="m">10 nov · Presentatie</p>
      <div class="row2"><p class="b">Geloof 80%</p>${mini(BEFORE)}</div></div><span></span><span></span>

    ${vchev}<span></span><span></span>

    <div class="c"><div class="t">${I.challenge}Uitdagen</div><p class="m">11 nov · 2 denkfouten</p>
      <div class="row2"><p class="b">Geloof 50%</p>${mini(AFTER, BEFORE)}</div></div>
    <div class="hchev">${I.nextSm}</div>
    <div class="c"><div class="t">${I.arrow}Pijltjes&shy;techniek</div><p class="m">12 nov · 4 lagen</p>
      <p class="x">${CORE}</p><p class="b">Geloof 85%</p></div>

    ${vchev}<span></span>${vchev}

    <div class="c"><div class="t">${I.experiment}Experiment</div><p class="m">18 nov · Vraag in overleg</p>
      <p class="b">Geloof 40%</p></div><span></span>
    <div class="c"><div class="t">${I.log}Logboek</div><p class="m">Sinds 14 nov · loopt</p>
      <p class="x">${NEW}</p></div>

    ${vchev}<span></span>
    <div class="also">Kwam ook naar boven bij<a>Ze vinden mij vast saai ${I.nextSm}</a></div>

    <div class="c"><div class="t">${I.experiment}Experiment</div><p class="m">2 dec · Presentatie</p>
      <p class="b">Geloof 30%</p></div><span></span><span></span>
  </div>
</div>`);

// ---- Option B: belief as height. Columns are steps (not time), rows are how strongly it was believed.
const B_STEPS = [['fiveGs', '5G', 80, '10 nov'], ['challenges', 'Uitdagen', 50, '11 nov'], ['experiments', 'Exp. 1', 40, '18 nov'], ['experiments', 'Exp. 2', 30, '2 dec']];
const optionB = (() => {
  const W = 340, H = 230, l = 40, r = 40, t = 26, b = 44;
  const x = (i) => l + (i / (B_STEPS.length - 1)) * (W - l - r);
  const y = (v) => t + (1 - v / 100) * (H - t - b);
  const grid = [0, 50, 100].map((v) => `<line x1="8" x2="${W - 8}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/>
    <text x="8" y="${y(v) - 4}" font-size="10" fill="var(--soft)">${v}%</text>`).join('');
  const line = `<polyline points="${B_STEPS.map((s, i) => `${x(i)},${y(s[2])}`).join(' ')}" fill="none" stroke="var(--soft)" stroke-width="1.5" opacity=".7"/>`;
  const chips = B_STEPS.map(([ic, , v], i) => `<div class="chip${i === 3 ? ' on' : ''}" style="left:${x(i) + 6}px;top:${y(v) + 12}px">${I[ic]}<b>${v}%</b></div>`).join('');
  const labs = B_STEPS.map(([, n, , d], i) => `<span class="xlab" style="left:${x(i) + 6}px;top:${H - 14}px">${n}<br>${d}</span>`).join('');
  return page(`<div class="page">${head('Spoor', THOUGHT, '')}
    <div class="map" style="position:relative;height:${H + 20}px"><svg class="grid" width="${W}" height="${H}">${grid}${line}</svg>${chips}${labs}</div>
    <p class="small muted" style="margin:.5rem .2rem 0">Tik op een stap om hem te openen.</p>
    <div class="under"><section class="card step"><div class="head">${I.experiment}<div class="titles"><h2>Experiment</h2>
      <p class="meta">2 dec · Presentatie geven</p>
      <p class="detail"><span class="lbl">Wat er echt gebeurde</span>Twee keer gehaperd. Niemand zei er iets over, wel goede vragen.</p>
      <p class="belief">Geloof 30%</p></div></div></section></div>
    <div class="under"><section class="card step"><div class="head">${I.arrow}<div class="titles"><h2>Wat eronder zit</h2>
      <p class="meta">Eigen overtuiging, niet op deze schaal</p>
      <p class="detail">${CORE}</p></div><span class="chev">${I.next}</span></div></section></div>
  </div>`);
})();

// ---- Option C: the core belief on top, every thought it came up under as a row of steps.
const S = (done) => ['fiveGs', 'challenges', 'experiments', 'outcomes']
  .map((k, i) => `<span class="s${done[i] ? '' : ' off'}">${I[k]}</span>`).join(`<span class="sep">${icon(L.ChevronRight, 12)}</span>`);
const optionC = page(`<div class="page">
  <div class="page-head"><a class="icon-btn">${I.back}</a><div><p class="eyebrow">Wat eronder zit</p>
    <h1>${CORE}</h1><div class="bl"><span>Kwam naar boven onder 3 gedachten</span></div></div></div>
  <div class="core"><div class="t" style="display:flex;gap:.4rem;align-items:center;color:var(--soft);font-size:.85rem">${I.logs}Logboek · sinds 14 nov</div>
    <h2>${NEW}</h2><p class="m" style="color:var(--soft);font-size:.85rem;margin:.3rem 0 0">Oud 60% · nieuw 55%</p></div>
  <ul class="tree" style="margin-top:.4rem">
    <li><div class="c here"><span class="here-l">Dit spoor</span><div class="x" style="margin:.1rem 0 0;font-weight:600">${THOUGHT}</div>
      <p class="m">10 nov · Presentatie op werk</p>
      <div class="strip">${S([1, 1, 1, 1])}<span class="pct">80% → 30%</span></div></div></li>
    <li><div class="c"><div class="x" style="margin:0;font-weight:600">Ze vinden mij vast saai</div>
      <p class="m">2 okt · Verjaardag Lotte</p>
      <div class="strip">${S([1, 1, 0, 0])}<span class="pct">70% → 45%</span></div></div></li>
    <li><div class="c"><div class="x" style="margin:0;font-weight:600">Als ik nee zeg, ben ik ze kwijt</div>
      <p class="m">27 nov · App van Sanne</p>
      <div class="strip">${S([1, 0, 0, 0])}<span class="pct">90%</span></div></div></li>
  </ul>
</div>`);

const screens = { 'a-twee-banen': optionA, 'b-geloof-als-hoogte': optionB, 'c-rond-de-kern': optionC };
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH });
for (const theme of ['light', 'dark']) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  for (const [name, html] of Object.entries(screens)) {
    const f = path.join(out, `${name}.html`);
    fs.writeFileSync(f, html.replace('<html>', `<html data-theme="${theme}">`));
    await p.goto('file://' + f);
    await p.evaluate(() => document.fonts.ready);
    await p.locator('.phone').screenshot({ path: path.join(out, `${name}-${theme}.png`) });
  }
  const names = Object.keys(screens);
  await p.setViewportSize({ width: 3 * 390 + 4 * 16, height: 900 });
  await p.setContent(`<body style="margin:0;padding:16px;background:${theme === 'dark' ? '#000' : '#999'}"><div style="display:flex;gap:16px;align-items:flex-start">${names
    .map((n) => `<img src="file://${out}/${n}-${theme}.png" width="390">`).join('')}</div></body>`);
  await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await p.screenshot({ path: path.join(out, `overview-${theme}.png`), fullPage: true });
  await ctx.close();
}
await browser.close();
console.log('ok', out);

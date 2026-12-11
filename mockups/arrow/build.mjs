// Mockup of the pijltjestechniek (downward arrow). Static pages built from the app's real
// styles.css, trail/wizard CSS and Lucide icons; screenshotted with Playwright. Not app code.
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
  back: icon(L.ChevronLeft), next: icon(L.ChevronRight), down: icon(L.ChevronDown, 20),
  close: icon(L.X), fiveG: icon(L.Layers), challenge: icon(L.Scale), experiment: icon(L.FlaskConical, 20),
  arrow: icon(L.ArrowDownToDot), arrowSm: icon(L.ArrowDownToDot, 20), help: icon(L.CircleHelp),
  home: icon(L.House), circle: icon(L.Target), mood: icon(L.CalendarHeart), heart: icon(L.HeartHandshake, 20),
  helpSm: icon(L.CircleHelp, 22),
};

const EMO = ['ashamed', 'afraid', 'sad', 'angry', 'happy'];
const mini = (s, before) => {
  const p = (sc, cls) => EMO.map((e, i) => {
    const d = petalPath(i, 5, sc[i], 20, 20, 18);
    return d ? `<path d="${d}" fill="var(--emo-${e})" ${cls ? 'class="before"' : 'fill-opacity="0.85"'}/>` : '';
  }).join('');
  return `<svg class="mini" viewBox="0 0 40 40" width="56" height="56" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="none" stroke="var(--line)"/>${p(s)}${before ? p(before, true) : ''}</svg>`;
};

const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8')
  .replace(/@import '@fontsource\/nunito\/latin-(\d+)\.css';/g, (_, w) =>
    `@font-face{font-family:'Nunito';font-weight:${w};src:url('file://${root}/node_modules/@fontsource/nunito/files/nunito-latin-${w}-normal.woff2') format('woff2');}`);
const appCss = fs.readFileSync(path.join(root, 'src/app/app.css'), 'utf8');
const wizardCss = fs.readFileSync(path.join(root, 'src/app/features/challenge/wizard.css'), 'utf8');
const trailCss = fs.readFileSync(path.join(root, 'src/app/features/trail/trail.ts'), 'utf8')
  .match(/styles: `([\s\S]*?)`,\n\}\)/)[1].replaceAll('app-icon', 'svg');

const extra = `
  .with-icon svg, .head > svg { color: var(--soft); flex: none; }
  .head > svg { margin-top: 0.1rem; }
  .mini { flex: none; }
  .mini .before { fill-opacity: .25; stroke: var(--soft); stroke-opacity: .6; stroke-width: .6; }
  .tabs a svg { width: 24px; height: 24px; }
  .bl { display:flex; align-items:center; gap:.6rem; color:var(--soft); font-size:.9rem; margin-top:.35rem; }
  .actions .btn + .btn { margin-top: .6rem; }
  /* Downward arrow: one grey card per layer, small chevrons between, like the Spoor. */
  .chain { list-style:none; margin:0; padding:0; }
  .chain .layer { margin:0; padding:.7rem 1rem; }
  .chain .layer p { margin:0; }
  .chain .layer .q { color:var(--soft); font-size:.85rem; margin-bottom:.1rem; }
  .chain .arrow { padding:.2rem 0; }
  .chain .core { border-width: 2px; padding: 1rem 1.1rem; }
  .chain .core .text { font-size:1.2rem; font-weight:700; }
  .chain .core .belief { margin-top:.5rem; }
  .eyebrow-sm { color: var(--soft); font-size: .85rem; font-weight: 600; margin: 0 0 .1rem; }
  textarea.input { min-height: 5.5rem; }
  .write { border: 2px solid var(--acc); }
  .tip { color: var(--soft); font-size: .9rem; margin: .6rem 0 0; }
  .help-link { display:inline-flex; align-items:center; gap:.4rem; margin-top:.75rem; font-weight:600; }
  .sliderhead { display:flex; justify-content:space-between; font-weight:600; }
  .foot .btn.secondary { flex: none; }
  .intro { padding-top: 10vh; }
  .intro .text { font-size: 1.2rem; min-height: 8rem; }
  .dots { display:flex; gap:.4rem; justify-content:center; margin:1.5rem 0; }
  .dots span { width:8px; height:8px; border-radius:50%; background:var(--line); }
  .dots span.on { background: var(--acc); }
  .nav { justify-content: space-between; }
  .phone { width: 390px; min-height: 844px; position: relative; }
  .tabs { position: absolute; }
  .page { padding-bottom: 6rem; }
  .foot { position: absolute; left: 1rem; right: 1rem; bottom: 0; }
  .detail-label { display:block; color:var(--soft); font-size:.85rem; }
`;

const tabs = `<nav class="tabs">
  <a>${I.home}<span>Overzicht</span></a><a class="active">${I.fiveG}<span>Gedachten</span></a>
  <a>${I.circle}<span>Cirkel</span></a><a>${I.mood}<span>Dagboek</span></a></nav>`;

const page = (body, withTabs = false) => `<!doctype html><html><head><meta charset="utf-8">
<style>${css}\n${appCss}\n${wizardCss}\n${trailCss}\n${extra}</style></head>
<body><div class="phone">${body}${withTabs ? tabs : ''}</div></body></html>`;

const arrow = `<li class="arrow" aria-hidden="true">${I.down}</li>`;
const THOUGHT = 'Ik ga het verpesten en iedereen ziet dat';
const LAYERS = [
  'Dan denken ze dat ik mijn werk niet aankan',
  'Dan word ik niet meer serieus genomen',
  'Dan ben ik niets waard voor ze',
];
const CORE = 'Ik ben niet goed genoeg';
const Q = 'Stel dat dat waar is, wat zou dat betekenen?';

// 1. Spoor of the thought, with the arrow as a step of its own.
const beliefLine = (() => {
  const v = [80, 30], w = 4 + 24 * (v.length - 1) + 4 + 40, h = 28;
  return `<div class="bl"><svg width="${w}" height="${h}"><line x1="4" x2="${w - 4}" y1="24" y2="24" stroke="var(--line)"/>
  <polyline points="4,${24 - 0.2 * 80} ${w - 4},${24 - 0.2 * 30}" fill="none" stroke="var(--soft)" stroke-width="1.5" opacity=".7"/>
  <circle cx="4" cy="${24 - 16}" r="2" fill="var(--soft)"/><circle cx="${w - 4}" cy="${24 - 6}" r="3" fill="var(--soft)"/></svg>
  <span>Geloof 80% → 30%</span></div>`;
})();
const spoor = page(`<div class="page">
  <div class="page-head"><a class="icon-btn">${I.back}</a><div>
    <p class="eyebrow">Spoor</p><h1>${THOUGHT}</h1>${beliefLine}</div></div>
  <ol class="steps">
    <li><section class="card step"><div class="toggle">${I.fiveG}<span class="titles"><h2>5G-schema</h2>
      <p class="meta">1 dec · Presentatie op werk voorbereiden</p><p class="belief">Geloof 80%</p></span>
      ${mini([4, 8, 3, 0, 0])}<span class="chev">${I.next}</span></div></section></li>
    ${arrow}
    <li><section class="card step"><div class="head">${I.challenge}<div class="titles"><h2>Uitdagen</h2>
      <p class="meta">2 dec · 2 denkfout(en)</p>
      <p class="detail">Ik heb me goed voorbereid. Een hapering valt bijna niemand op.</p>
      <p class="belief">Geloof 30%</p></div>${mini([2, 4, 2, 0, 3], [4, 8, 3, 0, 0])}</div></section></li>
    ${arrow}
    <li><section class="card step"><div class="head">${I.arrow}<div class="titles"><h2>Pijltjestechniek</h2>
      <p class="meta">3 dec · 4 lagen</p>
      <p class="detail"><span class="detail-label">Wat eronder zit</span>${CORE}</p>
      <p class="belief">Geloof 85%</p></div></div></section></li>
  </ol>
  <div class="actions"><a class="btn block">${I.experiment}Test deze gedachte</a>
  <a class="btn block">${I.arrowSm}Kijk wat eronder zit</a></div>
</div>`, true);

// 2. Intro, last page: the gentle note.
const intro = page(`<div class="page"><section class="intro">
  <h1>De pijltjestechniek</h1>
  <p class="text">Dit kan dichtbij komen. Neem de tijd, en stop wanneer je wilt: wat je schreef blijft bewaard. Een gedachte is geen feit, ook niet als ze diep zit.</p>
  <div class="dots"><span></span><span></span><span class="on"></span></div>
  <div class="row nav"><button class="btn ghost">Overslaan</button><button class="btn primary">Beginnen</button></div>
  <p class="small muted" style="text-align:center;margin-top:2rem">Zit je ergens mee? <a>Hulp nodig?</a></p>
</section></div>`);

// 3. A layer: the chain so far on top, the question, one answer field.
const layerStep = page(`<div class="page">
  <div class="page-head"><button class="icon-btn">${I.close}</button><span class="muted small">Laag 4</span></div>
  <div class="row head"><h1 class="grow">${Q}</h1><button class="icon-btn" aria-label="Uitleg">${I.helpSm}</button></div>
  <p class="hint">Wat zegt het over jou, over anderen of over de wereld?</p>
  <ol class="chain">
    <li><div class="card layer"><p class="q">Je gedachte</p><p>${THOUGHT}</p></div></li>
    ${LAYERS.map((l) => `${arrow}<li><div class="card layer"><p>${l}</p></div></li>`).join('')}
    ${arrow}
    <li><textarea class="input write" rows="3" placeholder="Als dat waar is, dan…"></textarea></li>
  </ol>
  <p class="tip">Kom je steeds op hetzelfde uit, of voelt het antwoord kort en zwaar? Dan zit je misschien bij de kern.</p>
  <div class="foot"><button class="icon-btn">${I.back}</button><button class="btn secondary">Dit is de kern</button><button class="btn primary">Nog een laag</button></div>
</div>`);

// 4. The core: rate belief, gentle note, Hulp nodig reachable.
const coreStep = page(`<div class="page">
  <div class="page-head"><button class="icon-btn">${I.close}</button><span class="muted small">De kern</span></div>
  <h1>Wat eronder zit</h1>
  <p class="hint">Dit is wat je als laatste opschreef. Je kunt het nog in je eigen woorden aanpassen.</p>
  <div class="card layer" style="border-width:2px"><textarea class="input" rows="2" style="font-size:1.2rem;font-weight:700;border:none;padding:0;min-height:0;background:transparent;resize:none">${CORE}</textarea></div>
  <div class="sub"><div class="sliderhead"><span>Hoeveel geloof je dit nu?</span><span>85%</span></div>
  <input type="range" min="0" max="100" value="85"></div>
  <div class="notice" style="margin-top:1.25rem">Zulke overtuigingen zijn vaak al oud en kunnen zwaar voelen. Je hoeft er nu niets mee. Het kan helpen dit met je behandelaar te bespreken.
  <br><a class="help-link">${I.heart}Hulp nodig?</a></div>
  <div class="foot"><button class="icon-btn">${I.back}</button><button class="btn primary">Opslaan</button></div>
</div>`);

// 5. Detail page: the whole chain, core at the bottom.
const detail = page(`<div class="page">
  <div class="page-head"><a class="icon-btn">${I.back}</a><div><p class="eyebrow">3 dec</p><h1>Pijltjestechniek</h1></div></div>
  <ol class="chain">
    <li><div class="card layer"><p class="q">Gedachte</p><p>${THOUGHT}</p></div></li>
    ${LAYERS.map((l) => `${arrow}<li><div class="card layer"><p>${l}</p></div></li>`).join('')}
    ${arrow}
    <li><div class="card core"><p class="q">Wat eronder zit</p><p class="text">${CORE}</p><p class="belief">Geloof 85%</p></div></li>
  </ol>
  <p class="small muted" style="margin-top:1rem">Bij elke laag vroeg je: “${Q}”</p>
</div>`, true);

const screens = { '1-spoor': spoor, '2-intro': intro, '3-laag': layerStep, '4-kern': coreStep, '5-detail': detail };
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
  // One overview strip per theme.
  const imgs = Object.keys(screens).map((n) => `<img src="file://${out}/${n}-${theme}.png" width="390">`).join('');
  await p.setViewportSize({ width: 5 * 390 + 6 * 16, height: 900 });
  await p.setContent(`<body style="margin:0;padding:16px;display:flex;gap:16px;align-items:flex-start;background:${theme === 'dark' ? '#000' : '#999'}">${imgs}</body>`);
  await p.screenshot({ path: path.join(out, `overview-${theme}.png`), fullPage: true });
  await ctx.close();
}
await browser.close();
console.log('ok', out);

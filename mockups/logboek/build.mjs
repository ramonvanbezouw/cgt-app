// Mockup of the positief logboek (positive data log). Static pages built from the app's real
// styles.css, wizard/trail/home CSS and Lucide icons; screenshotted with Playwright. Not app code.
// Run: PW_CHROMIUM_PATH=/opt/pw-browsers/chromium node mockups/logboek/build.mjs [outdir]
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
  arrow: icon(L.ArrowDownToDot), arrowSm: icon(L.ArrowDownToDot, 20), helpSm: icon(L.CircleHelp, 22),
  home: icon(L.House), circle: icon(L.Target), mood: icon(L.CalendarHeart), cog: icon(L.Settings),
  log: icon(L.NotebookPen), logSm: icon(L.NotebookPen, 16), logBtn: icon(L.NotebookPen, 20),
  plus: icon(L.Plus, 20), pin: icon(L.Pin, 14),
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
const homeCss = fs.readFileSync(path.join(root, 'src/app/features/home.css'), 'utf8');
const chainCss = fs.readFileSync(path.join(root, 'src/app/features/arrow/chain.css'), 'utf8');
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
  .detail-label { display:block; color:var(--soft); font-size:.85rem; }
  .phone { width: 390px; min-height: 844px; position: relative; }
  .tabs { position: absolute; }
  .page { padding-bottom: 6rem; }
  .foot { position: absolute; left: 1rem; right: 1rem; bottom: 0; }
  .foot .btn.secondary { flex: none; }
  /* Quiet right-aligned link inside a Spoor card (same as "Maak het schema af"). */
  .card-link { display:block; text-align:right; font-weight:600; margin-top:.5rem; }
  /* Logbook */
  .instead { color: var(--soft); margin: .2rem 0 0; }
  .instead b { color: var(--ink); font-weight: 600; }
  .chart { margin: 0; padding: .9rem 1rem .7rem; }
  .chart h2 { margin: 0 0 .4rem; font-size: 1rem; }
  .chart svg { display:block; width:100%; height:auto; overflow: visible; }
  .chart .legend-row { display:flex; gap:1.1rem; font-size:.85rem; color:var(--soft); margin-top:.4rem; }
  .chart .key { display:inline-flex; align-items:center; gap:.4rem; }
  .chart .key i { display:inline-block; width:16px; height:0; border-top:2px solid var(--soft); }
  .chart .key.new i { border-color: var(--acc); }
  .rerate-row { display:flex; justify-content:space-between; align-items:baseline; margin:.6rem .2rem 0; }
  .rerate-row a { font-weight:600; }
  .days { list-style:none; margin:0; padding:0; }
  .days > li { padding:.7rem 0; border-top:1px solid var(--line); }
  .days > li:first-child { border-top:none; padding-top:.2rem; }
  .days .d { color: var(--soft); font-size:.85rem; margin:0 0 .2rem; }
  .days ul { margin:0; padding-left:1.1rem; }
  .days ul li + li { margin-top:.2rem; }
  .days .rr { color: var(--soft); font-size:.9rem; margin:0; }
  .section-h { font-size:1rem; margin:1.4rem 0 .5rem; }
  .plain-list { list-style:none; margin:0; padding:0; }
  .plain-list li { padding:.55rem 0; border-top:1px solid var(--line); display:flex; justify-content:space-between; gap:.75rem; align-items:center; }
  .plain-list li:first-child { border-top:none; }
  .plain-list .soft { color: var(--soft); font-size:.9rem; }
  .plain-list svg { color: var(--soft); flex:none; }
  .entry-fields { list-style:none; margin:0; padding:0; }
  .entry-fields li + li { margin-top:.6rem; }
  .entry-fields textarea { min-height: 3.2rem; }
  .entry-fields .write { border: 2px solid var(--acc); }
  .add-more { display:inline-flex; align-items:center; gap:.35rem; font-weight:600; margin-top:.7rem; }
  .examples { margin:.5rem 0 1rem; padding:0; list-style:none; }
  .examples li { color: var(--soft); font-style: italic; font-size:.95rem; padding:.15rem 0; }
  .from-core { margin-bottom: 1rem; }
  textarea.input.big { font-size:1.15rem; font-weight:600; min-height:5rem; border:2px solid var(--acc); }
  .tip { color: var(--soft); font-size: .9rem; margin: .6rem 0 0; }
  .options .card .option .t { display:block; }
  .options .card .option .s { display:block; font-weight:400; color:var(--soft); font-size:.9rem; }
  .radio { flex:none; width:1.25rem; height:1.25rem; margin-top:.15rem; border:2px solid var(--soft); border-radius:50%; }
  .on .radio { border-color: var(--acc); background: var(--acc); box-shadow: inset 0 0 0 3px var(--card); }
  .log-card { display:block; text-decoration:none; color:var(--ink); }
  .log-card .lbl { display:flex; align-items:center; gap:.35rem; color: var(--soft); font-size:.85rem; }
  .log-card .lbl svg { color: var(--soft); }
  .log-card .txt { display:block; font-weight:600; margin-top:.15rem; }
  .log-card .go { display:flex; align-items:center; gap:.4rem; color: var(--acc); font-weight:600; margin-top:.5rem; }
  .ghost-end { margin-top: 1.5rem; }
`;

const tabs = (active) => `<nav class="tabs">
  ${[['home', 'Overzicht'], ['fiveG', 'Gedachten'], ['circle', 'Cirkel'], ['mood', 'Dagboek']]
    .map(([k, t]) => `<a${k === active ? ' class="active"' : ''}>${I[k]}<span>${t}</span></a>`).join('')}</nav>`;

const page = (body, { tab = null, home = false } = {}) => `<!doctype html><html><head><meta charset="utf-8">
<style>${css}\n${appCss}\n${wizardCss}\n${trailCss}\n${chainCss}\n${home ? homeCss : ''}\n${extra}</style></head>
<body><div class="phone">${body}${tab ? tabs(tab) : ''}</div></body></html>`;

const arrow = `<li class="arrow" aria-hidden="true">${I.down}</li>`;
const THOUGHT = 'Ik ga het verpesten en iedereen ziet dat';
const CORE = 'Ik ben niet goed genoeg';
const NEW = 'Ik ben op veel punten best oké';

// Ratings over time: [date label, old belief, new belief].
const RATINGS = [['12 nov', 85, 20], ['22 nov', 80, 35], ['1 dec', 70, 45], ['10 dec', 60, 55]];
const DAYS_X = [0, 10, 19, 28]; // days since start, for honest spacing

const beliefLine = (() => {
  const v = [80, 30], w = 4 + 24 + 4 + 40, h = 28;
  return `<div class="bl"><svg width="${w}" height="${h}"><line x1="4" x2="${w - 4}" y1="24" y2="24" stroke="var(--line)"/>
  <polyline points="4,${24 - 0.2 * v[0]} ${w - 4},${24 - 0.2 * v[1]}" fill="none" stroke="var(--soft)" stroke-width="1.5" opacity=".7"/>
  <circle cx="4" cy="${24 - 16}" r="2" fill="var(--soft)"/><circle cx="${w - 4}" cy="${24 - 6}" r="3" fill="var(--soft)"/></svg>
  <span>Geloof 80% → 30%</span></div>`;
})();

const spoorHead = `<div class="page-head"><a class="icon-btn">${I.back}</a><div>
    <p class="eyebrow">Spoor</p><h1>${THOUGHT}</h1>${beliefLine}</div></div>`;
const spoorTop = `
    <li><section class="card step"><div class="toggle">${I.fiveG}<span class="titles"><h2>5G-schema</h2>
      <p class="meta">10 nov · Presentatie op werk voorbereiden</p><p class="belief">Geloof 80%</p></span>
      ${mini([4, 8, 3, 0, 0])}<span class="chev">${I.next}</span></div></section></li>
    ${arrow}
    <li><section class="card step"><div class="head">${I.challenge}<div class="titles"><h2>Uitdagen</h2>
      <p class="meta">11 nov · 2 denkfout(en)</p>
      <p class="detail">Ik heb me goed voorbereid. Een hapering valt bijna niemand op.</p>
      <p class="belief">Geloof 30%</p></div>${mini([2, 4, 2, 0, 3], [4, 8, 3, 0, 0])}</div></section></li>
    ${arrow}`;
const arrowCard = (link) => `<li><section class="card step"><div class="head">${I.arrow}<div class="titles"><h2>Pijltjestechniek</h2>
      <p class="meta">12 nov · 4 lagen</p>
      <p class="detail"><span class="detail-label">Wat eronder zit</span>${CORE}</p>
      <p class="belief">Geloof 85%</p>${link ? `<a class="card-link">Begin een logboek</a>` : ''}</div></div></section></li>`;

// 1. Spoor: the core-belief card offers a quiet link to start a logbook.
const spoorStart = page(`<div class="page">${spoorHead}
  <ol class="steps">${spoorTop}${arrowCard(true)}</ol>
  <div class="actions"><a class="btn block">${I.experiment}Test deze gedachte</a>
  <a class="btn block">${I.arrowSm}Kijk wat eronder zit</a></div>
</div>`, { tab: 'fiveG' });

// 2. Step 1 (only when the person already has core beliefs): same belief, or a new one?
const wizHead = (n, total, title, hint, help = true) => `
  <div class="page-head"><button class="icon-btn">${I.close}</button><span class="muted small">Stap ${n} van ${total}</span></div>
  <div class="progress" aria-hidden="true"><span style="width:${(n / total) * 100}%"></span></div>
  <div class="row head"><h1 class="grow">${title}</h1>${help ? `<button class="icon-btn" aria-label="Uitleg">${I.helpSm}</button>` : ''}</div>
  <p class="hint">${hint}</p>`;
const linkStep = page(`<div class="page">
  ${wizHead(1, 3, 'Ken je deze overtuiging al?', 'Dezelfde overtuiging komt vaak onder verschillende gedachten uit. Hoort dit bij een die je al eerder vond?')}
  <blockquote class="thought small">${CORE}</blockquote>
  <ul class="options">
    <li class="card on"><button class="option"><span class="radio"></span><span><span class="t">Ik ben niet goed genoeg als ik fouten maak</span>
      <span class="s">Gevonden onder “Ze vinden mij vast saai” · 2 okt</span></span></button></li>
    <li class="card"><button class="option"><span class="radio"></span><span><span class="t">Anderen laten me uiteindelijk vallen</span>
      <span class="s">Gevonden onder “Ze appt niet terug” · 20 sep</span></span></button></li>
    <li class="card"><button class="option"><span class="radio"></span><span><span class="t">Nee, dit is een nieuwe</span></span></button></li>
  </ul>
  <p class="tip">Kies je een bestaande, dan komt deze gedachte bij dat logboek. Je ziet dan samen waar die overtuiging steeds opduikt.</p>
  <div class="foot"><button class="icon-btn">${I.back}</button><button class="btn primary">Volgende</button></div>
</div>`);

// 3. Step 2: formulate a realistic new belief, not the full opposite.
const newStep = page(`<div class="page">
  ${wizHead(2, 3, 'Wat wil je in plaats daarvan gaan geloven?', 'Niet het tegenovergestelde, maar iets wat je al een klein beetje kunt geloven. Het hoeft nog niet te kloppen.')}
  <blockquote class="thought small from-core">${CORE}</blockquote>
  <textarea class="input big" rows="2">${NEW}</textarea>
  <p class="small muted" style="margin:1rem 0 0">Zo klinkt het bij anderen:</p>
  <ul class="examples">
    <li>“Ik ben goed genoeg, ook als ik fouten maak”</li>
    <li>“Ik heb dingen te bieden”</li>
    <li>“Ik ben net zo waardevol als ieder ander”</li>
  </ul>
  <div class="foot"><button class="icon-btn">${I.back}</button><button class="btn primary">Volgende</button></div>
</div>`);

// 4. Step 3: rate both. Old starts at the score from the arrow; low new belief is expected.
const slider = (label, val, note) => `<label class="field"><span class="label">${label}${note ? ` <span class="muted small">(${note})</span>` : ''}
  <span class="val">${val}%</span></span><input type="range" min="0" max="100" step="5" value="${val}"></label>`;
const rateStep = page(`<div class="page">
  ${wizHead(3, 3, 'Hoeveel geloof je ze nu?', 'Ga af op je gevoel, niet op wat je verstand zegt. Een lage score voor de nieuwe overtuiging is heel gewoon aan het begin.')}
  <div class="stack">
    <blockquote class="thought small">${CORE}</blockquote>
    ${slider('Oude overtuiging', 85, 'eerder 85%')}
    <blockquote class="thought small helpful">${NEW}</blockquote>
    ${slider('Nieuwe overtuiging', 20)}
  </div>
  <div class="notice" style="margin-top:1.25rem">Hierna schrijf je, als je wilt, af en toe kleine dingen op die bij je nieuwe overtuiging passen. Elke week of twee kijk je opnieuw hoe sterk je beide gelooft.</div>
  <div class="foot"><button class="icon-btn">${I.back}</button><button class="btn primary">Logboek beginnen</button></div>
</div>`);

// 5. Writing today's facts: 1 to 3 small things.
const entry = page(`<div class="page">
  <div class="page-head"><button class="icon-btn">${I.close}</button><span class="muted small">Do 11 dec</span></div>
  <div class="row head"><h1 class="grow">Wat zag je vandaag dat hierbij past?</h1><button class="icon-btn" aria-label="Uitleg">${I.helpSm}</button></div>
  <blockquote class="thought small helpful">${NEW}</blockquote>
  <p class="hint">Kleine dingen tellen. Juist wat je normaal wegwuift met “ja, maar…”.</p>
  <ol class="entry-fields">
    <li><textarea class="input" rows="2">Mijn zus belde om mijn advies te vragen</textarea></li>
    <li><textarea class="input write" rows="2" placeholder="Nog iets?"></textarea></li>
  </ol>
  <a class="add-more">${I.plus}Nog een</a>
  <p class="tip">Eén is genoeg. Niets gevonden vandaag? Dat is ook goed.</p>
  <div class="foot"><button class="icon-btn">${I.back}</button><button class="btn primary">Bewaren</button></div>
</div>`);

// The chart: old vs new belief over time, honest day spacing, end labels instead of a y axis.
const chart = (() => {
  const W = 330, H = 150, l = 6, r = 70, t = 10, b = 22;
  const x = (d) => l + (d / DAYS_X.at(-1)) * (W - l - r);
  const y = (v) => t + (1 - v / 100) * (H - t - b);
  const line = (k, color, dash = '') => {
    const pts = RATINGS.map((rt, i) => `${x(DAYS_X[i]).toFixed(1)},${y(rt[k]).toFixed(1)}`).join(' ');
    const dots = RATINGS.map((rt, i) =>
      `<circle cx="${x(DAYS_X[i]).toFixed(1)}" cy="${y(rt[k]).toFixed(1)}" r="${i === RATINGS.length - 1 ? 3.5 : 2.5}" fill="${color}"/>`).join('');
    return `<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" ${dash} stroke-linejoin="round"/>${dots}`;
  };
  const last = RATINGS.at(-1);
  const grid = [0, 50, 100].map((v) => `<line x1="${l}" x2="${W - r + 8}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/>
    <text x="${W - r + 12}" y="${y(v) + 4}" font-size="10" fill="var(--soft)" opacity=".8">${v}%</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Oud ${RATINGS[0][1]}% naar ${last[1]}%, nieuw ${RATINGS[0][2]}% naar ${last[2]}%">
    ${grid}
    ${line(1, 'var(--soft)')}${line(2, 'var(--acc)')}
    <text x="${l}" y="${H - 4}" font-size="11" fill="var(--soft)">${RATINGS[0][0]}</text>
    <text x="${x(DAYS_X.at(-1))}" y="${H - 4}" font-size="11" fill="var(--soft)" text-anchor="end">${last[0]}</text>
  </svg>`;
})();

const DAYS = [
  ['Do 11 dec', ['Mijn zus belde om mijn advies te vragen']],
  ['Wo 10 dec', ['Presentatie liep niet perfect, maar de vragen kon ik goed beantwoorden'], 'Opnieuw ingeschat: oud 60%, nieuw 55%'],
  ['Ma 8 dec', ['Buurman bedankte me voor het helpen met de verhuisdozen', 'Fout in de planning gemaakt en rustig opgelost']],
  ['Vr 5 dec', ['Collega vroeg of ik mee wilde lunchen']],
];

// 6. The logbook page (reached from the core-belief card, the Spoor or Overzicht).
const logPage = page(`<div class="page">
  <div class="page-head"><a class="icon-btn">${I.back}</a><div><p class="eyebrow">Logboek · sinds 12 nov</p>
    <h1>${NEW}</h1><p class="instead">In plaats van: <b>${CORE}</b></p></div></div>
  <section class="card chart"><h2>Hoe sterk je ze gelooft</h2>${chart}
    <div class="legend-row"><span class="key"><i></i>Oud ${RATINGS.at(-1)[1]}%</span><span class="key new"><i></i>Nieuw ${RATINGS.at(-1)[2]}%</span></div></section>
  <div class="rerate-row"><span class="small muted">Laatst ingeschat op 10 dec</span><a>Opnieuw inschatten</a></div>
  <div class="actions" style="margin-top:1rem"><a class="btn primary block">${I.logBtn}Schrijf iets op</a></div>
  <h2 class="section-h">Wat je opschreef</h2>
  <ol class="days">${DAYS.map(([d, items, rr]) => `<li><p class="d">${d}</p><ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>${rr ? `<p class="rr" style="margin-top:.3rem">${rr}</p>` : ''}</li>`).join('')}
    <li><a>Ouder tonen</a></li></ol>
  <h2 class="section-h">Kwam naar boven bij</h2>
  <ul class="plain-list">
    <li><span>${THOUGHT}<br><span class="soft">12 nov</span></span>${I.next}</li>
    <li><span>Ze vinden mij vast saai<br><span class="soft">2 okt</span></span>${I.next}</li>
  </ul>
  <h2 class="section-h">Eerdere logboeken</h2>
  <ul class="plain-list">
    <li><span>Ik mag fouten maken<br><span class="soft">2 okt – 9 nov · oud 90% → 80%, nieuw 10% → 30%</span></span>${I.next}</li>
  </ul>
  <div class="ghost-end"><button class="btn ghost block">Logboek afsluiten</button></div>
</div>`, { tab: 'fiveG' });

// 7. Re-rating: sliders start at the last score, last score shown beside the label.
const rerate = page(`<div class="page">
  <div class="page-head"><button class="icon-btn">${I.close}</button><span class="muted small">Opnieuw inschatten</span></div>
  <div class="row head"><h1 class="grow">Hoeveel geloof je ze nu?</h1><button class="icon-btn" aria-label="Uitleg">${I.helpSm}</button></div>
  <p class="hint">Ga af op je gevoel. Het mag ook schommelen of even terugzakken, dat hoort erbij.</p>
  <div class="stack">
    <blockquote class="thought small">${CORE}</blockquote>
    ${slider('Oude overtuiging', 60, 'vorige keer 70%')}
    <blockquote class="thought small helpful">${NEW}</blockquote>
    ${slider('Nieuwe overtuiging', 55, 'vorige keer 45%')}
  </div>
  <div class="foot"><button class="icon-btn">${I.back}</button><button class="btn primary">Bewaren</button></div>
</div>`);

// 8. Spoor once a logbook runs: it shows as a step under the arrow.
const spoorLog = page(`<div class="page">${spoorHead}
  <ol class="steps">${spoorTop}${arrowCard(false)}
    ${arrow}
    <li><section class="card step"><div class="head">${I.log}<div class="titles"><h2>Logboek</h2>
      <p class="meta">Sinds 12 nov · loopt</p>
      <p class="detail"><span class="detail-label">Nieuwe overtuiging</span>${NEW}</p>
      <p class="belief">Oud 85% → 60%<br>Nieuw 20% → 55%</p></div><span class="chev">${I.next}</span></div></section></li>
  </ol>
  <div class="actions"><a class="btn block">${I.experiment}Test deze gedachte</a>
  <a class="btn block">${I.arrowSm}Kijk wat eronder zit</a></div>
</div>`, { tab: 'fiveG' });

// 9. Overzicht: the one running logbook as a quiet card, no counts or streaks.
const week = [['vr', 5], ['za', 6], ['zo', 7], ['ma', 8], ['di', 9], ['wo', 10], ['do', 11]];
const overzicht = page(`<div class="page">
  <div class="page-head"><svg class="mark" width="34" height="34" viewBox="0 0 40 40">${EMO.map((e, i) => `<path d="${petalPath(i, 5, 10, 20, 20, 19)}" fill="var(--emo-${e})" fill-opacity=".9"/>`).join('')}</svg>
    <a class="btn primary new-entry">${I.fiveG}Nieuw 5G-schema</a><a class="icon-btn large settings">${I.cog}</a></div>
  <a class="btn block mood-btn">${I.mood}Hoe gaat het vandaag?</a>
  <a class="card log-card"><span class="lbl">${I.logSm}Logboek</span><span class="txt">${NEW}</span>
    <span class="go">Schrijf iets op</span></a>
  <section class="card"><div class="row between"><h2>Afgelopen 7 dagen</h2></div>
    <ol class="week">${week.map(([w, d], i) => `<li${i === 6 ? ' class="today"' : ''}><a class="day-link"><span class="wd">${w}</span><span class="dn">${d}</span>
      <span class="dots">${i === 1 || i === 5 ? mini([3, 6, 2, 0, 1]).replace('width="56" height="56"', 'width="22" height="22"') : ''}</span></a></li>`).join('')}</ol></section>
</div>`, { tab: 'home', home: true });

const screens = {
  '1-spoor-start': spoorStart, '2-zelfde': linkStep, '3-nieuw': newStep, '4-inschatten': rateStep,
  '5-opschrijven': entry, '6-logboek': logPage, '7-opnieuw': rerate, '8-spoor-logboek': spoorLog, '9-overzicht': overzicht,
};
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
  // Overview: flow in two rows (start flow, then living with it).
  const row = (names) => `<div style="display:flex;gap:16px;align-items:flex-start">${names
    .map((n) => `<img src="file://${out}/${n}-${theme}.png" width="390">`).join('')}</div>`;
  const names = Object.keys(screens);
  await p.setViewportSize({ width: 5 * 390 + 6 * 16, height: 900 });
  await p.setContent(`<body style="margin:0;padding:16px;display:flex;flex-direction:column;gap:16px;background:${theme === 'dark' ? '#000' : '#999'}">${row(names.slice(0, 5))}${row(names.slice(5))}</body>`);
  await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await p.screenshot({ path: path.join(out, `overview-${theme}.png`), fullPage: true });
  await ctx.close();
}
await browser.close();
console.log('ok', out);

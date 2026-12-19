<img src="public/icons/icon-192x192.png" alt="Cogito logo: five light petals on a teal tile" width="96" height="96">

# Cogito

A calm, private companion for CBT (CGT) exercises between therapy sessions. Phone first, installable as a PWA, and fully offline.

Everything stays on the device, in IndexedDB. There is no server, no account and no analytics. The user keeps a backup file themselves. An optional pincode encrypts the stored data and the backup (PBKDF2 + AES-GCM, Web Crypto). If the pincode is forgotten the data cannot be recovered, by design.

## Screenshots

<table>
  <tr>
    <th>Overzicht</th>
    <th>Gedachten</th>
    <th>Verloop van een gedachte</th>
  </tr>
  <tr>
    <td><img src="public/screenshots/overzicht.webp" alt="Overzicht in light mode: helpful thought, last 7 days with a petal per record, and a 'Verder met' card" width="200"></td>
    <td><img src="public/screenshots/gedachten.webp" alt="Gedachten in light mode: search, situation and behaviour filters, and one card per thought with its belief percentage" width="200"></td>
    <td><img src="public/screenshots/verloop.webp" alt="Verloop in light mode: a thought's 5G-schema, challenge and experiment cards with belief going from 80% to 20%" width="200"></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/overzicht-dark.webp" alt="Overzicht in dark mode" width="200"></td>
    <td><img src="docs/screenshots/gedachten-dark.webp" alt="Gedachten in dark mode" width="200"></td>
    <td><img src="docs/screenshots/verloop-dark.webp" alt="Verloop in dark mode" width="200"></td>
  </tr>
</table>

The light screenshots in `public/screenshots/` double as the install screenshots in the web app manifest. The dark ones live in `docs/screenshots/` so they don't ship with the app.

## What's in the app

Four tabs: **Overzicht**, **Gedachten**, **Invloed** and **Stemming**. A "Need help?" page is always reachable.

- **Overzicht** (overview): buttons for a new 5G-schema and a mood entry, a week strip with a mini petal per record (tap a day to open it), and one "Verder met" card for the next step. No counts or backlogs, and the app never draws conclusions for the user.
- **5G-schema** (thought record): one step per screen for a new record, all five on one page when editing. Drafts save automatically. Quick notes hold only the situation and feelings, to finish later.
- **Uitdagen** (challenging a thought): helpful thoughts and a re-rating of belief and feelings. Re-rating sliders start at the earlier scores.
- **Gedragsexperiment** (behavioural experiment): prediction, plan and outcome, nested under the challenge it tests.
- **Gedachten** (thoughts): one card per thought, opening its **Verloop** (course): 5G → Uitdagen → Experiment → Uitkomst, with the belief percentage at each step.
- **Stemming** (mood diary) and a day view.
- **Invloed** (circle of influence), linked both ways with the thought record it came from.
- **Session overview**: a summary of a chosen period to take to a therapy session.
- **Feelings** are the five basic feelings, 0–10, drawn as leaf-shaped petals sized by area. Before/after shows the earlier scores as a faint petal on top. Every emotion colour is colour-blind checked and paired with its own shape.
- **Settings**: "Mijn stappen" (which steps to show: record only, plus challenging, or plus experiments), theme, language, pincode with auto-lock, situation and behaviour labels, backup and restore (with undo after import), an opt-in calendar reminder (.ics), install steps for the home screen, update check, and wiping all data.

## Development

```bash
npm ci
npm start               # dev server on http://localhost:4200
npm test                # unit tests (Vitest)
npm run build
npm run e2e             # Playwright + axe accessibility checks against the production build
```

Stack: Angular (standalone components, signals, zoneless), TypeScript strict, Transloco (runtime i18n, translations bundled), Lucide icons, Apache ECharts (tree-shaken line chart for the mood diary, loaded lazily; the feelings petals are plain SVG), Nunito bundled locally via Fontsource. A strict Content Security Policy blocks any outside connection.

Translations live in `src/i18n/en.json` and `src/i18n/nl.json`. English is the default and fallback. On first launch the app follows the device language.

## Deployment

GitHub Actions runs unit tests, the build and the e2e/accessibility tests on every push and pull request. Pushes to `main` deploy to GitHub Pages under `/cgt-app/`. Pages must be set to **Source: GitHub Actions** in the repository settings.

Hash routing (`/#/5g`) keeps deep links working on Pages. Browser data is tied to the site's address, so moving to another host later means restoring from a backup file.

## Versioning

The app follows [Semantic Versioning](https://semver.org/), staying in 0.x for now. `package.json` holds the version, and Instellingen shows it next to the build date and commit.

- Every pull request that changes the app (`src/`, `public/`, build config or dependencies) raises the version: minor for a new feature or tool, patch for a fix (`npm version minor --no-git-tag-version`). It also adds a `## [x.y.z] - date` section to `CHANGELOG.md`. CI fails the pull request when either is missing (`npm run version:check`).
- After a merge to `main` deploys, CI tags the commit `vX.Y.Z` and publishes a GitHub release with the changelog notes.

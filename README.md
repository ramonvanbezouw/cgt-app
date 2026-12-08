# Cogito

A calm, private companion for CBT (CGT) exercises between therapy sessions. Phone first, installable as a PWA, and fully offline.

Everything stays on the device. There is no server, no account and no analytics. The user keeps a backup file themselves. An optional pincode encrypts the stored data and the backup (PBKDF2 + AES-GCM, Web Crypto). If the pincode is forgotten the data cannot be recovered, by design.

## What's in this version

- Thought record (5G-schema): one step per screen for a new record, all five on one page when editing. Drafts save automatically. Includes quick notes (situation and feelings only, finish later).
- The five basic feelings, 0–10, shown as a radar. Every emotion colour is colour-blind checked and paired with its own shape.
- Overview: last 7 days, strongly believed thoughts still to challenge, and records to finish. The app shows what was registered and never draws conclusions for the user.
- Search and neutral filters (situation, behaviour) in the records list.
- Settings: theme (auto/light/dark), language (English/Dutch), pincode with auto-lock, situation labels, backup and restore, an opt-in calendar reminder (.ics), and wiping all data.
- A "Need help?" page that is always reachable.

Challenging a thought and the circle of influence follow in later versions.

## Development

```bash
npm ci
npm start               # dev server on http://localhost:4200
npm test                # unit tests (Vitest)
npm run build
npm run e2e             # Playwright + axe accessibility checks against the production build
```

Stack: Angular (standalone components, signals, zoneless), TypeScript strict, Transloco (runtime i18n, translations bundled), Apache ECharts (tree-shaken radar, loaded lazily), Nunito bundled locally via Fontsource. A strict Content Security Policy blocks any outside connection.

Translations live in `src/i18n/en.json` and `src/i18n/nl.json`. English is the default and fallback. On first launch the app follows the device language.

## Deployment

GitHub Actions runs unit tests, the build and the e2e/accessibility tests on every push and pull request. Pushes to `main` deploy to GitHub Pages under `/cgt-app/`. Pages must be set to **Source: GitHub Actions** in the repository settings.

Hash routing (`/#/5g`) keeps deep links working on Pages. Browser data is tied to the site's address, so moving to another host later means restoring from a backup file.

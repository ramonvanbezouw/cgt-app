# Changelog

All notable changes to this app are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/). While the version is 0.x, a new
feature or tool raises the minor number (0.2.0) and a fix raises the patch (0.1.1).

Every pull request that changes the app raises the version in `package.json`
and adds a section here; CI checks both. After a merge to `main` deploys, CI tags
the commit `vX.Y.Z` and publishes a GitHub release with these notes.

## [0.1.1] - 2026-12-12

### Changed

- Dependencies updated to their latest patch and minor versions: Angular 22.3.3 (CLI and build 22.3.1), Transloco 8.4.1, Playwright 1.66.0, jsdom 31.2.0 and Lucide 1.91.0. No security issues found by `npm audit`.

## [0.1.0] - 2026-12-12

First versioned release. Everything built so far:

### Added

- Overzicht with a new 5G-schema button, mood entry, week strip with mini petals, and one "Verder met" card.
- 5G-schema (thought record), one step per screen, with drafts and "Later afmaken".
- Uitdagen (challenging a thought) with re-rating of belief and feelings.
- Gedragsexperiment (behavioural experiment), nested under the challenge it tests.
- Pijltjestechniek (downward arrow) and positief logboek (positive data log) on the core belief.
- Gedachten cards with the Spoor (trail) per thought and a belief line.
- Dagboek (mood diary) with a day view, and Cirkel (circle of influence) linked to its thought record.
- Session overview for a chosen period.
- Leaf-shaped feeling petals with colour-blind checked emotion colours.
- Settings: steps to show, theme, language, pincode with auto-lock, labels, backup and restore with undo, calendar reminder, install steps, update check, and wiping all data.
- Version number shown in Instellingen, next to the build date and commit.

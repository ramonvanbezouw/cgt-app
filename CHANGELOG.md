# Changelog

All notable changes to this app are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/). While the version is 0.x, a new
feature or tool raises the minor number (0.2.0) and a fix raises the patch (0.1.1).

Every pull request that changes the app raises the version in `package.json`
and adds a section here; CI checks both. After a merge to `main` deploys, CI tags
the commit `vX.Y.Z` and publishes a GitHub release with these notes.

## [0.2.16] - 2026-12-19

### Changed

- Page headers stay at the top while the page scrolls, on every screen: the title, back or close button, info button and, in the step-by-step screens, the step count and progress bar. A thin line under the header appears once content scrolls underneath it. The "new version ready" bar now scrolls away with the page, so it never covers the header.
- In Instellingen, each "Mijn stappen" choice shows its name with the tool icons on a line below it. "+ Kernovertuigingen" no longer runs out of its box on a phone.

## [0.2.15] - 2026-12-19

### Fixed

- Opening the installed app no longer flashes white before the app appears. The page now gets its light or dark colours before anything else loads, also when you picked light or dark yourself in Instellingen (that choice is kept in the browser next to the app's data, nothing else).
- The Android start screen is now plain teal with only the white flower, instead of a teal tile on a dark background. Android always shows this screen while the app starts; this makes the tile blend in. Android picks up the change the next time it refreshes the installed app (can take a day), or right away after reinstalling.

## [0.2.14] - 2026-12-19

### Changed

- Terms checked from a Dutch CGT therapist's point of view. The bottom tabs "Dagboek" and "Cirkel" are now "Stemming" and "Invloed" (same icons; the pages keep "Stemmingsdagboek" and "Cirkel van invloed" as titles). Re-rating in uitdagen and the experiment is now "Opnieuw inschatten", like in the positief logboek. The logboek's titles say "Positief logboek". The last pijltjestechniek step is titled "Kernovertuiging" (the button "Dit is de kern" stays). In uitdagen the questions step is "Uitdaagvragen", the denkfouten "Persoonlijk betrekken" and "Mentaal filter" are "Op jezelf betrekken" and "Negatief filter", and the experiment plan's "Extra" heading is "Voorbereiding".
- The page that shows everything you did with one thought is now called "Verloop" instead of "Spoor", since "spoor" is not a term used in CGT. The link on each Gedachten card says "Bekijk het verloop", and the info sheet and README follow. The install screenshot is retaken.
- The "Vastzetten op overzicht" button now has a pin icon, the same one as on the pinned card on Overzicht. When pinned, "Losmaken" shows a crossed-out pin.

## [0.2.12] - 2026-12-15

### Changed

- Belief questions now say which thought they mean. In the experiment and in uitdagen they ask about "de oorspronkelijke gedachte" (instead of "de gedachte" or "de oude gedachte"), and the page labels follow. In the first experiment step the slider now sits right under the thought it rates, with the helpful thought below it as context. The experiment re-rating step is titled "Opnieuw scoren", like in uitdagen.

## [0.2.11] - 2026-12-15

### Changed

- The welcome screen only mentions that website data can be deleted after 7 days on iPhone, iPad and in Safari, where that rule applies. Other browsers no longer see it.

## [0.2.10] - 2026-12-15

### Changed

- Restoring an encrypted backup now explains, between the label and the field, that it needs the pincode you had when you made the backup, which may differ from your current one.
- The hint for choosing a pincode now sits between the label and the field instead of below it, so it is read before typing and the phone keyboard can't cover it.

## [0.2.9] - 2026-12-15

### Changed

- The install screenshots (Overzicht, Gedachten, Spoor) are retaken from the current app, so they show today's Spoor cards and feeling colours. The README now shows them in light and dark mode.

## [0.2.8] - 2026-12-14

### Fixed

- In the feelings chart, when a feeling got stronger, the earlier petal was hidden inside the current one. It now shows as a clear line in the card colour. Petals are now solid, so the grid rings no longer show through them, current petals have a thin edge in a deeper shade of their own colour, and the before and after scores are joined by a thin drawn arrow with the current score in darker text.

## [0.2.7] - 2026-12-14

### Fixed

- With the keyboard open on the lock screen, the page now shrinks to the space above the keyboard (Android), so it can no longer be scrolled out of view.

## [0.2.6] - 2026-12-14

### Changed

- On the lock screen, the round logo has more space below it, so it no longer sits against the title.

## [0.2.5] - 2026-12-14

### Changed

- The logo on the lock screen is a circle instead of a rounded square.

## [0.2.4] - 2026-12-14

### Changed

- On the overview, the icons beside "Logboek" and "Helpende gedachte" are grey like their labels instead of teal.
- Icons beside page and section headings (Gedachten, Cirkel, Dagboek, Instellingen, help and info sheets) have the same colour as the heading instead of grey.

## [0.2.3] - 2026-12-14

### Changed

- In a thought record, the belief slider under each thought now asks how strongly you believed it at that moment, in the situation itself, instead of how strongly you believe it now. That rating is the starting point that challenging the thought later compares with.

## [0.2.2] - 2026-12-14

### Changed

- On the trail, the thought record card shows the event under a small "Event" label, so the belief below it clearly belongs to the thought, not to the event.

## [0.2.1] - 2026-12-14

### Changed

- The lock screen has more space between "Pincode of wachtwoord" and its input field.

## [0.2.0] - 2026-12-13

### Added

- The trail of a thought splits into two lanes once you have looked at what lies underneath it: on the left the thought itself (record, challenge, experiments), on the right the downward arrow and the positive data log. Thoughts where the same core belief came up are linked under "Also came up under". Without a downward arrow the trail stays one line, as before.

### Changed

- On the trail, each experiment and its outcome share one card, so the prediction and what really happened sit together.
- On the trail, the thought record card opens the record page like every other card, a circle of influence shows only as a small mark on that card, and feelings sit next to the belief at the bottom of a card.
- The feelings chart no longer has marker shapes or a repeated list of scores below it: every petal already carries its name and score. Feelings sliders lose the shapes too; their colours stay.
- The thought record page lists the experiments on a thought oldest first, like the trail, and the strong-feelings note has a little more room above it.

## [0.1.5] - 2026-12-13

### Changed

- The separate first-time intro screens are gone. The first time you start something new with a tool, its info sheet opens by itself instead, over the first step, with a "Beginnen" button and a line saying you can always find it again under the i. Whoever already saw a tool's intro doesn't get the sheet again.
- The circle of influence editor now has the info button too, like the other tools.
- The downward arrow's info sheet always ends with "Komt het te dichtbij?" and a link to the help page, which used to show only under its intro. Its "Zo werkt het hier" text now also says that what you wrote is kept, and that a thought is not a fact, even when it runs deep.

## [0.1.4] - 2026-12-13

### Fixed

- An end-to-end test that failed now and then in CI ("the backup card says when unreadable items are left out") is stable again. It reloaded the page and then looked for the link to Settings, but whether the page was still on the overview or already on Settings depended on timing. It now waits for the Settings page itself. No change in the app.
- Tests that reload the page now first wait until everything the app was saving is stored, the way the app's own writes are ordered in the browser, instead of hoping it was quick enough.

### Tests

- Backups are now tested end to end for every use case: making one (file name, content, the last backup date, also after a reload), encrypted with a pincode, restoring with the right or wrong pincode or calling it off, refusing a file from elsewhere, a cut-off file or a backup with one broken item (nothing half restored), saying no when asked, undoing a restore once (also after a reload, and not after setting a pincode), leaving unreadable items out of the file while keeping them stored, and a full round trip of every kind of work (records, challenges, experiments, downward arrows, positive logs, circles, mood days and labels).
- New unit tests: a backup holds every kind of record the app stores (so a new kind can't be forgotten), unreadable items stay out of it, a plain backup restored on a device with a pincode is stored encrypted, an encrypted backup restores with its own pincode after the pincode changed, and a changed encrypted backup is refused.

## [0.1.3] - 2026-12-13

### Changed

- The short first-time explanation of the thought record, challenging a thought and the circle of influence now only shows when you start something new, like the downward arrow and the experiment already did. Continuing a draft or editing earlier work opens right where you left off; the info button still explains the tool any time.

## [0.1.2] - 2026-12-13

### Changed

- Code review and refactor, no change in what you see: the wizards share one step helper and one first-use intro helper, every delete confirm is built the same way (a line about related items only when there are any), and finding the work on a thought or what hangs off a record lives in one place in the store.

### Fixed

- Going back a step while starting a positive data log now moves focus to the step's heading, like in the other wizards (helps screen readers).

### Tests

- New unit tests for the shared helpers and the store's linking and pin logic; new end-to-end tests for delete confirms with related work (arrow with a log, circle item with a step, thought with work, a whole record) and for stepping back through a wizard.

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

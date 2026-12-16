import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from '@playwright/test';

async function expectAccessible(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(
    results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`),
  ).toEqual([]);
}

async function startApp(page: Page): Promise<void> {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Welcome to Cogito' })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Start' }).click();
  // The welcome screen goes away before "started" is stored; a reload right after must not
  // bring it back.
  await writesStored(page);
}

/**
 * Waits until every write the app has started is stored. IndexedDB runs read-write
 * transactions on the same stores one after another, in the order they were created, so once
 * this empty one completes, all earlier ones have too. The app updates the screen before its
 * write is done, so a check on screen alone doesn't say the data is stored yet.
 */
async function writesStored(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('cogito');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction(['kv', 'records'], 'readwrite');
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => {
            db.close();
            reject(tx.error);
          };
        };
      }),
  );
}

/**
 * Reloads once the app's writes are stored. A reload cuts short any write still under way, as
 * closing the app would, which made tests fail now and then on a slow machine.
 */
async function reloadWhenStored(page: Page): Promise<void> {
  await writesStored(page);
  await page.reload();
}

test.use({ locale: 'en-GB' });

test('writes a thought record step by step', async ({ page }) => {
  await startApp(page);
  await expectAccessible(page);

  await page.getByRole('link', { name: 'New thought record', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();

  await expect(page.getByRole('heading', { name: 'Situation' })).toBeVisible();
  await page
    .getByRole('textbox', { name: 'Situation', exact: true })
    .fill('My manager postponed our meeting');
  await page.getByRole('button', { name: 'work', exact: true }).click();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Next' }).click();

  await page.getByRole('button', { name: 'Add thought' }).click();
  await page
    .getByRole('textbox', { name: 'Thoughts 1' })
    .fill("She thinks my work isn't good enough");
  await page.getByRole('slider', { name: /How strongly/ }).fill('80');
  await page.getByRole('button', { name: 'Next' }).click();

  await expect(page.getByRole('heading', { name: 'Feelings' })).toBeVisible();
  await page.getByRole('slider', { name: /Afraid/ }).fill('9');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Next' }).click();

  await page.getByRole('textbox', { name: 'Behaviour', exact: true }).fill('Went home early');
  await page.getByRole('button', { name: 'avoiding' }).click();
  await page.getByRole('button', { name: 'Next' }).click();

  const finish = page.getByRole('button', { name: 'Finish' });
  await expect(finish).toBeDisabled();
  await page.getByRole('textbox', { name: 'Short term' }).fill('Relieved');
  await finish.click();

  // Summary: radar plus the quiet pointer to help, because a feeling scored 8 or more.
  await expect(page.getByText('My manager postponed our meeting')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Need help?' }).first()).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Overview' }).click();
  await expect(page.getByText('1 record', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('link', { name: "She thinks my work isn't good enough" }),
  ).toBeVisible();
});

test('finishing later ends up under "To finish" and survives a reload', async ({ page }) => {
  await startApp(page);
  await page.getByRole('link', { name: 'New thought record', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
  await page.getByRole('textbox', { name: 'Situation', exact: true }).fill('Argument at dinner');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('slider', { name: /Angry/ }).fill('6');
  await page.getByRole('button', { name: 'Finish later' }).click();
  await expect(page.getByText(/This record isn.t finished yet/)).toBeVisible();

  await reloadWhenStored(page);
  await page.getByRole('link', { name: 'Thoughts', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Argument at dinner' })).toBeVisible();
});

test('settings, help page and pincode lock', async ({ page }) => {
  await startApp(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await expectAccessible(page);

  await page.getByRole('button', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Need help?' }).click();
  await expect(page.getByText('Talk to someone you know and trust.')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Back' }).click();

  await page.getByRole('button', { name: 'Set pincode' }).click();
  await page.getByLabel('New pincode or password').fill('2468');
  await page.getByLabel('Repeat').fill('2468');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('This app is protected with a pincode.')).toBeVisible();

  // A refresh within the auto-lock time stays unlocked.
  await reloadWhenStored(page);
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();

  // A new tab (no sessionStorage) starts locked.
  await page.evaluate(() => sessionStorage.clear());
  await reloadWhenStored(page);
  await expect(page.getByRole('heading', { name: 'Cogito is locked' })).toBeVisible();
  await expectAccessible(page);
  // Only the lock screen lets the keyboard shrink the page.
  const viewport = page.locator('meta[name="viewport"]');
  await expect(viewport).toHaveAttribute('content', /interactive-widget=resizes-content/);
  await page.getByLabel('Pincode or password').fill('0000');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByText("That's not right. Try again.")).toBeVisible();
  await page.getByLabel('Pincode or password').fill('2468');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await expect(viewport).not.toHaveAttribute('content', /interactive-widget/);
  await reloadWhenStored(page);
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();

  // After an update that still locks (auto-lock time passed), the lock screen says so.
  await page.evaluate(() => {
    sessionStorage.removeItem('cogito.keptPad');
    sessionStorage.setItem('cogito.updated', '1');
  });
  await reloadWhenStored(page);
  await expect(page.getByText('This app has just been updated.', { exact: false })).toBeVisible();
  await expectAccessible(page);
});

test('challenges a thought and pins the helpful thought', async ({ page }) => {
  await startApp(page);
  await page.getByRole('link', { name: 'New thought record', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
  await page.getByRole('textbox', { name: 'Situation', exact: true }).fill('Presentation at work');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Add thought' }).click();
  await page
    .getByRole('textbox', { name: 'Thoughts 1' })
    .fill('Everyone will see I am incompetent');
  await page.getByRole('slider', { name: /How strongly/ }).fill('90');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('slider', { name: /Afraid/ }).fill('8');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('textbox', { name: 'Short term' }).fill('Stayed up late preparing');
  await page.getByRole('button', { name: 'Finish' }).click();

  // Start from the record itself.
  await page.getByRole('link', { name: 'Challenge: Everyone will see I am incompetent' }).click();
  await expect(page.getByRole('heading', { name: 'Challenging a thought' })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();

  await expect(page.getByText('Back then you believed it 90%.')).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();

  const next = page.getByRole('button', { name: 'Next' });
  await expect(next).toBeDisabled();
  await page.getByRole('button', { name: 'What facts go against this thought?' }).click();
  await page
    .getByRole('textbox', { name: /What facts go against/ })
    .fill('My last presentation went fine');
  await page.getByRole('button', { name: /good friend/ }).click();
  await page.getByRole('textbox', { name: /good friend/ }).fill('Nobody expects perfection');
  await expectAccessible(page);
  await next.click();

  await page.getByRole('button', { name: /Fortune telling/ }).click();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Next' }).click();

  await page
    .getByRole('textbox', { name: 'Helpful thought' })
    .fill('I am prepared and can handle a mistake');
  await page.getByRole('button', { name: 'Next' }).click();

  await page.getByRole('slider', { name: /original thought now/ }).fill('40');
  await page.getByRole('slider', { name: /helpful thought/ }).fill('70');
  await page.getByRole('slider', { name: /Afraid/ }).fill('4');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Finish' }).click();

  await expect(
    page.getByRole('heading', { name: 'Challenge', exact: true, level: 1 }),
  ).toBeVisible();
  await expect(page.getByText('I am prepared and can handle a mistake')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Pin to overview' }).click();

  // The overview shows the pinned thought and one card to continue with, no backlog.
  await page.getByRole('link', { name: 'Overview' }).click();
  await expect(page.getByText('I am prepared and can handle a mistake')).toBeVisible();
  const continueCard = page.getByRole('region', { name: 'Continue with' });
  await expect(continueCard.getByText('Belief now 40%')).toBeVisible();
  await expect(continueCard.getByText('Next: Experiment')).toBeVisible();
  await expectAccessible(page);

  // The pinned card opens the challenge; back from there leads to the thought's trail.
  await page.getByRole('link', { name: /I am prepared and can handle a mistake/ }).click();
  await expect(page.getByRole('button', { name: 'Unpin' })).toBeVisible();
  await page.getByRole('link', { name: 'Back' }).click();
  await expect(
    page.getByRole('heading', { name: 'Everyone will see I am incompetent', level: 1 }),
  ).toBeVisible();

  // The original scores are now locked.
  await page.getByRole('link', { name: 'Thoughts', exact: true }).click();
  await page.getByRole('link', { name: 'Trail: Everyone will see I am incompetent' }).click();
  await page.getByRole('link', { name: 'Thought record' }).click();
  await expect(page.getByText('The original scores are locked')).toBeVisible();

  // The trail offers to test the old thought with an experiment.
  await page.getByRole('link', { name: 'Thoughts', exact: true }).click();
  await page.getByRole('link', { name: 'Trail: Everyone will see I am incompetent' }).click();
  await page.getByRole('link', { name: 'Test this thought' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
  await expect(page.getByText('Everyone will see I am incompetent')).toBeVisible();
  // Belief starts where the challenge left it.
  await expect(page.getByRole('slider', { name: /How strongly/ })).toHaveValue('40');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('textbox', { name: 'Prediction' }).fill('I lose my words');
  await page
    .getByRole('textbox', { name: 'How will you notice whether it comes true?' })
    .fill('I notice if I stop talking');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('textbox', { name: 'What, when and where' }).fill('Monday stand-up');
  await page.getByRole('button', { name: 'Save plan' }).click();

  // The experiment shows on the trail of the thought it tests, without a tab of its own.
  await expect(page.getByRole('navigation').getByRole('link')).toHaveCount(4);
  await page.getByRole('link', { name: 'Thoughts', exact: true }).click();
  const trailLink = page.getByRole('link', { name: 'Trail: Everyone will see I am incompetent' });
  await expect(trailLink).toBeVisible();
  await expect(page.getByText('Belief 90% → 40%', { exact: false }).first()).toBeVisible();
  await expect(page.getByText(/Experiment: done, Outcome: not yet/)).toBeAttached();
  await expectAccessible(page);

  // The trail shows each step, the record folded away until opened.
  await trailLink.click();
  await expect(
    page.getByRole('heading', { name: 'Everyone will see I am incompetent' }),
  ).toBeVisible();
  await expect(page.getByText('Prediction: I lose my words')).toBeVisible();
  await expect(page.getByText('Not filled in yet')).toBeVisible();
  await expectAccessible(page);
  // The record card opens the record itself, like every other card on the trail.
  await page.getByRole('link', { name: 'Thought record' }).click();
  await expect(page.getByText('Stayed up late preparing')).toBeVisible();
});

test('makes a circle of influence from a record, with a step to tick off', async ({ page }) => {
  await startApp(page);
  await page.getByRole('link', { name: 'New thought record', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
  await page.getByRole('textbox', { name: 'Situation', exact: true }).fill('Presentation at work');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Finish later' }).click();

  await page.getByRole('link', { name: 'Make a circle' }).click();
  await expect(page.getByRole('heading', { name: 'The circle of influence' })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();

  await expect(page.getByRole('heading', { name: 'Presentation at work' })).toBeVisible();
  const item = page.getByRole('textbox', { name: 'What plays a part?' });
  const control = page.getByRole('button', { name: /^Control/ });
  await expect(control).toBeDisabled();
  await item.fill('Finish my slides');
  await control.click();
  await item.fill('How the audience reacts');
  await page.getByRole('button', { name: /^Influence/ }).click();
  await expect(
    page.getByRole('img', { name: '1 control · 1 influence · 0 no influence' }),
  ).toBeVisible();
  await expectAccessible(page);

  // That was the wrong ring: move it.
  await page.getByRole('button', { name: 'Move: How the audience reacts' }).click();
  const sheet = page.getByRole('dialog', { name: 'How the audience reacts' });
  await sheet.getByRole('button', { name: /^No influence/ }).click();
  await expectAccessible(page);
  await sheet.getByRole('button', { name: 'Done' }).click();
  await expect(
    page.getByRole('img', { name: '1 control · 0 influence · 1 no influence' }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByRole('heading', { name: 'What will you do?' })).toBeVisible();
  await page.getByRole('button', { name: 'Finish my slides' }).click();
  await page
    .getByRole('textbox', { name: /What will you do\?: Finish my slides/ })
    .fill('Tonight after dinner');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Finish', exact: true }).click();

  const tick = page.getByRole('button', { name: 'Done: Tonight after dinner' });
  await expect(tick).toHaveAttribute('aria-pressed', 'false');
  await tick.click();
  await expect(tick).toHaveAttribute('aria-pressed', 'true');
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Circle', exact: true }).click();
  await expect(page.getByText('1 of 1 steps done')).toBeVisible();
  await expect(page.getByText('from record')).toBeVisible();
  // The circle links back to the record it came from.
  await page.getByRole('link', { name: /Presentation at work/ }).click();
  await page.getByRole('link', { name: /From your thought record/ }).click();
  await expect(page).toHaveURL(/\/5g\//);
  await expect(page.getByText('1 control · 0 influence · 1 no influence')).toBeVisible();
  await page.getByRole('link', { name: 'Thoughts', exact: true }).click();
  await page.getByRole('link', { name: /Presentation at work/ }).click();
  await expect(page.getByText('1 control · 0 influence · 1 no influence')).toBeVisible();
});

test('record filters only offer labels that are in use', async ({ page }) => {
  await startApp(page);
  await page.getByRole('link', { name: 'New thought record', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
  await page.getByRole('textbox', { name: 'Situation', exact: true }).fill('Call with my sister');
  await page.getByRole('button', { name: 'family', exact: true }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Finish later' }).click();

  await page.getByRole('link', { name: 'Thoughts', exact: true }).click();
  await expect(page.getByRole('button', { name: 'family', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'work', exact: true })).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Behaviour' })).toHaveCount(0);
  await expectAccessible(page);
});

test('settings shows the version and can check for updates', async ({ page }) => {
  await startApp(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByText(/Version \d+\.\d+\.\d+ \(.+\)/)).toBeVisible();
  await page.getByRole('button', { name: 'Check for updates' }).click();
  // Served locally there is never a newer version; the result depends on the worker state.
  await expect(
    page.getByText(
      /You have the latest version\.|Couldn't check\. Are you online\?|Updates can't be checked in this browser\./,
    ),
  ).toBeVisible();
  await expectAccessible(page);
});

test('behaviour labels can be renamed and added', async ({ page }) => {
  await startApp(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  const behaviour = page.getByRole('region', { name: 'Behaviour' });
  await behaviour.getByRole('textbox', { name: 'Rename: avoiding' }).fill('withdrawing');
  await behaviour.getByRole('textbox', { name: 'Rename: avoiding' }).press('Enter');
  await behaviour.getByPlaceholder('New behaviour').fill('scrolling');
  await behaviour.getByRole('button', { name: 'Add' }).click();
  await expect(behaviour.getByRole('textbox', { name: 'Rename: scrolling' })).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Overview' }).click();
  await page.getByRole('link', { name: 'New thought record', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
  await page.getByRole('textbox', { name: 'Situation', exact: true }).fill('Evening at home');
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Next' }).click();
  await page.getByPlaceholder('New behaviour').fill('calling a friend');
  await page.getByRole('button', { name: 'Add' }).click();
  await expect(page.getByRole('button', { name: 'calling a friend' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: 'withdrawing' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'scrolling' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'avoiding' })).toHaveCount(0);
});

test('session overview shows the period one item per screen', async ({ page }) => {
  await startApp(page);
  await page.getByRole('link', { name: 'New thought record', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
  await page.getByRole('textbox', { name: 'Situation', exact: true }).fill('Meeting ran late');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Finish later' }).click();

  await page.getByRole('link', { name: 'Overview' }).click();
  await page.getByRole('link', { name: 'Session overview' }).click();
  await expect(page.getByRole('heading', { name: 'Session overview' })).toBeVisible();
  await expect(page.getByText('1 item in this period')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: '30 days', exact: true }).click();
  await page.getByRole('button', { name: 'Show' }).click();

  await expect(page.getByRole('listitem').filter({ hasText: 'thought record' })).toHaveText(
    '1 thought record (1 still to finish)',
  );
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByRole('heading', { name: '1 of 1' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Meeting ran late' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled();
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Close' }).click();
  await expect(page.getByRole('link', { name: 'Session overview' })).toBeVisible();
});

test('scores the mood of today, with an area and a note', async ({ page }) => {
  await startApp(page);
  await page.getByRole('link', { name: "Today's mood" }).click();
  await expect(page.getByRole('heading', { name: 'Mood diary' })).toBeVisible();
  await page.getByRole('slider', { name: /How is your mood/ }).fill('3');
  await page.getByText('Per area and a note').click();
  await page.getByRole('button', { name: 'work', exact: true }).click();
  await page.getByRole('slider', { name: /work/ }).fill('2');
  await page.getByRole('textbox', { name: 'Note' }).fill('Long day');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Save' }).click();

  await page.getByRole('link', { name: 'Overview' }).click();
  await expect(page.getByRole('link', { name: "Today's mood" })).toContainText('3/10');
  await expect(page.getByRole('list').getByText(/mood 3$/)).toBeAttached();

  // Re-opening the day starts at the earlier score.
  await page.getByRole('link', { name: 'Diary', exact: true }).click();
  await expect(page.getByRole('slider', { name: /How is your mood/ })).toHaveValue('3');
  await page.getByRole('button', { name: 'work', exact: true }).last().click();
  await expectAccessible(page);
});

test('a day in the week strip opens that day', async ({ page }) => {
  await startApp(page);
  await page.getByRole('link', { name: 'New thought record', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
  await page
    .getByRole('textbox', { name: 'Situation', exact: true })
    .fill('Lunch with a colleague');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Finish later' }).click();
  await page.getByRole('link', { name: 'Overview' }).click();

  await page.locator('.week li.today a').click();
  await expect(page.getByRole('link', { name: /Lunch with a colleague/ })).toBeVisible();
  await expect(page.getByText('No mood score for this day.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Next day' })).toHaveCount(0);
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Previous day' }).click();
  await expect(page.getByText('Nothing else was recorded on this day.')).toBeVisible();
});

test('plans an experiment, fills in the outcome and keeps the lesson', async ({ page }) => {
  await startApp(page);
  await page.getByRole('link', { name: 'Thoughts', exact: true }).click();
  await page.getByRole('link', { name: 'An experiment without a record' }).click();

  await expect(page.getByRole('heading', { name: 'A behavioural experiment' })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();

  await expect(page.getByRole('heading', { name: 'Which thought are you testing?' })).toBeVisible();
  await page
    .getByRole('textbox', { name: 'Thought' })
    .fill('If I speak up, they think it is stupid');
  await page
    .getByRole('slider', { name: 'How strongly do you believe this thought now?' })
    .fill('80');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Next' }).click();

  await page.getByRole('textbox', { name: 'Prediction' }).fill('Someone laughs');
  await page
    .getByRole('textbox', { name: 'How will you notice whether it comes true?' })
    .fill('I watch how they react');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Next' }).click();

  await page.getByRole('textbox', { name: 'What, when and where' }).fill('Thursday meeting');
  await page
    .getByRole('textbox', { name: 'Which safety behaviour will you drop?' })
    .fill('Reading from paper');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Save plan' }).click();

  await expect(page.getByRole('heading', { name: 'Experiment', exact: true })).toBeVisible();
  await expectAccessible(page);

  // The overview offers it as the one thing to continue with.
  await page.getByRole('link', { name: 'Overview' }).click();
  await expect(page.getByText('Next: Outcome')).toBeVisible();
  await page.getByRole('link', { name: 'If I speak up, they think it is stupid' }).click();
  await page.getByRole('link', { name: 'Fill in the outcome' }).click();

  await expect(page.getByRole('heading', { name: 'What happened?' })).toBeVisible();
  await page.getByRole('textbox', { name: 'What happened' }).fill('One colleague asked a question');
  await page.getByRole('button', { name: 'Next' }).click();

  await page.getByRole('button', { name: 'No', exact: true }).click();
  await page
    .getByRole('textbox', { name: 'What do I learn from this?' })
    .fill('People react less negatively than I expect');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Next' }).click();

  // Re-rating starts at the belief from before.
  const slider = page.getByRole('slider', {
    name: 'How strongly do you believe the original thought now?',
  });
  await expect(slider).toHaveValue('80');
  await slider.fill('45');
  await page.getByRole('checkbox', { name: 'Keep what I learned in My helpful thoughts' }).check();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Finish' }).click();

  await expect(page.getByText('People react less negatively than I expect')).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Thoughts', exact: true }).click();
  await expect(
    page.getByRole('link', { name: /People react less negatively than I expect/ }),
  ).toBeVisible();
});

test('locking right after typing keeps the last words of a draft', async ({ page }) => {
  await startApp(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Set pincode' }).click();
  await page.getByLabel('New pincode or password').fill('2468');
  await page.getByLabel('Repeat').fill('2468');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('This app is protected with a pincode.')).toBeVisible();
  await page.getByRole('button', { name: 'Immediately' }).click();
  await page.goto('./#/');

  await page.getByRole('link', { name: 'New thought record', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
  await page.getByRole('textbox', { name: 'Situation', exact: true }).fill('Typed just before');
  // Switch away at once, before the autosave delay has passed.
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByRole('heading', { name: 'Cogito is locked' })).toBeVisible();

  await reloadWhenStored(page);
  await page.getByLabel('Pincode or password').fill('2468');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await page.goto('./#/5g');
  await expect(page.getByText('Typed just before')).toBeVisible();
});

test('locking right after typing keeps the last words of an experiment draft', async ({ page }) => {
  await startApp(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Set pincode' }).click();
  await page.getByLabel('New pincode or password').fill('2468');
  await page.getByLabel('Repeat').fill('2468');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('This app is protected with a pincode.')).toBeVisible();
  await page.getByRole('button', { name: 'Immediately' }).click();
  await page.goto('./#/');

  await page.getByRole('link', { name: 'Thoughts', exact: true }).click();
  await page.getByRole('link', { name: 'An experiment without a record' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
  await page.getByRole('textbox', { name: 'Thought' }).fill('Typed just before locking');
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByRole('heading', { name: 'Cogito is locked' })).toBeVisible();

  await reloadWhenStored(page);
  await page.getByLabel('Pincode or password').fill('2468');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await page.goto('./#/thoughts');
  await expect(page.getByText('Typed just before locking')).toBeVisible();
});

test('lets go of the data, draft saved, when a newer version opens in another tab', async ({
  page,
  context,
}) => {
  await startApp(page);
  await page.getByRole('link', { name: 'New thought record', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
  await page
    .getByRole('textbox', { name: 'Situation', exact: true })
    .fill('Typed before the upgrade');

  // Another tab opens the database at a higher version, as a newer app would.
  const other = await context.newPage();
  await other.goto('./favicon.svg');
  const saved = await other.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const req = indexedDB.open('cogito', 2);
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const get = req.result.transaction('records').objectStore('records').getAll();
          get.onsuccess = () => {
            req.result.close();
            resolve(JSON.stringify(get.result));
          };
        };
      }),
  );
  expect(saved).toContain('Typed before the upgrade');

  await expect(
    page.getByRole('heading', { name: 'Cogito was updated in another window' }),
  ).toBeVisible();
  await expectAccessible(page);

  // This copy is now older than the data, so it says so instead of starting. It let go of the
  // database already, so it has no writes left to wait for.
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Your data is from a newer version' }),
  ).toBeVisible();
});

test('offers a dismissible hint to add the app to the home screen', async ({ page }) => {
  await startApp(page);
  const hint = page.getByRole('complementary', { name: 'Add Cogito to your home screen' });
  await expect(hint).toBeVisible();
  await expect(hint.getByText(/Open the browser menu/)).toBeVisible();
  await expectAccessible(page);

  // When the browser offers its own install prompt, the hint gets an Install button.
  await page.evaluate(() => {
    const e = new Event('beforeinstallprompt', { cancelable: true });
    Object.assign(e, { prompt: () => Promise.resolve(), userChoice: new Promise(() => {}) });
    window.dispatchEvent(e);
  });
  await expect(hint.getByRole('button', { name: 'Install' })).toBeVisible();

  await hint.getByRole('button', { name: "Don't show again" }).click();
  await expect(hint).toBeHidden();
  await reloadWhenStored(page);
  await expect(page.getByRole('link', { name: 'New thought record', exact: true })).toBeVisible();
  await expect(hint).toBeHidden();

  // Settings keeps the steps for as long as the app runs in a browser tab.
  await page.getByRole('link', { name: 'Settings' }).click();
  const section = page.getByRole('region', { name: 'Add Cogito to your home screen' });
  await expect(section.getByText(/Open the browser menu/)).toBeVisible();
  await expect(section.getByRole('button', { name: "Don't show again" })).toHaveCount(0);
  await expectAccessible(page);
});

test('my steps: recording only offers no challenge or experiment', async ({ page }) => {
  await startApp(page);
  await page.getByRole('link', { name: 'New thought record', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
  await page.getByRole('textbox', { name: 'Situation', exact: true }).fill('Meeting');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Add thought' }).click();
  await page.getByRole('textbox', { name: 'Thoughts 1' }).fill('They find me boring');
  await page.getByRole('slider', { name: /How strongly/ }).fill('80');
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('textbox', { name: 'Short term' }).fill('Relief');
  await page.getByRole('button', { name: 'Finish' }).click();

  await page.getByRole('link', { name: 'Overview' }).click();
  await expect(page.getByText('Next: Challenge')).toBeVisible();

  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('radio', { name: 'Recording' }).check();
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Overview' }).click();
  await expect(page.getByRole('region', { name: 'Continue with' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Thoughts', exact: true }).click();
  await page.getByRole('link', { name: 'Trail: They find me boring' }).click();
  await expect(page.getByRole('link', { name: 'Challenge this thought' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Test this thought' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Look at what lies underneath' })).toHaveCount(0);
});

test('goes down a thought layer by layer to what lies underneath', async ({ page }) => {
  await startApp(page);
  await page.getByRole('link', { name: 'New thought record', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
  await page.getByRole('textbox', { name: 'Situation', exact: true }).fill('Presentation');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Add thought' }).click();
  await page.getByRole('textbox', { name: 'Thoughts 1' }).fill('I will mess it up');
  await page.getByRole('button', { name: 'Finish later' }).click();

  await page.getByRole('link', { name: 'Thoughts', exact: true }).click();
  await page.getByRole('link', { name: 'Trail: I will mess it up' }).click();
  await page.getByRole('link', { name: 'Look at what lies underneath' }).click();

  await expect(page.getByRole('heading', { name: 'The downward arrow' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Need help?' })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();

  await expect(page.getByText('Layer 1', { exact: true })).toBeVisible();
  const another = page.getByRole('button', { name: 'Another layer' });
  const core = page.getByRole('button', { name: 'This is the core' });
  await expect(another).toBeDisabled();
  await expect(core).toBeDisabled();
  await page
    .getByRole('textbox', { name: 'Your answer, layer 1' })
    .fill('They think I can’t do my job');
  await expectAccessible(page);
  await another.click();
  await page.getByRole('textbox', { name: 'Your answer, layer 2' }).fill('I am not good enough');
  // Stepping back keeps what was written below.
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('textbox', { name: 'Your answer, layer 1' })).toHaveValue(
    'They think I can’t do my job',
  );
  await another.click();
  await expect(page.getByRole('textbox', { name: 'Your answer, layer 2' })).toHaveValue(
    'I am not good enough',
  );
  await core.click();

  await expect(page.getByRole('heading', { name: 'What lies underneath' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'What lies underneath' })).toHaveValue(
    'I am not good enough',
  );
  await page.getByRole('slider', { name: /How much do you believe this now/ }).fill('85');
  await expect(page.getByRole('link', { name: 'Need help?' })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Save' }).click();

  await expect(page.getByRole('heading', { name: 'Downward arrow' })).toBeVisible();
  await expect(page.getByText('Belief 85%')).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Back' }).click();
  await expect(page.getByRole('link', { name: 'Downward arrow' })).toBeVisible();
  await expect(page.getByText('I am not good enough')).toBeVisible();
  // With an arrow, the trail splits into two lanes: the thought, and what lies under it.
  await expect(page.getByRole('region', { name: 'The thought' })).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'What lies underneath' }).getByRole('link', {
      name: 'Downward arrow',
    }),
  ).toBeVisible();
  await expectAccessible(page);
  // Core beliefs are the last of My steps: one step back hides the start, not what was made.
  await page.getByRole('link', { name: 'Overview' }).click();
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('radio', { name: '+ Experiments' }).check();
  await page.getByRole('link', { name: 'Thoughts', exact: true }).click();
  await page.getByRole('link', { name: 'Trail: I will mess it up' }).click();
  await expect(page.getByRole('link', { name: 'Downward arrow' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Look at what lies underneath' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Test this thought' })).toBeVisible();
});

test('work on a removed thought or a deleted record stays findable after a restore', async ({
  page,
}) => {
  const at = '2026-12-01T09:00:00.000Z';
  const emotions = { ashamed: 0, afraid: 7, sad: 0, angry: 0, happy: 0 };
  // A record whose first thought was removed after an experiment and a downward arrow were made
  // from it, plus an arrow whose record no longer exists at all.
  const data = {
    entries: [
      {
        id: 'e1',
        occurredAt: at,
        createdAt: at,
        updatedAt: at,
        event: 'Team meeting',
        situationTags: ['work'],
        thoughts: [{ id: 't2', text: 'I always say the wrong thing', belief: 60 }],
        emotions,
        behaviour: '',
        behaviourTags: [],
        consequenceShort: 'Quiet',
        consequenceLong: '',
        incomplete: false,
        scoresLocked: false,
      },
    ],
    experiments: [
      {
        id: 'x1',
        entryId: 'e1',
        thoughtId: 't1',
        challengeId: null,
        thought: 'They think I am boring',
        beliefBefore: 80,
        prediction: 'Nobody reacts',
        notice: 'I watch their faces',
        predictionBelief: 70,
        plan: 'Tell one story at lunch',
        safetyBehaviour: '',
        obstacles: '',
        alternative: '',
        outcome: 'Two people asked questions',
        result: 'no',
        lesson: 'People are more interested than I think',
        beliefAfter: 40,
        savedAsHelpful: false,
        pinnedAt: null,
        stage: 'done',
        createdAt: '2026-12-02T09:00:00.000Z',
        updatedAt: '2026-12-03T09:00:00.000Z',
        doneAt: '2026-12-03T09:00:00.000Z',
      },
    ],
    arrows: [
      {
        id: 'a1',
        entryId: 'e1',
        thoughtId: 't1',
        thought: 'They think I am boring',
        layers: ['Then they would rather not have me around'],
        core: 'I am not enough',
        coreBelief: 70,
        createdAt: '2026-12-04T09:00:00.000Z',
        updatedAt: '2026-12-04T09:00:00.000Z',
        doneAt: '2026-12-04T09:00:00.000Z',
        incomplete: false,
      },
      {
        id: 'a2',
        entryId: 'gone',
        thoughtId: 'tg',
        thought: 'I will fail the exam',
        layers: [],
        core: 'I am stupid',
        coreBelief: 50,
        createdAt: '2026-11-20T09:00:00.000Z',
        updatedAt: '2026-11-20T09:00:00.000Z',
        doneAt: '2026-11-20T09:00:00.000Z',
        incomplete: false,
      },
    ],
    tags: ['work'],
  };
  const file = { app: 'cogito', format: 1, exportedAt: at, encrypted: false, data };

  await startApp(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.locator('input[type=file]').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await page.getByRole('dialog').getByRole('button', { name: 'Restore backup' }).click();
  await expect(page.getByText('Backup restored.')).toBeVisible();

  await page.getByRole('link', { name: 'Thoughts', exact: true }).click();
  await expect(page.getByRole('link', { name: /They think I am boring/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /I will fail the exam/ })).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('link', { name: /They think I am boring/ }).click();
  await expect(page.getByRole('heading', { name: 'They think I am boring' })).toBeVisible();
  await expect(page.getByText('I am not enough')).toBeVisible();
  await expect(page.getByText('Two people asked questions')).toBeVisible();
  // The thought is no longer in the record, so challenging it is not offered.
  await expect(page.getByRole('link', { name: 'Challenge this thought' })).toHaveCount(0);
  await expectAccessible(page);

  // Deleting the record names exactly what goes along (the arrow) and what stays.
  await page.goto('./#/5g/e1');
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(
    page.getByText(
      'Delete this record? This also deletes: 1 downward arrow. This cannot be undone. 1 experiment is kept, apart from this record.',
    ),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();

  // Removing a label in use asks first, and says records keep it.
  await page.goto('./#/settings');
  await page.getByRole('button', { name: 'Remove: work' }).click();
  await expect(
    page.getByText(
      "Remove the label 'work' from the list? Records and days that already use it keep it.",
    ),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();

  // An old link to something that is gone says so instead of showing an empty page.
  await page.goto('./#/5g/gone');
  await expect(page.getByText('This no longer exists.')).toBeVisible();
  await page.goto('./#/challenge/experiment/nope');
  await expect(page.getByText('This no longer exists.')).toBeVisible();
});

test('starts a positive data log from a core belief, writes in it and closes it', async ({
  page,
}) => {
  const at = '2026-12-01T09:00:00.000Z';
  const data = {
    entries: [
      {
        id: 'e1',
        occurredAt: at,
        createdAt: at,
        updatedAt: at,
        event: 'Presentation at work',
        situationTags: [],
        thoughts: [{ id: 't1', text: 'I will mess it up', belief: 80 }],
        emotions: { ashamed: 0, afraid: 7, sad: 0, angry: 0, happy: 0 },
        behaviour: '',
        behaviourTags: [],
        consequenceShort: '',
        consequenceLong: '',
        incomplete: false,
        scoresLocked: false,
      },
    ],
    arrows: [
      {
        id: 'a1',
        entryId: 'e1',
        thoughtId: 't1',
        thought: 'I will mess it up',
        layers: ['Everyone will see it'],
        core: 'I am not good enough',
        coreBelief: 85,
        createdAt: at,
        updatedAt: at,
        doneAt: at,
        incomplete: false,
      },
    ],
    tags: [],
  };
  const file = { app: 'cogito', format: 1, exportedAt: at, encrypted: false, data };

  await startApp(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.locator('input[type=file]').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await page.getByRole('dialog').getByRole('button', { name: 'Restore backup' }).click();
  await expect(page.getByText('Backup restored.')).toBeVisible();

  await page.goto('./#/thoughts/e1/t1');
  await page.getByRole('link', { name: 'Start a log' }).click();

  // Nothing to join yet, so it starts at the new belief.
  await expect(page.getByText('Step 1 of 2')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'What would you like to believe instead?' }),
  ).toBeVisible();
  const next = page.getByRole('button', { name: 'Next' });
  await expect(next).toBeDisabled();
  await page.getByRole('textbox', { name: 'New belief' }).fill('I am okay in many ways');
  await expectAccessible(page);

  // Closing halfway keeps what was typed; starting again picks it up.
  await page.waitForTimeout(600);
  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('link', { name: 'Start a log' }).click();
  await expect(page.getByRole('textbox', { name: 'New belief' })).toHaveValue(
    'I am okay in many ways',
  );
  await expect(page.getByRole('link', { name: 'Need help?' })).toBeVisible();
  await next.click();

  // The old belief starts at the score from the downward arrow.
  await expect(page.getByRole('slider', { name: /Old belief/ })).toHaveValue('85');
  await page.getByRole('slider', { name: /New belief/ }).fill('20');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Start the log' }).click();

  await expect(page.getByRole('heading', { name: 'I am okay in many ways' })).toBeVisible();
  await expect(page.getByText('Nothing written down yet.')).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Write something down' }).click();
  await page
    .getByRole('textbox', { name: 'What you noticed, 1' })
    .fill('My sister asked my advice');
  await page.getByRole('button', { name: 'Another one' }).click();
  await page.getByRole('textbox', { name: 'What you noticed, 2' }).fill('Fixed a mistake calmly');
  await page.getByRole('button', { name: 'Another one' }).click();
  await expect(page.getByRole('button', { name: 'Another one' })).toHaveCount(0);
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('My sister asked my advice')).toBeVisible();
  await expect(page.getByText('Fixed a mistake calmly')).toBeVisible();

  await page.getByRole('link', { name: 'Rate again' }).click();
  await expect(page.getByRole('slider', { name: /New belief/ })).toHaveValue('20');
  await page.getByRole('slider', { name: /New belief/ }).fill('35');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Rated again: old 85%, new 35%')).toBeVisible();

  // The Spoor shows the log as a step, without percentages; the overview shows it quietly.
  await page.goto('./#/thoughts/e1/t1');
  const step = page.getByRole('region', { name: 'Log' });
  await expect(step.getByText('I am okay in many ways')).toBeVisible();
  await expect(step.getByText('%')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Start a log' })).toHaveCount(0);
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Overview' }).click();
  await expect(page.getByRole('link', { name: 'I am okay in many ways' })).toBeVisible();

  await page.getByRole('link', { name: 'I am okay in many ways' }).click();
  await page.getByRole('button', { name: 'Close log' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Close log' }).click();
  await expect(page.getByText(/Closed on/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Write something down' })).toHaveCount(0);

  // Deleting the arrow keeps the log, and says so.
  await page.goto('./#/arrow/a1');
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText(/The log you started from it is kept\./)).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
});

test('the backup card says when unreadable items are left out of a backup, and leaves them out', async ({
  page,
}) => {
  await startApp(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await pickBackup(page, backupWith('Book club', 'Nobody listens to me'));
  await expect(page.getByText('Backup restored.')).toBeVisible();
  await expect(page.getByText('They are not in a backup.')).toHaveCount(0);
  // A damaged record, as an older or broken copy could leave behind.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('cogito');
        req.onsuccess = () => {
          const tx = req.result.transaction('records', 'readwrite');
          tx.objectStore('records').put({ id: 'broken' }, 'entry:broken');
          tx.oncomplete = () => {
            req.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
  await reloadWhenStored(page);
  // A reload stays on the page it was on. (Waiting for a link to Settings here failed now and
  // then: it depended on whether the address had changed to Settings before the reload.)
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
  const notice = page.getByText('They are not in a backup.');
  await expect(notice).toBeVisible();
  await expect(notice).toContainText('1 item(s) skipped');
  await expectAccessible(page);

  // The backup has everything else, and not the damaged record.
  const made = await makeBackup(page);
  expect(made.text.toString()).not.toContain('broken');
  const data = JSON.parse(made.text.toString()).data;
  expect(data.entries.map((e: { id: string }) => e.id)).toEqual(['e1']);
  expect(data.entries[0].thoughts[0].text).toBe('Nobody listens to me');
  // The damaged record is still kept as it is, and still named.
  await expect(notice).toContainText('1 item(s) skipped');
});

test('says so when setting a pincode fails, and nothing changes', async ({ page }) => {
  await startApp(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Set pincode' }).click();
  await page.getByLabel('New pincode or password').fill('2468');
  await page.getByLabel('Repeat').fill('2468');
  // Make the key derivation fail, as a browser out of memory or storage might.
  await page.evaluate(() => {
    crypto.subtle.deriveBits = () => Promise.reject(new Error('failed'));
  });
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText("That didn't work; nothing has changed.")).toBeVisible();
  await expect(page.getByText('This app is protected with a pincode.')).toHaveCount(0);
  await expectAccessible(page);
});

test('the info button explains a tool and closes again', async ({ page }) => {
  await startApp(page);
  await page.getByRole('link', { name: 'New thought record', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();

  await page.getByRole('button', { name: 'About The thought record' }).click();
  const sheet = page.getByRole('dialog', { name: 'The thought record' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('heading', { name: 'Why does it help?' })).toBeVisible();
  await expectAccessible(page);

  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Situation' })).toBeVisible();
});

/** A backup file with one finished record, as the app writes it. */
function backupWith(event: string, thought: string): object {
  const at = '2026-12-01T09:00:00.000Z';
  return {
    app: 'cogito',
    format: 1,
    exportedAt: at,
    encrypted: false,
    data: {
      entries: [
        {
          id: 'e1',
          occurredAt: at,
          createdAt: at,
          updatedAt: at,
          event,
          situationTags: ['work'],
          thoughts: [{ id: 't1', text: thought, belief: 70 }],
          emotions: { ashamed: 0, afraid: 6, sad: 0, angry: 0, happy: 0 },
          behaviour: 'Stayed quiet',
          behaviourTags: [],
          consequenceShort: 'Relieved',
          consequenceLong: '',
          incomplete: false,
          scoresLocked: false,
        },
      ],
      tags: ['work'],
    },
  };
}

/** A backup with one of every kind of record this app keeps. */
function backupWithEverything(): { data: Record<string, unknown> } & Record<string, unknown> {
  const at = '2026-12-01T09:00:00.000Z';
  const emotions = { ashamed: 0, afraid: 6, sad: 0, angry: 0, happy: 0 };
  const base = backupWith('Book club', 'Nobody listens to me') as {
    data: Record<string, unknown>;
  };
  return {
    ...base,
    data: {
      ...base.data,
      behaviourTags: ['Stayed quiet', 'Left early'],
      challenges: [
        {
          id: 'c1',
          entryId: 'e1',
          thoughtId: 't1',
          thoughtText: 'Nobody listens to me',
          beliefBefore: 70,
          emotionsBefore: emotions,
          answers: [{ question: 'evidenceFor', answer: 'They talked over me' }],
          distortions: [],
          helpfulThought: 'Some people listen',
          beliefAfter: 40,
          helpfulBelief: 60,
          emotionsAfter: emotions,
          pinnedAt: null,
          createdAt: at,
          updatedAt: at,
          incomplete: false,
        },
      ],
      arrows: [
        {
          id: 'a1',
          entryId: 'e1',
          thoughtId: 't1',
          thought: 'Nobody listens to me',
          layers: ['They find me boring'],
          core: 'I do not matter',
          coreBelief: 70,
          createdAt: at,
          updatedAt: at,
          doneAt: at,
          incomplete: false,
        },
      ],
      logs: [
        {
          id: 'l1',
          oldBelief: 'I do not matter',
          newBelief: 'I matter to some people',
          arrowIds: ['a1'],
          ratings: [{ at, old: 70, new: 30 }],
          entries: [],
          createdAt: at,
          updatedAt: at,
          closedAt: null,
        },
      ],
      logDraft: null,
      circles: [
        {
          id: 'k1',
          topic: 'Book club',
          entryId: 'e1',
          items: [{ id: 'i1', text: 'What I say', ring: 'control' }],
          steps: [{ id: 's1', itemId: 'i1', text: 'Ask one question', done: false }],
          createdAt: at,
          updatedAt: at,
          incomplete: false,
        },
      ],
      experiments: [
        {
          id: 'x1',
          entryId: 'e1',
          thoughtId: 't1',
          challengeId: 'c1',
          thought: 'Nobody listens to me',
          beliefBefore: 80,
          prediction: 'Nobody reacts',
          notice: 'I watch their faces',
          predictionBelief: 70,
          plan: 'Tell one story at the book club',
          safetyBehaviour: '',
          obstacles: '',
          alternative: '',
          outcome: 'Two people asked questions',
          result: 'no',
          lesson: 'People are more interested than I think',
          beliefAfter: 40,
          savedAsHelpful: false,
          pinnedAt: null,
          stage: 'done',
          createdAt: at,
          updatedAt: at,
          doneAt: at,
        },
      ],
      moods: [
        {
          date: '2026-12-01',
          score: 7,
          areas: { work: 6 },
          note: 'A calm day',
          updatedAt: at,
        },
      ],
    },
  };
}

/** Backup data with every list in a fixed order, to compare two backups. */
function sortedData(data: Record<string, unknown>): Record<string, unknown> {
  const key = (x: { id?: string; date?: string }) => x.id ?? x.date ?? '';
  return Object.fromEntries(
    Object.entries(data).map(([k, v]) => [
      k,
      Array.isArray(v) && v.every((x) => typeof x === 'object' && x !== null)
        ? [...v].sort((a, b) => key(a).localeCompare(key(b)))
        : v,
    ]),
  );
}

/** Goes to settings from anywhere, through the overview. */
async function openSettings(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Overview' }).click();
  await page.getByRole('link', { name: 'Settings' }).click();
}

/** Picks `file` as the backup to restore, on the settings page. */
async function pickBackup(page: Page, file: object | Buffer): Promise<void> {
  await page.locator('input[type=file]').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.isBuffer(file) ? file : Buffer.from(JSON.stringify(file)),
  });
  await page.getByRole('dialog').getByRole('button', { name: 'Restore backup' }).click();
}

/** Makes a backup from the settings page and returns the downloaded file. */
async function makeBackup(page: Page): Promise<{ text: Buffer; name: string }> {
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Make backup' }).click();
  const d = await download;
  const path = await d.path();
  const { readFile } = await import('node:fs/promises');
  return { text: await readFile(path), name: d.suggestedFilename() };
}

test('makes a backup, encrypted once a pincode is set, and restores it only with that pincode', async ({
  page,
}) => {
  await startApp(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await pickBackup(page, backupWith('Book club', 'Nobody listens to me'));
  await expect(page.getByText('Backup restored.')).toBeVisible();
  await expect(page.getByText('No backup made yet.')).toBeVisible();

  // Without a pincode, the backup is a readable file with everything in it.
  const plain = await makeBackup(page);
  expect(plain.name).toMatch(/^cogito-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const plainFile = JSON.parse(plain.text.toString());
  expect(plainFile.encrypted).toBe(false);
  expect(plainFile.data.entries[0].thoughts[0].text).toBe('Nobody listens to me');
  // The day the backup was made, as the app writes dates: in its language (English), local time.
  const today = await page.evaluate(
    (at) => new Intl.DateTimeFormat('en', { dateStyle: 'long' }).format(new Date(at)),
    plainFile.exportedAt,
  );
  await expect(page.getByText(`Last backup: ${today}`)).toBeVisible();
  await expect(page.getByText('No backup made yet.')).toHaveCount(0);
  await reloadWhenStored(page);
  await expect(page.getByText(`Last backup: ${today}`)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Undo restore' })).toBeVisible();

  // With a pincode, nothing in the file can be read without it.
  await page.getByRole('button', { name: 'Set pincode' }).click();
  await page.getByLabel('New pincode or password').fill('2468');
  await page.getByLabel('Repeat').fill('2468');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('This app is protected with a pincode.')).toBeVisible();
  // The copy from before the restore was stored without the pincode, so it is not kept.
  await expect(page.getByRole('button', { name: 'Undo restore' })).toHaveCount(0);
  const sealed = await makeBackup(page);
  expect(JSON.parse(sealed.text.toString()).encrypted).toBe(true);
  expect(sealed.text.toString()).not.toContain('Nobody listens');
  expect(sealed.text.toString()).not.toContain('Book club');

  // Start over on this device, with other data, then restore the encrypted backup.
  await page.getByRole('button', { name: 'Delete all data' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete all data' }).click();
  // Wait for the wipe to finish; leaving the page halfway would cut it short.
  await expect(page.getByRole('heading', { name: 'Welcome to Cogito' })).toBeVisible();
  await startApp(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await pickBackup(page, backupWith('Bus stop', 'I will miss the bus'));
  await expect(page.getByText('Backup restored.')).toBeVisible();

  // Asked for the pincode, the restore can still be called off.
  const secret = page.getByLabel('Backup pincode', { exact: true });
  await pickBackup(page, sealed.text);
  await secret.fill('2468');
  await page.locator('form').getByRole('button', { name: 'Cancel' }).click();
  await expect(secret).toBeHidden();
  await expect(page.getByText('Backup restored.')).toHaveCount(0);

  await pickBackup(page, sealed.text);
  await secret.fill('0000');
  await page.locator('form').getByRole('button', { name: 'Restore backup' }).click();
  await expect(page.getByText("That pincode doesn't match this backup.")).toBeVisible();
  await secret.fill('2468');
  await page.locator('form').getByRole('button', { name: 'Restore backup' }).click();
  await expect(page.getByText('Backup restored.')).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Thoughts', exact: true }).click();
  await expect(page.getByRole('link', { name: /Nobody listens to me/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /I will miss the bus/ })).toHaveCount(0);

  // The data from before the restore can be put back once.
  await openSettings(page);
  await page.getByRole('button', { name: 'Undo restore' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Undo restore' }).click();
  await expect(page.getByText('Data from before the restore is back.')).toBeVisible();
  await page.getByRole('link', { name: 'Thoughts', exact: true }).click();
  await expect(page.getByRole('link', { name: /I will miss the bus/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Nobody listens to me/ })).toHaveCount(0);
});

test('refuses a file that is not a backup, and keeps the data as it was', async ({ page }) => {
  await startApp(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await pickBackup(page, backupWith('Book club', 'Nobody listens to me'));
  await expect(page.getByText('Backup restored.')).toBeVisible();
  const input = page.locator('input[type=file]');
  const invalid = page.getByText('This is not a valid backup of this app.');

  // A JSON file from somewhere else.
  await input.setInputFiles({
    name: 'notes.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"hello": "world"}'),
  });
  await expect(invalid).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();

  // A file that isn't JSON at all, or is cut off.
  await input.setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backupWith('Bus stop', 'I will miss the bus')).slice(0, 80)),
  });
  await expect(invalid).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();

  // A backup with one broken item is refused as a whole, nothing half restored.
  const good = backupWith('Bus stop', 'I will miss the bus') as { data: { entries: unknown[] } };
  await pickBackup(page, {
    ...good,
    data: { ...good.data, entries: [...good.data.entries, { id: 'x' }] },
  });
  await expect(invalid).toBeVisible();

  // Saying no when asked keeps everything as it was.
  await input.setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(good)),
  });
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByText('Backup restored.')).toHaveCount(0);
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Thoughts', exact: true }).click();
  await expect(page.getByRole('link', { name: /Nobody listens to me/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /I will miss the bus/ })).toHaveCount(0);
});

test('a restore can be undone once, also after a reload', async ({ page }) => {
  await startApp(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByRole('button', { name: 'Undo restore' })).toHaveCount(0);
  await pickBackup(page, backupWith('Book club', 'Nobody listens to me'));
  await expect(page.getByText('Backup restored.')).toBeVisible();
  await pickBackup(page, backupWith('Bus stop', 'I will miss the bus'));
  await expect(page.getByText('Backup restored.')).toBeVisible();

  // The copy from before the restore is stored, not only remembered by this page.
  await reloadWhenStored(page);
  const undo = page.getByRole('button', { name: 'Undo restore' });
  await expect(
    page.getByText(/Backup restored on .*The data from before is still kept\./),
  ).toBeVisible();

  // Saying no keeps the restored data.
  await undo.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(undo).toBeVisible();

  await undo.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Undo restore' }).click();
  await expect(page.getByText('Data from before the restore is back.')).toBeVisible();
  await expect(undo).toHaveCount(0);
  await reloadWhenStored(page);
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
  await expect(undo).toHaveCount(0);

  await page.getByRole('link', { name: 'Thoughts', exact: true }).click();
  await expect(page.getByRole('link', { name: /Nobody listens to me/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /I will miss the bus/ })).toHaveCount(0);
});

test('a backup holds every kind of work, and restoring it brings all of it back', async ({
  page,
}) => {
  const file = backupWithEverything();
  await startApp(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await pickBackup(page, file);
  await expect(page.getByText('Backup restored.')).toBeVisible();

  const first = JSON.parse((await makeBackup(page)).text.toString());
  expect(first).toEqual(expect.objectContaining({ app: 'cogito', format: 1, encrypted: false }));
  expect(sortedData(first.data)).toEqual(sortedData(file.data));

  // On a fresh start, the backup this app made brings back exactly the same.
  await page.getByRole('button', { name: 'Delete all data' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete all data' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome to Cogito' })).toBeVisible();
  await startApp(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await pickBackup(page, first);
  await expect(page.getByText('Backup restored.')).toBeVisible();
  const second = JSON.parse((await makeBackup(page)).text.toString());
  expect(sortedData(second.data)).toEqual(sortedData(file.data));

  // And it shows: the record, the challenge, the arrow and the log, the circle, the mood.
  await page.getByRole('link', { name: 'Thoughts', exact: true }).click();
  await page.getByRole('link', { name: 'Trail: Nobody listens to me' }).click();
  await expect(page.getByText('Some people listen').first()).toBeVisible();
  await expect(page.getByText('I do not matter')).toBeVisible();
  await page.goto('./#/log/l1');
  await expect(page.getByText('I matter to some people').first()).toBeVisible();
  await page.goto('./#/circle/k1');
  await expect(page.getByText('Ask one question')).toBeVisible();
  await page.goto('./#/challenge/experiment/x1');
  await expect(page.getByText('Two people asked questions')).toBeVisible();
  await page.goto('./#/day/2026-12-01');
  await expect(page.getByText('A calm day')).toBeVisible();
});

test('deleting all data leaves nothing behind, also after a reload', async ({ page }) => {
  await startApp(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await pickBackup(page, backupWith('Book club', 'Nobody listens to me'));
  await expect(page.getByText('Backup restored.')).toBeVisible();

  // Cancelling keeps everything.
  await page.getByRole('button', { name: 'Delete all data' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('link', { name: 'Thoughts', exact: true }).click();
  await expect(page.getByRole('link', { name: /Nobody listens to me/ })).toBeVisible();

  await openSettings(page);
  await page.getByRole('button', { name: 'Delete all data' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete all data' }).click();
  // Wait for the wipe to finish; leaving the page halfway would cut it short.
  await expect(page.getByRole('heading', { name: 'Welcome to Cogito' })).toBeVisible();
  await reloadWhenStored(page);
  await startApp(page);
  await page.getByRole('link', { name: 'Thoughts', exact: true }).click();
  await expect(page.getByRole('link', { name: /Nobody listens to me/ })).toHaveCount(0);
});

test('edits a saved record, and the change survives a reload', async ({ page }) => {
  await startApp(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await pickBackup(page, backupWith('Book club', 'Nobody listens to me'));
  await expect(page.getByText('Backup restored.')).toBeVisible();

  await page.goto('./#/5g/e1');
  await page.getByRole('link', { name: 'Edit' }).click();
  await expect(page.getByRole('heading', { name: 'Edit', level: 1 })).toBeVisible();
  await expectAccessible(page);
  const situation = page.getByRole('textbox', { name: 'Situation', exact: true });
  await expect(situation).toHaveValue('Book club');
  await situation.fill('Book club at Anna’s');
  await page.getByRole('textbox', { name: 'Thoughts 1' }).fill('Nobody listens when I talk');

  // Without a situation it can't be saved.
  const save = page.getByRole('button', { name: 'Save' });
  await situation.fill('');
  await expect(save).toBeDisabled();
  await situation.fill('Book club at Anna’s');
  await save.click();
  await expect(page).toHaveURL(/#\/5g\/e1$/);
  await expect(page.getByText('Book club at Anna’s')).toBeVisible();

  await reloadWhenStored(page);
  await expect(page.getByText('Book club at Anna’s')).toBeVisible();
  await page.getByRole('link', { name: 'Thoughts', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Trail: Nobody listens when I talk' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Nobody listens to me/ })).toHaveCount(0);
});

test('deleting asks first and names related work only when there is some', async ({ page }) => {
  const at = '2026-12-01T09:00:00.000Z';
  const emotions = { ashamed: 0, afraid: 6, sad: 0, angry: 0, happy: 0 };
  const base = backupWith('Book club', 'Nobody listens to me') as {
    data: Record<string, unknown>;
  };
  const arrow = (id: string, layer: string) => ({
    id,
    entryId: 'e1',
    thoughtId: 't1',
    thought: 'Nobody listens to me',
    layers: [layer],
    core: 'I do not matter',
    coreBelief: 70,
    createdAt: at,
    updatedAt: at,
    doneAt: at,
    incomplete: false,
  });
  const file = {
    ...base,
    data: {
      ...base.data,
      challenges: [
        {
          id: 'c1',
          entryId: 'e1',
          thoughtId: 't1',
          thoughtText: 'Nobody listens to me',
          beliefBefore: 70,
          emotionsBefore: emotions,
          answers: [{ question: 'evidenceFor', answer: 'They talked over me' }],
          distortions: [],
          helpfulThought: 'Some people listen',
          beliefAfter: 40,
          helpfulBelief: 60,
          emotionsAfter: emotions,
          pinnedAt: null,
          createdAt: at,
          updatedAt: at,
          incomplete: false,
        },
      ],
      // Two arrows from the same thought that reached the same core: one log for both.
      arrows: [arrow('a1', 'They find me boring'), arrow('a2', 'I am in the way')],
      logs: [
        {
          id: 'l1',
          oldBelief: 'I do not matter',
          newBelief: 'I matter to some people',
          arrowIds: ['a1', 'a2'],
          ratings: [{ at, old: 70, new: 30 }],
          entries: [],
          createdAt: at,
          updatedAt: at,
          closedAt: null,
        },
      ],
      circles: [
        {
          id: 'k1',
          topic: 'Book club',
          entryId: 'e1',
          items: [
            { id: 'i1', text: 'What I say', ring: 'control' },
            { id: 'i2', text: 'The weather', ring: 'none' },
          ],
          steps: [{ id: 's1', itemId: 'i1', text: 'Ask one question', done: false }],
          createdAt: at,
          updatedAt: at,
          incomplete: false,
        },
      ],
    },
  };

  await startApp(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await pickBackup(page, file);
  await expect(page.getByText('Backup restored.')).toBeVisible();
  const dialog = page.getByRole('dialog');

  // A downward arrow with a log: the log stays.
  await page.goto('./#/arrow/a1');
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(dialog).toContainText(
    "Delete this downward arrow? This can't be undone. The log you started from it is kept.",
  );
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  // A circle item with a step says the step goes too; one without a step doesn't.
  await page.goto('./#/circle/k1/edit');
  await page.getByRole('button', { name: 'Move: What I say' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  const confirm = page.getByRole('dialog').filter({ hasText: 'Delete this item from the circle?' });
  await expect(confirm).toContainText('The step you wrote for it goes too.');
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Move: The weather' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  const plain = page.getByRole('dialog').filter({ hasText: 'Delete this item from the circle?' });
  await expect(plain).not.toContainText('goes too');
  await plain.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('button', { name: 'Move: The weather' })).toHaveCount(0);

  // A thought with work on it: the work stays.
  await page.goto('./#/5g/e1/edit');
  await page.getByRole('button', { name: 'Remove 1' }).click();
  await expect(dialog).toContainText(
    'Remove this thought from the record? What you did with it is kept and still shows under Thoughts.',
  );
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  // The record: the challenge and both arrows go; the circle and the one shared log stay.
  await page.goto('./#/5g/e1');
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(dialog).toContainText(
    'Delete this record? This also deletes: 1 challenge and 2 downward arrows. This cannot be undone. 1 circle and 1 log are kept, apart from this record.',
  );
  await expectAccessible(page);
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await expect(page).toHaveURL(/#\/thoughts$/);

  await page.goto('./#/challenge/c1');
  await expect(page.getByText('This no longer exists.')).toBeVisible();
  await page.goto('./#/log/l1');
  await expect(page.getByText('I matter to some people')).toBeVisible();
  await page.goto('./#/circle/k1');
  await expect(page.getByText('Ask one question')).toBeVisible();
});

test('a wizard steps back to the previous screen, and closes from the first one', async ({
  page,
}) => {
  await startApp(page);
  await page.getByRole('link', { name: 'New thought record', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
  const heading = page.getByRole('heading', { level: 1 });
  await expect(page.getByText('Step 1 of 5')).toBeVisible();
  await page.getByRole('textbox', { name: 'Situation', exact: true }).fill('Train was late');
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Step 2 of 5')).toBeVisible();
  await expect(heading).toBeFocused();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByText('Step 1 of 5')).toBeVisible();
  await expect(heading).toBeFocused();
  await expect(page.getByRole('textbox', { name: 'Situation', exact: true })).toHaveValue(
    'Train was late',
  );
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page).toHaveURL(/#\/$/);
});

test('the first-time explanation shows only when starting new work', async ({ page }) => {
  const at = '2026-12-01T09:00:00.000Z';
  const none = { ashamed: 0, afraid: 0, sad: 0, angry: 0, happy: 0 };
  // A draft record, a challenge draft and a circle, restored on a device that has never seen
  // any explanation (for example a new phone).
  const data = {
    entries: [
      {
        id: 'e1',
        occurredAt: at,
        createdAt: at,
        updatedAt: at,
        event: 'Missed the train',
        situationTags: [],
        thoughts: [{ id: 't1', text: 'I ruin everything', belief: 70 }],
        emotions: { ...none, sad: 6 },
        behaviour: '',
        behaviourTags: [],
        consequenceShort: '',
        consequenceLong: '',
        incomplete: true,
        scoresLocked: false,
      },
    ],
    challenges: [
      {
        id: 'c1',
        entryId: 'e1',
        thoughtId: 't1',
        thoughtText: 'I ruin everything',
        beliefBefore: 70,
        emotionsBefore: { ...none, sad: 6 },
        answers: [],
        distortions: [],
        helpfulThought: '',
        beliefAfter: 70,
        helpfulBelief: 50,
        emotionsAfter: { ...none, sad: 6 },
        pinnedAt: null,
        createdAt: at,
        updatedAt: at,
        incomplete: true,
      },
    ],
    circles: [
      {
        id: 'k1',
        topic: 'Being late for work',
        entryId: null,
        items: [{ id: 'i1', text: 'Leave earlier', ring: 'control' }],
        steps: [],
        createdAt: at,
        updatedAt: at,
        incomplete: false,
      },
    ],
    tags: [],
  };
  await startApp(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await pickBackup(page, { app: 'cogito', format: 1, exportedAt: at, encrypted: false, data });
  await expect(page.getByText('Backup restored.')).toBeVisible();

  // Continuing or editing picks up where you left off, without the explanation opening first.
  const skip = page.getByRole('dialog').getByRole('button', { name: 'Start' });
  for (const [url, text] of [
    ['./#/5g/e1/complete', 'What did you do?'],
    ['./#/challenge/c1/continue', 'I ruin everything'],
    ['./#/circle/k1/edit', 'Leave earlier'],
  ]) {
    await page.goto(url);
    await expect(page.getByText(text).first()).toBeVisible();
    await expect(skip).toHaveCount(0);
  }

  // Starting something new still opens the tool's explanation the first time.
  for (const url of ['./#/5g/new', './#/challenge/new/e1/t1', './#/circle/new']) {
    await page.goto(url);
    await expect(skip).toBeVisible();
  }

  // Once closed, it stays closed the next time, and is still there under the info button.
  await skip.click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // Wait until it is stored, so a reload can't come first.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise((resolve) => {
            const open = indexedDB.open('cogito');
            open.onsuccess = () => {
              const get = open.result.transaction('kv').objectStore('kv').get('settings');
              get.onsuccess = () => {
                resolve(get.result?.seenIntro?.circle ?? false);
                open.result.close();
              };
            };
          }),
      ),
    )
    .toBe(true);
  await page.goto('./#/circle');
  await page.goto('./#/circle/new');
  await expect(page.getByRole('heading', { name: 'Circle of influence' })).toBeVisible();
  await expect(skip).toHaveCount(0);
  await page.getByRole('button', { name: 'About The circle of influence' }).click();
  await expect(page.getByRole('dialog')).toContainText('Why does it help?');
  await expect(skip).toHaveCount(0);
});

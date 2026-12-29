import type { Page } from '@playwright/test';
import { expect, join, test } from './fixtures.ts';

/** Chooses this game in the lobby. */
async function choose(screen: Page): Promise<void> {
  await screen.getByTestId('game').click();
  await screen.getByRole('button', { name: 'Suspiciously True' }).click();
  await screen.getByRole('button', { name: 'Save' }).click();
  await expect(screen.getByLabel('Questions')).toHaveValue('7');
}

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

async function write(phone: Page, text: string): Promise<void> {
  await phone.getByLabel('Your lie').fill(text);
  await press(phone, 'Send');
}

/** The choices on a phone. They are shown in capitals but keep their own spelling. */
const choice = (phone: Page, text: string) =>
  phone.getByRole('button', { name: text, exact: true });

test('a full game of five questions', async ({ screen, openPhone }) => {
  await choose(screen);
  await screen.getByLabel('Questions').selectOption('5');
  const phones: Page[] = [];
  for (const name of ['Ana', 'Ben', 'Cleo']) {
    const phone = await openPhone();
    await join(phone, name);
    await expect(phone.getByText('You’re in!')).toBeVisible();
    phones.push(phone);
  }
  const [ana, ben, cleo] = phones as [Page, Page, Page];
  await press(screen, 'Start');
  await expect(screen.getByTestId('intro-step')).toContainText('with a gap');
  for (const phone of phones) await press(phone, 'Got it');

  for (let question = 1; question <= 5; question += 1) {
    await expect(screen.getByText(`Question ${question} of 5`)).toBeVisible();
    if (question < 5) {
      const chooser = phones[(question - 1) % 3]!;
      await expect(chooser.getByText('Pick the topic')).toBeVisible();
      await chooser.locator('.choices button').first().click();
    }
    await write(ana, `apple ${question}`);
    await expect(screen.getByTestId('done')).toHaveAccessibleName('1 of 3 done');
    await expect(screen.getByText(`apple ${question}`)).toBeHidden();
    await write(ben, `banana ${question}`);
    await write(cleo, `cherry ${question}`);

    await expect(screen.getByTestId('cards').getByRole('listitem')).toHaveCount(5);
    await expect(choice(ana, `apple ${question} (yours)`)).toBeDisabled();
    await choice(ana, `banana ${question}`).click();
    await choice(ben, `cherry ${question}`).click();
    await choice(cleo, `banana ${question}`).click();
    await ana.getByRole('button', { name: `Ha! banana ${question}` }).click();

    await press(screen, 'Skip');
    await expect(screen.getByTestId('source')).toContainText('Source: ');
    await expect(screen.getByTestId('cards')).toContainText('Ben made this up. Fooled Ana, Cleo');
    await expect(screen.getByTestId('cards')).toContainText('The truth! Nobody found it.');
    await press(screen, 'Skip');
  }

  await expect(screen.getByTestId('funniest')).toHaveText('Ben. Laughs: 5');
  await press(screen, 'Skip');
  await expect(screen.getByRole('heading', { name: 'Case closed' })).toBeVisible();
  // Two fooled on each question for Ben and one for Cleo: 50 x (1+1+2+2+3) per player fooled.
  await expect(screen.getByTestId('standings').getByRole('listitem')).toHaveText([
    'Ben 900',
    'Cleo 450',
    'Ana 0',
  ]);
});

test('eight players fit one screen, and a lie survives a reload', async ({ screen, openPhone }) => {
  await screen.setViewportSize({ width: 1280, height: 800 });
  await choose(screen);
  const phones: Page[] = [];
  const names = ['Ana', 'Ben', 'Cleo', 'Dan', 'Eva', 'Fil', 'Gil', 'Maximiliane Sofi'];
  for (const name of names) {
    const phone = await openPhone();
    await join(phone, name);
    await expect(phone.getByText('You’re in!')).toBeVisible();
    phones.push(phone);
  }
  await press(screen, 'Start');
  await press(screen, 'Skip');
  await press(screen, 'Skip');

  const [first] = phones as [Page];
  await first.getByLabel('Your lie').fill('half a thought');
  await first.reload();
  await expect(first.getByLabel('Your lie')).toHaveValue('half a thought');

  for (const [i, phone] of phones.entries()) {
    await write(phone, `a rather long made up answer no ${i}`);
  }
  await expect(screen.getByTestId('cards').getByRole('listitem')).toHaveCount(9);
  const fits = () => screen.evaluate(() => document.documentElement.scrollHeight <= innerHeight);
  await screen.waitForTimeout(1500);
  expect(await fits(), 'guessing fits').toBe(true);
  await screen.screenshot({ path: 'test-results/bluffing-guess.png' });
  // Seven of the nine are picked, so that the results are as long as they get.
  for (const [i, phone] of phones.entries()) {
    await choice(phone, `a rather long made up answer no ${(i + 1) % 8}`).click();
  }
  await press(screen, 'Skip');
  await expect(screen.getByTestId('source')).toBeVisible();
  // The fact keeps its paper card, so that it stands out from the rest.
  await expect(screen.getByTestId('prompt')).toHaveCSS('background-color', 'rgb(247, 236, 201)');
  // Cards are dealt and scores counted up before the picture and the measurement.
  await screen.waitForTimeout(2000);
  await screen.screenshot({ path: 'test-results/bluffing-results.png' });
  expect(await fits(), 'results fit').toBe(true);
  await phones[1]!.screenshot({ path: 'test-results/bluffing-phone.png' });
});

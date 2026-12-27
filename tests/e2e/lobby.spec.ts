import { expect, join, test } from './fixtures.ts';

test('two phones join, and keep their seats after a reload', async ({ screen, openPhone }) => {
  await expect(screen.getByTestId('join-url')).toContainText('http://192.168.1.20:');
  const ana = await openPhone();
  const ben = await openPhone();
  await join(ana, 'Ana');
  await join(ben, 'Ben');

  const players = screen.getByTestId('players').getByRole('listitem');
  await expect(players).toHaveText(['Ana', 'Ben']);
  await expect(ana.getByText('You’re in!')).toBeVisible();

  await ana.reload();
  await expect(ana.getByText('You’re in!')).toBeVisible();
  await screen.reload();
  await expect(players).toHaveText(['Ana', 'Ben']);
});

test('eight phones fill the game and a ninth is told so', async ({ screen, openPhone }) => {
  for (let number = 1; number <= 8; number += 1) await join(await openPhone(), `P${number}`);
  await expect(screen.getByTestId('players').getByRole('listitem')).toHaveCount(8);

  const ninth = await openPhone();
  await join(ninth, 'Late');
  await expect(ninth.getByRole('alert')).toHaveText('The game is full.');
});

test('duplicate names and a lost phone', async ({ screen, openPhone }) => {
  const players = screen.getByTestId('players').getByRole('listitem');
  const first = await openPhone();
  await join(first, 'Ana');
  await expect(players).toHaveText(['Ana']);

  const second = await openPhone();
  await join(second, 'ana');
  await expect(second.getByRole('alert')).toContainText('ana 2');

  // The first phone is gone, with everything it had saved.
  await first.context().close();
  await expect(players).toHaveText(['Ana (away)']);
  await second.getByRole('button', { name: 'Join', exact: true }).click();
  await second.getByRole('button', { name: 'That’s me' }).click();
  await expect(second.getByText('You’re in!')).toBeVisible();
  await expect(players).toHaveText(['Ana']);
});

test('the same phone opened in a second tab takes over, and can be taken back', async ({
  screen,
  openPhone,
}) => {
  const first = await openPhone();
  await join(first, 'Ana');
  await expect(first.getByText('You’re in!')).toBeVisible();

  const second = await first.context().newPage();
  await second.goto(first.url());
  await expect(second.getByText('You’re in!')).toBeVisible();
  await expect(first.getByRole('button', { name: 'Play here instead' })).toBeVisible();

  await first.getByRole('button', { name: 'Play here instead' }).click();
  await expect(first.getByText('You’re in!')).toBeVisible();
  await expect(screen.getByTestId('players').getByRole('listitem')).toHaveText(['Ana']);
});

test('the host changes language and address; phones keep their own language', async ({
  screen,
  openPhone,
}) => {
  const phone = await openPhone('pt-BR');
  await expect(phone.getByRole('button', { name: 'Entrar' })).toBeVisible();

  await screen.getByLabel('Language').selectOption('de');
  await expect(screen.getByText('Zum Mitspielen scannen')).toBeVisible();
  await expect(phone.getByRole('button', { name: 'Entrar' })).toBeVisible();

  await screen.getByLabel('Netzwerkadresse').selectOption('10.0.0.5');
  await expect(screen.getByTestId('join-url')).toContainText('http://10.0.0.5:');
});

test('a game restarted on the host asks the phone for its name again', async ({
  game,
  openPhone,
}) => {
  const phone = await openPhone();
  await phone.evaluate(() => localStorage.setItem('couch-chaos.token', 'from-an-earlier-game'));
  await phone.reload();
  await expect(phone.getByRole('textbox')).toBeVisible();
  expect(game.host.status().playerCount).toBe(0);
});

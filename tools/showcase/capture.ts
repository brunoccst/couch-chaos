/**
 * Plays one round of every game with simulated phones and writes what docs/games/README.md
 * shows: a video with sound of each, in docs/demos, and the pictures beside it. Run with `npm run showcase` after `npm run build`. Needs ffmpeg.
 */
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { expect, join, test } from '../../tests/e2e/fixtures.ts';
import { writeArt } from './art.ts';
import { listen, Tape } from './film.ts';
import { Reel, wait } from './reel.ts';
import { showTaps } from './taps.ts';

const media = fileURLToPath(new URL('../../docs/games/media', import.meta.url));
mkdirSync(media, { recursive: true });
const videos = fileURLToPath(new URL('../../docs/demos', import.meta.url));

test.use({ launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] } });

/** The shared screen with its sound being recorded. */
async function heard(screen: Page): Promise<void> {
  await listen(screen.context());
  await showTaps(screen.context());
  await shared(screen);
  await screen.reload();
}

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
const NAMES = ['Ana', 'Ben', 'Cleo', 'Dan'];
const shared = (screen: Page) => screen.setViewportSize({ width: 1280, height: 800 });
const pocket = (phone: Page, id: string) =>
  phone.screenshot({ path: `${media}/${id}-phone.png`, scale: 'css' });
/** A picture of the lines a phone offers to say, with whatever is above them. */
async function lines(phone: Page, id: string): Promise<void> {
  await expect(phone.locator('.say li')).toHaveCount(3);
  await wait(1500);
  // They sit under the buttons, so the phone is scrolled as a player would.
  await phone
    .locator('.say')
    .evaluate((say) => say.scrollIntoView({ behavior: 'smooth', block: 'end' }));
  await wait(1500);
  await phone.screenshot({ path: `${media}/${id}-say.png`, scale: 'css' });
}

async function choose(screen: Page, game: string): Promise<void> {
  await screen.getByTestId('game').click();
  await screen.getByRole('button', { name: game, exact: true }).click();
  await screen.getByRole('button', { name: 'Save' }).click();
}

async function seat(openPhone: () => Promise<Page>): Promise<Page[]> {
  const phones: Page[] = [];
  for (const name of NAMES) {
    const phone = await openPhone();
    await showTaps(phone.context());
    await phone.reload();
    await join(phone, name);
    await expect(phone.getByText('You’re in!')).toBeVisible();
    phones.push(phone);
  }
  return phones;
}

/** Chooses the game, seats four phones and leaves the introduction. */
async function begin(screen: Page, openPhone: () => Promise<Page>, game: string) {
  await heard(screen);
  await choose(screen, game);
  const phones = await seat(openPhone);
  await press(screen, 'Start');
  for (const phone of phones) await press(phone, 'Got it');
  return phones;
}

/** Picks a ready-made answer, keeps a picture of the choice, sends it and returns it. */
async function useIdea(phone: Page, id: string): Promise<string> {
  await wait(1000);
  await press(phone, 'Need an idea?');
  await wait(1800);
  const idea = phone.getByRole('dialog').locator('.ideas-body > button').nth(1);
  const text = await idea.innerText();
  await idea.click();
  await wait(1200);
  await phone.screenshot({ path: `${media}/${id}-idea.png`, scale: 'css' });
  await press(phone, 'Select');
  await wait(1500);
  await press(phone, 'Send');
  return text;
}

/** Each phone types its line and sends it, a beat apart. */
async function type(phones: Page[], label: string | null, lines: string[]): Promise<void> {
  for (const [i, phone] of phones.entries()) {
    const box = label === null ? phone.getByRole('textbox') : phone.getByLabel(label);
    await box.fill(lines[i]!);
    await press(phone, 'Send');
    await wait(500);
  }
}

test('cast and pictures', () => {
  writeArt(media);
});

test('lobby', async ({ screen, openPhone }) => {
  await shared(screen);
  await expect(screen.getByTestId('game')).toBeVisible();
  const reel = new Reel(screen);
  await reel.roll(async () => {
    await wait(1000);
    for (const name of [...NAMES, 'Eva', 'Fil', 'Gil', 'Hana']) {
      await join(await openPhone(), name);
      await wait(350);
    }
    await wait(1200);
  });
  reel.hold(2000);
  reel.save(`${media}/lobby.webp`);
});

test('bad-answers', async ({ screen, openPhone }) => {
  await heard(screen);
  const phones = await seat(openPhone);
  const reel = new Tape(screen, phones[0]!);
  await reel.roll(async () => {
    await press(screen, 'Start');
    await wait(3000);
  });
  for (const phone of phones) await press(phone, 'Got it');
  await press(screen, 'Skip');
  await expect(phones[0]!.getByLabel('Your answer')).toBeVisible();
  await pocket(phones[0]!, 'bad-answers');
  // The first player would rather pick an idea than make one up.
  await reel.roll(() => useIdea(phones[0]!, 'bad-answers'));
  await reel.roll(() =>
    type(phones.slice(1), 'Your answer', [
      'Has anyone seen the left wing?',
      'I learned this from a video',
      'Free hugs in the cockpit',
    ]),
  );
  await reel.roll(1500);
  const picks = [
    'Has anyone seen the left wing?',
    'I learned this from a video',
    'Has anyone seen the left wing?',
    'Has anyone seen the left wing?',
  ];
  await reel.roll(async () => {
    for (const [i, phone] of phones.entries()) {
      await press(phone, picks[i]!);
      await wait(400);
    }
    await expect(screen.getByTestId('cards')).toContainText('Winner', { timeout: 40_000 });
    await wait(1500);
  });
  await reel.save(`${videos}/bad-answers`, 2500);
});

test('suspiciously-true', async ({ screen, openPhone }) => {
  const phones = await begin(screen, openPhone, 'Suspiciously True');
  const reel = new Tape(screen, phones[0]!);
  await expect(phones[0]!.getByText('Pick the topic')).toBeVisible();
  await reel.roll(1500);
  await phones[0]!.locator('.choices button').first().click();
  await expect(phones[0]!.getByLabel('Your lie')).toBeVisible();
  await pocket(phones[0]!, 'suspiciously-true');
  const lies = ['a committee', 'seven spoons', 'the moon', 'a small hat'];
  await reel.roll(async () => {
    lies[0] = await useIdea(phones[0]!, 'suspiciously-true');
  });
  await reel.roll(() => type(phones.slice(1), 'Your lie', lies.slice(1)));
  await expect(screen.getByTestId('cards').getByRole('listitem')).toHaveCount(5);
  await reel.roll(async () => {
    await wait(1500);
    for (const [i, phone] of phones.entries()) {
      await press(phone, lies[(i + 1) % lies.length]!);
      await wait(400);
    }
    await expect(screen.getByTestId('cards')).toContainText('The truth', { timeout: 40_000 });
    await wait(1500);
  });
  await reel.save(`${videos}/suspiciously-true`, 2500);
});

/** Draws one stroke across the pad. Points are shares of its width. */
async function stroke(phone: Page, points: [number, number][]): Promise<void> {
  const box = (await phone.getByRole('img', { name: 'Drawing pad' }).boundingBox())!;
  const at = ([x, y]: [number, number]) => [box.x + x * box.width, box.y + y * box.height] as const;
  await phone.mouse.move(...at(points[0]!));
  await phone.mouse.down();
  for (const point of points.slice(1)) await phone.mouse.move(...at(point), { steps: 4 });
  await phone.mouse.up();
}

/** A very bad horse: body, neck and head, legs, tail, mane and an eye. */
const HORSE: [number, number][][] = [
  [
    [0.25, 0.45],
    [0.68, 0.45],
    [0.68, 0.64],
    [0.25, 0.64],
    [0.25, 0.45],
  ],
  [
    [0.6, 0.45],
    [0.7, 0.2],
    [0.9, 0.26],
    [0.87, 0.36],
    [0.74, 0.34],
    [0.68, 0.48],
  ],
  [
    [0.3, 0.64],
    [0.27, 0.86],
  ],
  [
    [0.4, 0.64],
    [0.42, 0.86],
  ],
  [
    [0.56, 0.64],
    [0.53, 0.86],
  ],
  [
    [0.64, 0.64],
    [0.68, 0.86],
  ],
  [
    [0.25, 0.47],
    [0.13, 0.55],
    [0.17, 0.66],
    [0.11, 0.74],
  ],
  [
    [0.7, 0.2],
    [0.62, 0.22],
    [0.66, 0.28],
    [0.59, 0.31],
    [0.64, 0.36],
  ],
  [
    [0.78, 0.25],
    [0.79, 0.26],
  ],
];

test('thats-not-a-horse', async ({ screen, openPhone }) => {
  const phones = await begin(screen, openPhone, 'That’s Not a Horse');
  const offer = (phone: Page) => phone.locator('.choices button').first();
  await expect(offer(phones[0]!)).toBeVisible();
  await pocket(phones[0]!, 'thats-not-a-horse-choose');
  // Every phone draws it, so whichever drawing comes up first is worth seeing.
  const reel = new Tape(screen, phones[0]!);
  await reel.roll(1500);
  for (const [i, phone] of phones.entries()) {
    await offer(phone).click();
    await expect(phone.getByTestId('prompt')).toBeVisible();
    for (const line of HORSE) await stroke(phone, line);
    if (i === 0) await pocket(phone, 'thats-not-a-horse');
  }
  await reel.roll(async () => {
    for (const phone of phones) await press(phone, 'Done');
    await wait(5000);
  });
  const artistLabel = await screen
    .getByRole('img', { name: /^A drawing by / })
    .getAttribute('aria-label');
  const others = phones.filter((_, i) => !artistLabel!.endsWith(NAMES[i]!));
  const titles = ['A table with ambitions', 'Giraffe on a budget', 'My uncle, jogging'];
  await reel.roll(async () => {
    titles[0] = await useIdea(others[0]!, 'thats-not-a-horse');
  });
  await reel.roll(() => type(others.slice(1), 'Your title', titles.slice(1)));
  await expect(screen.getByTestId('cards').getByRole('listitem')).toHaveCount(5);
  await reel.roll(async () => {
    await wait(1500);
    for (const [i, phone] of others.entries()) {
      await phone.locator('.choices button', { hasText: titles[(i + 1) % 3]! }).click();
      await wait(400);
    }
    await expect(screen.getByTestId('cards')).toContainText('The real title', { timeout: 40_000 });
    await wait(1500);
  });
  await reel.save(`${videos}/thats-not-a-horse`, 2500);
});

test.describe('hands off the cake', () => {
  test.use({ laterGame: 'hands-off-the-cake' });
  test('film', async ({ screen, openPhone }) => {
    const phones = await begin(screen, openPhone, 'Hands Off the Cake');
    const treat = (phone: Page, n: number) => phone.locator('.choices button').nth(n);
    await expect(phones[0]!.getByTestId('craving')).toBeVisible();
    await pocket(phones[0]!, 'hands-off-the-cake');
    const reel = new Tape(screen, phones[0]!);
    await reel.roll(async () => {
      for (const [i, phone] of phones.entries()) {
        await treat(phone, [0, 1, 1, 2][i]!).click();
        await wait(500);
      }
      await lines(phones[0]!, 'hands-off-the-cake');
      await wait(4000);
    });
    await press(screen, 'Skip');
    await reel.roll(async () => {
      for (const [i, phone] of phones.entries()) {
        await treat(phone, [0, 2, 2, 3][i]!).click();
        await wait(400);
      }
      await wait(6000);
    });
    await reel.save(`${videos}/hands-off-the-cake`, 2500);
  });
});

test.describe('that wasnt me', () => {
  test.use({ laterGame: 'that-wasnt-me' });
  test('film', async ({ screen, openPhone }) => {
    const phones = await begin(screen, openPhone, 'That Wasn’t Me');
    await expect(phones[0]!.getByTestId('frame')).toBeVisible();
    await pocket(phones[0]!, 'that-wasnt-me');
    const reel = new Tape(screen, phones[0]!);
    await reel.roll(1500);
    await reel.roll(() => useIdea(phones[0]!, 'that-wasnt-me'));
    await reel.roll(() =>
      type(phones.slice(1), 'Your true answer', [
        'A very long nap',
        'Singing to the plants',
        'Alphabetising my socks',
      ]),
    );
    await expect(screen.getByTestId('cards').getByRole('listitem')).toHaveCount(5);
    await reel.roll(2500);
    for (const phone of phones) {
      const selects = phone.locator('.choices select');
      await expect(selects.first()).toBeVisible();
      for (let n = 0; n < (await selects.count()); n += 1) {
        await selects.nth(n).selectOption({ index: 1 + (n % 3) });
      }
    }
    await reel.roll(async () => {
      for (const phone of phones) await press(phone, 'Done');
      await expect(screen.getByTestId('cards').getByText('wrote this.')).toHaveCount(4, {
        timeout: 40_000,
      });
      await wait(1500);
    });
    await reel.save(`${videos}/that-wasnt-me`, 2500);
  });
});

test.describe('the attic', () => {
  test.use({ laterGame: 'nobody-leaves-the-attic' });
  test('film', async ({ screen, openPhone }) => {
    const phones = await begin(screen, openPhone, 'Nobody Leaves the Attic');
    await expect(phones[0]!.getByLabel('Your line')).toBeVisible();
    await pocket(phones[0]!, 'nobody-leaves-the-attic');
    const reel = new Tape(screen, phones[0]!);
    await reel.roll(1500);
    await reel.roll(() => useIdea(phones[0]!, 'nobody-leaves-the-attic'));
    await reel.roll(() =>
      type(phones.slice(1), 'Your line', [
        'Grandma’s portrait asks for snacks',
        'A sock crawls out, alone',
        'Someone has ironed the spider',
      ]),
    );
    await expect(screen.getByTestId('cards').getByRole('listitem')).toHaveCount(4);
    await reel.roll(async () => {
      await wait(1500);
      for (const phone of phones) {
        await phone.locator('.choices button:enabled').first().click();
        await wait(400);
      }
      await wait(5000);
    });
    await press(screen, 'Skip');
    await reel.roll(3000);
    await reel.save(`${videos}/nobody-leaves-the-attic`, 2000);
  });
});

test.describe('the court', () => {
  test.use({ laterGame: 'couch-court' });
  test('film', async ({ screen, openPhone }) => {
    const phones = await begin(screen, openPhone, 'Couch Court');
    const jury: Page[] = [];
    for (const phone of phones) {
      await expect(phone.getByTestId('prompt')).toBeVisible();
      if (await phone.getByRole('textbox').count()) jury.push(phone);
    }
    await pocket(jury[0]!, 'couch-court');
    // The video follows a juror, who has something to type, and the lawyer who speaks first.
    const lawyers = phones.filter((phone) => !jury.includes(phone));
    let accuser = lawyers[0]!;
    if (!(await accuser.getByText('You accuse').count())) accuser = lawyers[1]!;
    const reel = new Tape(screen, jury[0]!, accuser);
    await reel.roll(2500);
    await reel.roll(() => useIdea(jury[0]!, 'couch-court'));
    await reel.roll(() => type(jury.slice(1), null, ['half a birthday candle']));
    await press(screen, 'Skip');
    await expect(screen.getByTestId('speaking')).toBeVisible();
    await lines(accuser, 'couch-court');
    await reel.roll(4000);
    await press(screen, 'Skip');
    await reel.roll(2000);
    await press(screen, 'Skip');
    await reel.roll(async () => {
      for (const phone of jury) {
        await phone.locator('.choices button').first().click();
        await wait(500);
      }
      await expect(screen.getByTestId('verdict')).toBeVisible();
      await wait(4000);
    });
    await reel.save(`${videos}/couch-court`, 2500);
  });
});

test.describe('the parade', () => {
  test.use({ laterGame: 'i-saw-everything' });
  // The video has to start before anyone knows who the witness is, so it is filmed again
  // until the phone beside the screen turns out to be theirs.
  test.describe.configure({ retries: 30 });
  test('film', async ({ screen, openPhone }) => {
    const phones = await begin(screen, openPhone, 'I Saw Everything');
    const reel = new Tape(screen, phones[0]!);
    await reel.roll(async () => {
      await expect(screen.getByTestId('parade')).toHaveAttribute('data-walkers', '6', {
        timeout: 10_000,
      });
      await wait(4000);
    });
    await press(screen, 'Skip');
    await expect(screen.getByTestId('prompt')).toBeVisible();
    let witness = phones[0]!;
    for (const phone of phones) {
      await expect(phone.getByTestId('prompt')).toBeVisible();
      if (await phone.getByTestId('truth').count()) witness = phone;
    }
    expect(witness, 'the filmed phone is the witness').toBe(phones[0]!);
    await pocket(witness, 'i-saw-everything');
    await lines(witness, 'i-saw-everything');
    await reel.roll(async () => {
      await wait(4000);
      await witness.locator('.choices button').first().click();
      await expect(screen.getByTestId('claim')).toBeVisible();
      await wait(2000);
      for (const [i, phone] of phones.filter((p) => p !== witness).entries()) {
        await phone
          .locator('.choices button')
          .nth(i % 2)
          .click();
        await wait(400);
      }
      await expect(screen.getByTestId('right')).toBeVisible();
      await wait(4000);
    });
    await reel.save(`${videos}/i-saw-everything`, 2500);
  });
});

/** Goes over one part of the monster on the phone's screen with the finger, a little unsteadily. */
async function trace(phone: Page, strokes: [number, number][][]): Promise<void> {
  const box = (await phone.getByRole('img', { name: 'Your drawing pad' }).boundingBox())!;
  const all = strokes.flat();
  const xs = all.map(([x]) => x);
  const ys = all.map(([, y]) => y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const size = Math.max(Math.max(...xs) - left, Math.max(...ys) - top);
  const at = ([x, y]: [number, number], i: number): [number, number] => [
    box.x + box.width * (0.15 + (0.7 * (x - left)) / size) + Math.sin(i) * 2,
    box.y + box.height * (0.15 + (0.7 * (y - top)) / size) + Math.cos(i) * 2,
  ];
  for (const stroke of strokes) {
    await phone.mouse.move(...at(stroke[0]!, 0));
    await phone.mouse.down();
    for (const [i, point] of stroke.entries())
      await phone.mouse.move(...at(point, i), { steps: 2 });
    await phone.mouse.up();
    await wait(250);
  }
}

test.describe('the lost property office', () => {
  test.use({ laterGame: 'have-you-seen-this-monster' });
  test('film', async ({ screen, openPhone }) => {
    const id = 'have-you-seen-this-monster';
    const phones = await begin(screen, openPhone, 'Have You Seen This Monster?');
    // Only the artists are shown the monster.
    await expect(screen.getByTestId('prompt')).toBeVisible();
    await expect
      .poll(
        async () =>
          (await Promise.all(phones.map((p) => p.getByTestId('monster').count()))).filter(Boolean)
            .length,
        { timeout: 15_000 },
      )
      .toBe(3);
    const artists: Page[] = [];
    let searcher = phones[0]!;
    for (const phone of phones) {
      if (await phone.getByTestId('monster').count()) artists.push(phone);
      else searcher = phone;
    }
    const artist = artists[0]!;
    // An artist who draws, beside the screen and the one who searches.
    const reel = new Tape(screen, artist, searcher);
    const monster = artist.getByTestId('monster').locator('.monster');
    await reel.roll(1500);
    await pocket(artist, id);
    /** The lines of each part of the monster, as the phones showed them. */
    const parts: Record<string, [number, number][][]> = await monster.evaluate((picture) =>
      Object.fromEntries(
        [...picture.querySelectorAll('g[data-part]')].map((group) => [
          group.getAttribute('data-part'),
          [...group.querySelector('g')!.querySelectorAll('polyline')].map((line) =>
            [...line.points].map((point) => [point.x, point.y]),
          ),
        ]),
      ),
    );
    const shown = await monster.innerHTML();
    const names: Record<string, string> = {
      head: 'the head',
      belly: 'the belly',
      legs: 'the legs',
      tail: 'the tail',
    };
    for (const phone of artists) {
      await expect(phone.getByTestId('monster')).toHaveCount(0, { timeout: 15_000 });
      for (;;) {
        await expect(phone.getByTestId('task')).toBeVisible();
        const task = await phone.getByTestId('task').innerText();
        const part = Object.keys(names).find((key) => task.endsWith(names[key]!));
        if (!part) break;
        const draw = async () => {
          await trace(phone, parts[part]!);
          await wait(500);
          await press(phone, 'Done');
          await expect(phone.getByTestId('task')).not.toHaveText(task);
        };
        // Only the filmed phone's drawing is filmed.
        if (phone === artist) await reel.roll(draw);
        else await draw();
      }
    }
    await expect(screen.getByTestId('suspects')).toBeVisible();
    await reel.roll(async () => {
      await wait(3000);
      const suspects = searcher.locator('.suspects button');
      let right = 0;
      for (let i = 0; i < 6; i += 1) {
        if ((await suspects.nth(i).locator('.monster').innerHTML()) === shown) right = i;
      }
      await suspects.nth(right).click();
      await wait(1200);
      await press(searcher, 'That’s the one!');
      await expect(screen.getByTestId('verdict')).toBeVisible();
      await wait(4500);
    });
    await reel.save(`${videos}/${id}`, 2500);
  });
});

/** Puts a finger on the big button and leaves it there. */
async function grab(phone: Page): Promise<void> {
  const box = (await phone.locator('.grab').boundingBox())!;
  await phone.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await phone.mouse.down();
}

test.describe('the dragon’s cave', () => {
  test.use({ laterGame: 'the-dragon-is-only-napping' });
  test('film', async ({ screen, openPhone }) => {
    const id = 'the-dragon-is-only-napping';
    const phones = await begin(screen, openPhone, 'The Dragon Is Only Napping');
    let dragon: Page | undefined;
    const thieves: Page[] = [];
    for (const phone of phones) {
      await expect(phone.getByTestId('task')).toBeVisible();
      if ((await phone.getByTestId('task').innerText()).startsWith('You are the dragon')) {
        dragon = phone;
      } else thieves.push(phone);
    }
    const [careful, cautious, greedy] = thieves as [Page, Page, Page];
    // A thief who holds on too long, beside the screen and the dragon.
    const reel = new Tape(screen, greedy, dragon!);
    await reel.roll(1500);
    await expect(greedy.locator('.grab')).toBeVisible({ timeout: 10_000 });
    await reel.roll(async () => {
      await wait(800);
      for (const phone of thieves) await grab(phone);
      await wait(2200);
      await pocket(greedy, id);
      await cautious.mouse.up();
      await wait(1500);
      await press(dragon!, 'Fake snort · 2 left');
      await wait(1800);
      await careful.mouse.up();
      await wait(1500);
      await press(dragon!, 'Open your eye!');
      await expect(screen.getByTestId('prompt')).toContainText('The dragon snatched');
      await wait(3500);
    });
    await reel.save(`${videos}/${id}`, 2500);
  });
});

/** Each phone adds the first thing it is offered, to the side it is given. */
async function add(phones: Page[], sides: ('left' | 'right')[], gapMs = 350): Promise<void> {
  for (const [i, phone] of phones.entries()) {
    await phone.locator(`.offers button.${sides[i]}`).first().click();
    await wait(gapMs);
  }
}

const OVER_AND_BACK = ['left', 'right', 'left', 'right'] as const;

test.describe('the building site', () => {
  test.use({ laterGame: 'it-was-straight-a-minute-ago' });
  test('film', async ({ screen, openPhone }) => {
    const id = 'it-was-straight-a-minute-ago';
    const phones = await begin(screen, openPhone, 'It Was Straight a Minute Ago');
    const ana = phones[0]!;
    const reel = new Tape(screen, ana);
    await reel.roll(async () => {
      await expect(ana.getByTestId('wish')).toBeVisible();
      await wait(3500);
      for (let floor = 1; floor <= 5; floor += 1) {
        await expect(ana.locator('.offers li')).toHaveCount(3, { timeout: 15_000 });
        if (floor === 1) {
          await wait(1500);
          await pocket(ana, id);
        }
        await add(phones, [...OVER_AND_BACK]);
        await wait(floor === 1 || floor === 5 ? 2500 : 1600);
        if (floor === 5) break;
        await press(screen, 'Skip');
        if (floor === 4) {
          await expect(ana.locator('.say li')).toHaveCount(3);
          await wait(3500);
          await press(screen, 'Skip');
          await expect(ana.locator('.choices button')).toHaveCount(3);
          await wait(1500);
          for (const phone of phones) await phone.locator('.choices button').first().click();
        }
      }
      await press(screen, 'Skip');
      await expect(screen.getByTestId('wishes')).toBeVisible();
      await wait(5000);
    });
    await reel.save(`${videos}/${id}`, 2000);
  });

  test('film the fall', async ({ screen, openPhone }) => {
    const id = 'it-was-straight-a-minute-ago';
    const phones = await begin(screen, openPhone, 'It Was Straight a Minute Ago');
    const reel = new Tape(screen, phones[0]!);
    await reel.roll(async () => {
      for (let floor = 1; floor <= 5; floor += 1) {
        await expect(phones[0]!.locator('.offers li')).toHaveCount(3, { timeout: 15_000 });
        // Everyone builds on the same side.
        await add(phones, ['right', 'right', 'right', 'right'], 200);
        await expect(screen.getByTestId('tower').locator('.piece')).toHaveCount(4 * floor);
        if ((await screen.getByTestId('tower').getAttribute('data-fallen')) !== 'no') break;
        await wait(900);
        await press(screen, 'Skip');
      }
      await wait(3500);
    });
    await reel.save(`${videos}/${id}-falls`, 1500);
  });
});

/** Writes out/preview.html: the look and all the audio on one page that works offline. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { iconSvg as theatreIcon } from '../../packages/games/bad-answers/ui/art/icon.ts';
import { stageSvg as theatreStage } from '../../packages/games/bad-answers/ui/art/stage.ts';
import { colours as theatreColours } from '../../packages/games/bad-answers/ui/colours.ts';
import { iconSvg as officeIcon } from '../../packages/games/suspiciously-true/ui/art/icon.ts';
import { stageSvg as officeStage } from '../../packages/games/suspiciously-true/ui/art/stage.ts';
import { colours as officeColours } from '../../packages/games/suspiciously-true/ui/colours.ts';
import { iconSvg as studioIcon } from '../../packages/games/thats-not-a-horse/ui/art/icon.ts';
import { stageSvg as studioStage } from '../../packages/games/thats-not-a-horse/ui/art/stage.ts';
import { colours as studioColours } from '../../packages/games/thats-not-a-horse/ui/colours.ts';
import {
  castName,
  castSvg,
  EXPRESSIONS,
  CAST_SIZE,
} from '../../packages/web/src/shared/art/cast.ts';
import { lobbySvg } from '../../packages/web/src/shared/art/lobby.ts';
import { COLOURS, FONTS } from '../../packages/web/src/shared/theme.ts';

const root = join(import.meta.dirname, '../..');
const source = join(root, 'packages/web/src');
const base64 = (path: string): string => readFileSync(join(source, path)).toString('base64');

const font = (family: string, file: string, weight: number): string =>
  `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${base64(`shared/fonts/${file}`)}) format('woff2')}`;

type Cues = Record<string, { file: string; loop?: { start: number; end: number } }>;
/** The sounds in one cue list, with paths from the pages' folder. */
function sounds(folder: string, labels: Record<string, string> = {}) {
  const list = JSON.parse(readFileSync(join(source, folder, 'cues.json'), 'utf8')) as {
    cues: Cues;
  };
  return Object.entries(list.cues).map(([id, cue]) => ({
    id: `${folder} ${id}`,
    label: labels[id] ?? id.replaceAll('-', ' '),
    loop: cue.loop ?? null,
    data: base64(`${folder}/${cue.file}`),
  }));
}

/** Every game with its own look, in the order of the lobby. A new game adds a line. */
const GAMES = [
  {
    id: 'bad-answers',
    title: 'Bad Answers Only: the comedy theatre',
    icon: theatreIcon(),
    stage: theatreStage(),
    colours: theatreColours,
    font: 'alfa-slab-one-latin-400-normal.woff2',
    question: 'What should a pilot never announce?',
    labels: {
      intro: 'Introduction: the band warms up',
      answer: 'Writing answers (loop)',
      'answer-snare': 'Snare for the last 10 seconds (loop)',
      vote: 'Voting (loop)',
      final: 'Curtain call (loop)',
    },
  },
  {
    id: 'suspiciously-true',
    title: 'Suspiciously True: the detective’s office',
    icon: officeIcon(),
    stage: officeStage(),
    colours: officeColours,
    font: 'special-elite-latin-400-normal.woff2',
    question: 'A group of flamingos is called a ____.',
    labels: {
      'case-intro': 'Introduction',
      'case-write': 'Writing lies (loop)',
      'case-guess': 'Finding the truth (loop)',
      'case-final': 'Case closed (loop)',
    },
  },
  {
    id: 'thats-not-a-horse',
    title: 'That’s Not a Horse: the painter’s studio',
    icon: studioIcon(),
    stage: studioStage(),
    colours: studioColours,
    font: 'caveat-brush-latin-400-normal.woff2',
    question: 'What is it meant to be?',
    labels: {} as Record<string, string>,
  },
].map((game) => ({
  ...game,
  sounds: sounds(`../../games/${game.id}/ui/audio`, game.labels),
  face: `@font-face{font-family:'${game.id}';src:url(data:font/woff2;base64,${base64(`../../games/${game.id}/ui/fonts/${game.font}`)}) format('woff2')}`,
}));

const shared = sounds('shared/audio', { lobby: 'Lobby theme (loop)' });
const audio = [...shared, ...GAMES.flatMap((game) => game.sounds)];
const buttons = (list: { id: string }[]) =>
  `<div class="sounds">${list.map((cue) => `<span data-cue="${cue.id}"></span>`).join('')}</div>`;

const seats = Array.from({ length: CAST_SIZE }, (_, seat) => seat);
const cast = seats
  .map((seat) => `<figure>${castSvg(seat)}<figcaption>${castName(seat)}</figcaption></figure>`)
  .join('');
const moods = EXPRESSIONS.map(
  (mood) =>
    `<h3>${mood}</h3><div class="row">${seats.map((seat) => castSvg(seat, mood, `m-${seat}-${mood}`)).join('')}</div>`,
).join('');
const sitting = seats
  .map((seat) => `<div>${castSvg(seat, 'idle', `l-${seat}`)}<span>${castName(seat)}</span></div>`)
  .join('');
const SAMPLES = [
  ['English', 'The worst thing to say at a wedding?'],
  ['Deutsch', 'Größter Fehler beim Frühstück: Spaß mit Senf!'],
  ['Português', 'Não há pão? Então coma informação, João!'],
];

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Couch Chaos look and sound</title>
<meta name="claude:search" content="Preview of the art and audio of the party game Couch Chaos: eight cushion characters, the icon, place, lettering and colours of each game, and buttons that play the music and sound effects.">
<style>
${font('Chango', 'chango-latin-400-normal.woff2', 400)}
${font('Fredoka', 'fredoka-latin-600-normal.woff2', 600)}
${font('Nunito', 'nunito-latin-400-normal.woff2', 400)}
${font('Nunito', 'nunito-latin-700-normal.woff2', 700)}
${GAMES.map((game) => game.face).join('\n')}
body{margin:0;background:${COLOURS.night};color:${COLOURS.paper};font-family:${FONTS.text}}
main{max-width:1100px;margin:auto;padding:16px}
h1,h2,h3,.display{font-family:${FONTS.display};font-weight:600}
h1{font-size:clamp(2.4rem,8vw,4.5rem);color:${COLOURS.mustard};margin:.2em 0}
h3{text-transform:capitalize;margin:12px 0 4px}
.cast{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}
figure{margin:0;background:${COLOURS.paper};color:${COLOURS.ink};border-radius:18px;padding:12px;text-align:center;font:600 1.3rem ${FONTS.display}}
svg{display:block;width:100%;height:auto}
.row{display:grid;grid-template-columns:repeat(8,1fr);gap:6px;background:${COLOURS.paper};border-radius:14px;padding:8px}
.grey .cast,.grey .row,.grey .screen{filter:grayscale(1)}
.screen{position:relative;aspect-ratio:16/10;border-radius:14px;overflow:hidden;margin-bottom:16px;container-type:inline-size}
.screen>svg{position:absolute;inset:0;height:100%}
.on{position:absolute}
.seats{left:20%;right:20%;top:46%;display:grid;grid-template-columns:repeat(4,1fr);gap:1cqw}
.seats span{display:block;text-align:center;font:600 1.6cqw ${FONTS.display};color:${COLOURS.paper}}
.title{left:0;right:0;top:8%;text-align:center;font:600 7cqw ${FONTS.display};color:${COLOURS.mustard}}
.card{left:24%;right:24%;top:26%;background:${COLOURS.paper};color:${COLOURS.ink};border-radius:1.5cqw;padding:3cqw;text-align:center;font:600 3.6cqw ${FONTS.display};transform:rotate(-1.2deg);box-shadow:.6cqw .9cqw 0 #2a1e3347}
.icon{width:96px}
.game{display:flex;align-items:center;gap:14px}
button{font:700 1rem ${FONTS.text};border:0;border-radius:999px;padding:10px 18px;background:${COLOURS.mustard};color:${COLOURS.ink};cursor:pointer}
button[aria-pressed=true]{background:${COLOURS.tomato};color:${COLOURS.paper}}
.sounds{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 28px}
.samples p{background:${COLOURS.paper};color:${COLOURS.ink};border-radius:12px;padding:12px;margin:8px 0;font-size:1.2rem}
.swatches{display:flex;flex-wrap:wrap;gap:8px}
.swatches span{padding:18px 14px;border-radius:12px;border:2px solid ${COLOURS.paper}}
</style>
</head>
<body>
<main>
<h1>Couch Chaos</h1>
<p>Press a sound to play it, press again to stop. Loops repeat until you stop them.</p>
${GAMES.map(
  (game) => `<div class="game"><div class="icon">${game.icon}</div><h2>${game.title}</h2></div>
<div class="screen">${game.stage}<div class="on card" style="font-family:'${game.id}';background:${game.colours.panel};color:${game.colours['panel-text']}">${game.question}</div></div>
<div class="swatches">${Object.entries(game.colours)
    .filter(([name]) => !name.endsWith('-text'))
    .map(([, colour]) => `<span style="background:${colour}"></span>`)
    .join('')}</div>
${buttons(game.sounds)}`,
).join('')}
<h2>Lobby and shared sounds</h2>
<div class="screen">${lobbySvg()}<div class="on title">Couch Chaos</div><div class="on seats">${sitting}</div></div>
${buttons(shared)}
<h2>The cast</h2>
<p><button id="grey" aria-pressed="false">Show without colour</button></p>
<div class="cast">${cast}</div>
<h2>Moods</h2>
${moods}
<h2>Fonts</h2>
<div class="samples">${SAMPLES.map(([language, text]) => `<p><span class="display">${language}:</span> ${text} <b>ÄÖÜäöüß ãõáéíóúâêôàç</b></p>`).join('')}</div>
<h2>Colours</h2>
<div class="swatches">${Object.entries(COLOURS)
  .map(([name, colour]) => {
    const light = ['paper', 'mustard', 'cardboard'].includes(name);
    return `<span style="background:${colour};color:${light ? COLOURS.ink : COLOURS.paper}">${name}</span>`;
  })
  .join('')}</div>
</main>
<script>
const CUES = ${JSON.stringify(audio)};
let context;
const playing = new Map();
const decoded = new Map();
for (const cue of CUES) {
  const button = document.createElement('button');
  button.textContent = cue.label;
  button.setAttribute('aria-pressed', 'false');
  document.querySelector('[data-cue="' + cue.id + '"]').replaceWith(button);
  button.onclick = async () => {
    context ??= new AudioContext();
    await context.resume();
    const current = playing.get(cue.id);
    if (current) { current.stop(); playing.delete(cue.id); button.setAttribute('aria-pressed', 'false'); return; }
    if (!decoded.has(cue.id)) {
      const bytes = Uint8Array.from(atob(cue.data), (c) => c.charCodeAt(0));
      decoded.set(cue.id, await context.decodeAudioData(bytes.buffer));
    }
    const node = context.createBufferSource();
    node.buffer = decoded.get(cue.id);
    if (cue.loop) { node.loop = true; node.loopStart = cue.loop.start; node.loopEnd = cue.loop.end; }
    node.connect(context.destination);
    node.onended = () => { if (playing.get(cue.id) === node) { playing.delete(cue.id); button.setAttribute('aria-pressed', 'false'); } };
    node.start(0, cue.loop ? cue.loop.start : 0);
    playing.set(cue.id, node);
    button.setAttribute('aria-pressed', 'true');
  };
}
const grey = document.getElementById('grey');
grey.onclick = () => {
  const on = document.body.classList.toggle('grey');
  grey.setAttribute('aria-pressed', String(on));
};
</script>
</body>
</html>
`;

mkdirSync(join(root, 'out'), { recursive: true });
writeFileSync(join(root, 'out/preview.html'), html);
console.log(`out/preview.html  ${(html.length / 1024 / 1024).toFixed(2)} MB`);

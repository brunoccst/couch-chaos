# A look and sound for each game

Each game has its own place, icon, colours, lettering, scene change, music and effects, all
taken from what the game is about and all in the shared toon style. No two games share a place,
main colour or musical style. The cushions, the lobby and the plain font for names stay shared.

Everything below is optional and lives in the game's own `ui/` folder.

## Screens

Fields of `GameUi` (`packages/web/src/game-ui.ts`):

| Field                  | What it does                                                                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `backdrop()`           | The scenery, one SVG drawn once as a flat picture.                                                                                         |
| `icon()`               | A square SVG for the lobby.                                                                                                                |
| `colours`              | Replaces the shared colours. Export them from `ui/colours.ts` so they are tested for contrast. Names: `GAME_COLOURS` in `shared/theme.ts`. |
| `scene(view)`          | A string that changes when the scene change should play.                                                                                   |
| `finalTitle(language)` | The heading over the final ranking.                                                                                                        |
| `together`             | True if everyone wins or loses as one: the end shows no places.                                                                            |

Import a stylesheet in `ui/index.tsx` for lettering and shapes. It ships as the game's
`ui.css`. **Start every rule with `[data-game='<id>']`**: the lobby loads all games'
stylesheets at once. Fonts go in `ui/fonts/` with a `LICENSE-<font>.md`, are listed in
`ui/assets.json`, and need a family name no other game uses.

Hooks for the stylesheet:

- `.screen[data-game]` and `.phone[data-game]` are the pages while the game runs.
- `.phone-backdrop` is an empty layer behind a phone's page.
- `.scene-change` holds two `<i>` shapes over the shared screen. Give it `display: block`, start
  with the screen covered and move the shapes away within a second. Animate only `transform`
  and `opacity`. It is off in calm mode.
- `.cards li` has `data-kind` (`truth`, `lie` or `decoy`) and `data-fooled` once revealed.
- `.standings.ranking li` has `value` set to the player's place.

## Layout

Draw a running round with `Play` from `web/kit`: the main thing (question, drawing, answers) as
its children, the time and the instruction (`class="instruction"`) as `left`, and the done count
(`class="tally"`) with `DoneList` as `right`. Use the sides rather than a long thin line across
the screen. The text is fitted to the room, so size everything in `em`.

Show votes, points and counts with `Sticker` from `web/kit`: a large number with a word under it,
read out as one phrase. Put it in a card's `.result` row, or give it the class `corner`. Use
`DoneCount` for the done count. A game sets the sticker's colour with `sticker` in its colours.
Long names and both German and Portuguese words must fit, and the sticker must not make the
answers any smaller.

A game where players draw uses `Pad` and `Picture` from `web/kit`, and the drawing format in
`packages/core/src/drawing.ts`.

A game that needs to know how far into a stage it is reads `context.elapsedMs`, which leaves
pauses out. Bots that act later in a stage without anyone else doing anything need
`botsWaiting`.

## Sound

A game's score is a file in `tools/render-audio/src/games/`, listed in `games/index.ts`. Run
`npm run render-audio` and commit the files it writes. A cue in the game's own list replaces a
shared one with the same id, such as `countdown` or `page-flip`.

There is always some sound. Every moment has music: results and transitions keep a tune at 40%
of its volume, and a pause at 25%. While any other sound plays, the tune drops to 25%, and it
returns only when nothing else is playing. The introduction's music is at least as long as its pages.
`tools/render-audio/silence.test.ts` checks this for every game.

## Android

Large live drawings and clip paths froze the Android app. Draw scenery only through
`backdrop()`, and keep what moves to a few flat shapes.

## Answer ideas

Every game offers them (the rule is in `CLAUDE.md`).

1. Write at least 12 ideas for each question, in every language, in the game's content file.
2. Deal them when the question starts with `dealIdeas` (`packages/core/src/ideas.ts`), keep
   each player's in the state, and send a player only their own in `playerView`.
3. On the phone, put `IdeaPicker` from `web/kit` under the field.
4. Add the checks to `tools/content.test.ts`. An idea must never match the truth or one of the
   game's own false answers.

Where players draw, offer plain shapes to draw over, and give `IdeaPicker` a `show` that
pictures them.

Where players speak instead of typing, write 40 lines in every language in
`content/<game>/lines.json`, deal them with `dealIdeas` and show them with `SayLines` from
`web/kit`.

## Adding a game

Decide these from what the game is about, and check that no other game has the same place, main
colour or musical style:

1. The place the game happens in, and its icon.
2. Colours and the lettering for the question.
3. What the question and the answers are written on, and how one screen gives way to the next.
4. The musical style, a signature sound and a running gag.

Then:

- Compare it with the other games before building it. Write its `about.ts` (see
  `packages/core/src/about.ts`), take it out of `tools/compare/proposals.ts`, run
  `npm run compare` and update "Which games are most alike" in `docs/games/README.md`. A new
  filter word goes into `FILTERS`, every language in `packages/i18n` and the table's headings.
- Draw each running phase with `Play` (see Layout), so it can be read from the couch.
- Make the writing music long: at least three sections of eight bars with another instrument in
  front, and set `sectionSeconds` and `musicStart` so each round starts somewhere else.
- Add the game to `tools/preview-look/cli.ts` and run `npm run preview-look`.
- Add it to `tools/showcase` and `docs/games/README.md`, then run `npm run showcase`.
- Look at it with eight players, long answers and all three languages, at 1280x660 and 1920x1080.

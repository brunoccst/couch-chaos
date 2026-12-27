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

## Sound

A game's score is a file in `tools/render-audio/src/games/`, listed in `games/index.ts`. Run
`npm run render-audio` and commit the files it writes. A cue in the game's own list replaces a
shared one with the same id, such as `countdown` or `page-flip`.

## Android

Large live drawings and clip paths froze the Android app. Draw scenery only through
`backdrop()`, and keep what moves to a few flat shapes.

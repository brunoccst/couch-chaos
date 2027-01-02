# Couch Chaos

## Originality

Create our own names, rules, prompts, art, sounds and look. Don't copy text, characters, branding or design from existing party games.

## Compare every game

Before a new game is built, compare it with all the others: a proposal goes into `tools/compare/proposals.ts`, and a built game says what it is like in its `about.ts`. `npm run compare` writes both into the table in `docs/games/README.md`, and "Which games are most alike" below it is written by hand. The filter in "Choose a game" goes by the same files.

## Answer ideas in every game

Every game offers ready-made ideas wherever a player has to write, draw or speak: up to three, in all three languages, never the same for two players and never giving away the answer. Where a ready-made answer can't work, give the nearest help. How: `docs/game-looks.md`.

## Show every change

- Every change comes with images, animations and, where it has sound, a video with sound. Show them to me and wait for my approval before merging. A change with nothing to see or hear says so in one line.
- Every pull request includes the same media, so a reviewer can check the change from the pull request alone.
- Every feature has a demo in the documentation. Add demos to the existing pages (`docs/features`, `docs/games`), not a new page per feature.
- Pictures are WebP or PNG. Animations are animated WebP, not GIF, stored in the repository and linked. Sound comes as MP4 video, played by the page in `docs/index.html` (GitHub Pages). Keep files small and tell me their sizes.
- Use our own images, animations and sounds, or ones we have the right to publish. For anything owned by someone else, make a mock that looks and sounds very similar and never commit the original. If you can't tell who owns something, ask me.
- No personal or sensitive data in any picture, video or sound.
- The scripts that make the demos live in `tools/showcase` (`npm run showcase`). Change them with the feature.
- Tell me what you could not test yourself, such as how the sound plays on a real phone.

## Bots

Bot players fill empty seats. Each new game brings `botMove`, so that one person can play it. A bot only uses what its own phone would show.

## How we work

- Plan features, UI behaviour changes, and anything touching sync, data or many files first. Post the plan and wait for my OK.
- After approval, carry out the plan on Sonnet in a new session.
- Small fixes can go straight to a PR for my review.
- "Can you...?" is a question, not a request to do it.
- Give me commands in PowerShell, unless a step has to run on another platform.

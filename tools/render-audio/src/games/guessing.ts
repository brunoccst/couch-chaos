/** The score of a game of invented answers: an introduction, two loops and a finale. */
import { effectCues, loopCue, onceCue, type GameScore } from '../cue.ts';
import * as music from '../music.ts';
import type { Note } from '../synth.ts';

const EFFECTS = [
  'ballot-drop',
  'card-deal',
  'card-slap',
  'card-turn',
  'drum-roll',
  'fanfare',
  'player-done',
  'point-tick',
  'vote-land',
  'win-sting',
];

export function guessingScore(
  pack: GameScore['pack'],
  name: string,
  tunes: {
    intro(): Note[];
    write(): Note[];
    guess(): Note[];
    final(): Note[];
  },
): GameScore {
  const targets = {
    [`${name}-intro`]: -18,
    [`${name}-write`]: -20,
    [`${name}-guess`]: -21,
    [`${name}-final`]: -17,
  };
  const seconds = music.SHORT_BARS * music.BAR;
  return {
    pack,
    bpm: 60 / music.BEAT,
    barSeconds: music.BAR,
    introStepSeconds: music.INTRO_STEP,
    targets,
    cues: () => [
      onceCue(`${name}-intro`, pack, tunes.intro(), -18, 7, music.INTRO_BARS * music.BAR + 1),
      loopCue(`${name}-write`, pack, tunes.write(), -20, 8, seconds),
      loopCue(`${name}-guess`, pack, tunes.guess(), -21, 9, seconds),
      loopCue(`${name}-final`, pack, tunes.final(), -17, 10, seconds),
      ...effectCues(pack, (id) => EFFECTS.includes(id)),
    ],
  };
}

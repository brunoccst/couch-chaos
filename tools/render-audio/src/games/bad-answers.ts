import { effectCues, loopCue, onceCue, type GameScore } from '../cue.ts';
import * as music from '../music.ts';

const pack = 'games/bad-answers';
const targets = { intro: -18, answer: -20, 'answer-snare': -25, vote: -21, final: -17 };
const seconds = music.BARS * music.BAR;

/** Shared effects, which this game's package does not repeat. */
const shared = (id: string) => id.startsWith('pop-') || id === 'page-flip' || id === 'cheer';

export const badAnswers: GameScore = {
  pack,
  bpm: 60 / music.BEAT,
  barSeconds: music.BAR,
  introStepSeconds: music.INTRO_STEP,
  targets,
  cues: () => [
    onceCue('intro', pack, music.introMusic(), targets.intro, 6, music.INTRO_BARS * music.BAR + 1),
    loopCue('answer', pack, music.answerLoop(), targets.answer, 2, seconds),
    loopCue('answer-snare', pack, music.answerSnare(), targets['answer-snare'], 3, seconds),
    loopCue('vote', pack, music.voteLoop(), targets.vote, 4, seconds),
    loopCue('final', pack, music.finalLoop(), targets.final, 5, seconds),
    ...effectCues(pack, (id) => !shared(id)),
  ],
};

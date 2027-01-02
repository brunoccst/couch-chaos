/**
 * Games that are proposed and not built yet, so that the comparison table has them too. A
 * game that is built moves to an about.ts in its own folder.
 */
import type { About } from '../../packages/core/src/index.ts';

export interface Proposal extends About {
  name: string;
  /** `approved` to be built, or still only an `idea`. */
  state: 'approved' | 'idea';
}

export const PROPOSALS: Proposal[] = [
  {
    name: 'Have You Seen This Monster?',
    state: 'approved',
    intent: 'Succeed together in spite of the drawings',
    goal: 'Get the monster recognised',
    rules: 'Each draws one part from memory, one player finds it in a line-up',
    mechanic: 'Shared drawing from memory',
    points: 'The same for everyone',
    sides: 'All together',
    minutes: 8,
    filters: ['drawing', 'memory', 'no-typing', 'teamwork'],
  },
  {
    name: 'The Dragon Is Only Napping',
    state: 'approved',
    intent: 'Hold your nerve',
    goal: 'Carry off the most gold',
    rules: 'Hold to grab, let go before the dragon looks',
    mechanic: 'Timing and greed',
    points: 'The gold you keep; the dragon gets what is dropped',
    sides: 'One against the rest, in turns',
    minutes: 5,
    filters: ['no-typing'],
  },
  {
    name: 'It Was Straight a Minute Ago',
    state: 'approved',
    intent: 'Work together while everyone wants something else',
    goal: 'Get your secret wish without toppling the tower',
    rules: 'Add furniture in secret, talk, then guess a wish',
    mechanic: 'Secret wishes on a shared tower',
    points: '200 for your wish, 100 for guessing one, nothing if it falls',
    sides: 'Everyone for themselves, but all lose if it falls',
    minutes: 8,
    filters: ['talking', 'bluffing', 'no-typing', 'teamwork'],
  },
  {
    name: 'Roughly a Hippo',
    state: 'idea',
    intent: 'Trust your team’s bad guesses',
    goal: 'Be the closer team',
    rules: 'All guess a number; the team’s answer is its average',
    mechanic: 'Estimating as a team',
    points: 'For the closer team, extra for the best single guess',
    sides: 'Two teams',
    minutes: 8,
    filters: ['talking', 'no-typing', 'teamwork'],
  },
  {
    name: 'Who Did the Sound?',
    state: 'idea',
    intent: 'Make silly noises without embarrassment',
    goal: 'Make the favourite soundtrack',
    rules: 'Put sounds on a silent cartoon, then vote',
    mechanic: 'Build with sounds, then vote',
    points: '100 per vote',
    sides: 'Everyone for themselves',
    minutes: 10,
    filters: ['no-typing'],
  },
  {
    name: 'Marble Doesn’t Giggle',
    state: 'idea',
    intent: 'Get off the sofa',
    goal: 'Be recognisable while standing still',
    rules: 'Two or three pose as a scene, the rest pick its title',
    mechanic: 'Posing and guessing',
    points: 'For right guesses, for guessers and statues alike',
    sides: 'Changing groups',
    minutes: 8,
    filters: ['no-typing'],
  },
];

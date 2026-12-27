/** Scenery and introduction pictures, until the game gets its own. */
import { walkerSvg } from './art/walkers.ts';

export const backdrop = (): string =>
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1200"><rect width="1920" height="1200" fill="#1f7a78"/></svg>';

const STEPS: Record<string, [string, string, string]> = {
  watch: ['goose', 'tophat', 'balloon'],
  witness: ['fox', 'crown', 'lantern'],
  answer: ['frog', 'party', 'fish'],
  score: ['bear', 'chef', 'cake'],
};

export function introSvg(stepId: string): string {
  const walker = walkerSvg(...(STEPS[stepId] ?? STEPS['watch']!)).replace(
    'width="300" height="420"',
    'x="130" y="0" width="140" height="196"',
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200">${walker}</svg>`;
}

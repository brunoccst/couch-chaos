/** Plain stand-ins until the game gets its own pictures. */
import { castSvg } from '@couch-chaos/web/art/cast';

const picture = (content: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200">${content}</svg>`;

export const backdrop = (): string =>
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1200"><rect width="1920" height="1200" fill="#4a2f22"/></svg>';

const SEATS: Record<string, number> = { charge: 2, evidence: 5, argue: 0, vote: 7 };

export const introSvg = (stepId: string): string =>
  picture(
    castSvg(SEATS[stepId] ?? 0, 'done', `court-${stepId}`, 'close').replace(
      '<svg ',
      '<svg overflow="visible" x="115" y="15" width="170" height="170" ',
    ),
  );

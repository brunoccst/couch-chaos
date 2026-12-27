import type { Language } from '@couch-chaos/core';
import { TEXTS } from '../src/texts.ts';

const INTRO_TEXT = {
  charge: 'introCharge',
  evidence: 'introEvidence',
  argue: 'introArgue',
  vote: 'introVote',
} as const;

export function introText(stepId: string, language: Language): string {
  return TEXTS[language][INTRO_TEXT[stepId as keyof typeof INTRO_TEXT]];
}

export function howToPlay(language: Language): string[] {
  return Object.values(INTRO_TEXT).map((key) => TEXTS[language][key]);
}

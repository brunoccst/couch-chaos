/** Lines to read out, for games where the answer is spoken. There is nothing to tap. */
import type { Language } from '@couch-chaos/core';
import { MESSAGES } from '@couch-chaos/i18n';
import { Bulb } from './bulb.tsx';
import './say.css';

interface SayLinesProps {
  lines: readonly string[];
  language: Language;
  /** The language of the lines, where it is not the phone's. */
  lang?: Language;
}

export function SayLines({ lines, language, lang = language }: SayLinesProps) {
  if (lines.length === 0) return null;
  return (
    <section class="say">
      <p>
        <Bulb /> {MESSAGES[language].sayOutLoud}
      </p>
      <ul lang={lang}>
        {lines.map((line) => (
          <li key={line}>
            <q>{line}</q>
          </li>
        ))}
      </ul>
    </section>
  );
}

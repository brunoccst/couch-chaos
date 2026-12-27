import type { Language } from '@couch-chaos/core';

interface Named {
  id: string;
  names: Record<string, string>;
}

/** A game's translated name, followed by its English one where the two differ. */
export function GameName({ game, language }: { game: Named; language: Language }) {
  const { local, english } = namesOf(game, language);
  return (
    <>
      {local}
      {english && (
        <>
          {' '}
          {/* Kept in one piece, so that a long name breaks before it. */}
          <span class="english">({english})</span>
        </>
      )}
    </>
  );
}

export function gameName(game: Named, language: Language): string {
  const { local, english } = namesOf(game, language);
  return english ? `${local} (${english})` : local;
}

function namesOf({ id, names }: Named, language: Language) {
  const local = names[language] ?? names['en'] ?? id;
  const english = names['en'];
  return { local, english: english && english !== local ? english : null };
}

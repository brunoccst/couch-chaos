/** Every game, and how it reaches players. Building the packages and the apps both read this. */

export interface Game {
  /** From the repository root: the game's folder, with src/rules.ts and ui/index.tsx. */
  folder: string;
  /** From the repository root: the file that holds its editable content. */
  content: string;
  names: Record<string, string>;
  /**
   * `app`: carried inside the apps and published. `download`: only published, so players get it
   * from the lobby's list. `later`: still being made, so neither; only the tests see it.
   */
  ships: 'app' | 'download' | 'later';
}

export const GAMES: Record<string, Game> = {
  'bad-answers': {
    folder: 'packages/games/bad-answers',
    content: 'content/prompts.json',
    names: { en: 'Bad Answers Only', de: 'Nur schlechte Antworten', 'pt-BR': 'Só respostas ruins' },
    ships: 'app',
  },
  'suspiciously-true': {
    folder: 'packages/games/suspiciously-true',
    content: 'content/suspiciously-true/facts.json',
    names: { en: 'Suspiciously True', de: 'Verdächtig wahr', 'pt-BR': 'Suspeito, mas verdade' },
    ships: 'app',
  },
  'thats-not-a-horse': {
    folder: 'packages/games/thats-not-a-horse',
    content: 'content/thats-not-a-horse/prompts.json',
    names: { en: 'That’s Not a Horse', de: 'Das ist kein Pferd', 'pt-BR': 'Isso não é um cavalo' },
    ships: 'app',
  },
  'nobody-leaves-the-attic': {
    folder: 'packages/games/nobody-leaves-the-attic',
    content: 'content/nobody-leaves-the-attic/stories.json',
    names: {
      en: 'Nobody Leaves the Attic',
      de: 'Niemand verlässt den Dachboden',
      'pt-BR': 'Ninguém sai do sótão',
    },
    ships: 'download',
  },
  'couch-court': {
    folder: 'packages/games/couch-court',
    content: 'content/couch-court/cases.json',
    names: { en: 'Couch Court', de: 'Das Sofagericht', 'pt-BR': 'Tribunal do Sofá' },
    ships: 'download',
  },
  'i-saw-everything': {
    folder: 'packages/games/i-saw-everything',
    content: 'content/i-saw-everything/parade.json',
    names: { en: 'I Saw Everything', de: 'Ich hab alles gesehen', 'pt-BR': 'Eu vi tudo' },
    ships: 'download',
  },
  'hands-off-the-cake': {
    folder: 'packages/games/hands-off-the-cake',
    content: 'content/hands-off-the-cake/treats.json',
    names: { en: 'Hands Off the Cake', de: 'Finger weg vom Kuchen', 'pt-BR': 'Tira a mão do bolo' },
    ships: 'download',
  },
  'that-wasnt-me': {
    folder: 'packages/games/that-wasnt-me',
    content: 'content/that-wasnt-me/questions.json',
    names: { en: 'That Wasn’t Me', de: 'Das war ich nicht', 'pt-BR': 'Não fui eu' },
    ships: 'download',
  },
};

/** The ids of the games that the apps carry. */
export const APP_GAMES = Object.keys(GAMES).filter((id) => GAMES[id]!.ships === 'app');

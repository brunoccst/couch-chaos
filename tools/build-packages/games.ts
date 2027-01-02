/** Every game, and how it reaches players. Building the packages and the apps both read this. */

export interface Game {
  /** From the repository root: the game's folder, with src/rules.ts and ui/index.tsx. */
  folder: string;
  /** From the repository root: the file that holds its editable content. */
  content: string;
  names: Record<string, string>;
  /**
   * The file in the game's folder that draws its lobby icon, and the name it exports it by.
   * The lobby shows it, with the steps from ui/how-to.ts, before the game is downloaded.
   */
  icon: [file: string, name: string];
  /**
   * `download`: published, so players get it from the lobby's list. `later`: still being made,
   * so only the tests see it. The apps carry no games.
   */
  ships: 'download' | 'later';
}

export const GAMES: Record<string, Game> = {
  'bad-answers': {
    folder: 'packages/games/bad-answers',
    content: 'content/prompts.json',
    names: { en: 'Bad Answers Only', de: 'Nur schlechte Antworten', 'pt-BR': 'Só respostas ruins' },
    icon: ['ui/art/icon.ts', 'iconSvg'],
    ships: 'download',
  },
  'suspiciously-true': {
    folder: 'packages/games/suspiciously-true',
    content: 'content/suspiciously-true/facts.json',
    names: { en: 'Suspiciously True', de: 'Verdächtig wahr', 'pt-BR': 'Suspeito, mas verdade' },
    icon: ['ui/art/icon.ts', 'iconSvg'],
    ships: 'download',
  },
  'thats-not-a-horse': {
    folder: 'packages/games/thats-not-a-horse',
    content: 'content/thats-not-a-horse/prompts.json',
    names: { en: 'That’s Not a Horse', de: 'Das ist kein Pferd', 'pt-BR': 'Isso não é um cavalo' },
    icon: ['ui/art/icon.ts', 'iconSvg'],
    ships: 'download',
  },
  'nobody-leaves-the-attic': {
    folder: 'packages/games/nobody-leaves-the-attic',
    content: 'content/nobody-leaves-the-attic/stories.json',
    names: {
      en: 'Nobody Leaves the Attic',
      de: 'Niemand verlässt den Dachboden',
      'pt-BR': 'Ninguém sai do sótão',
    },
    icon: ['ui/art.ts', 'icon'],
    ships: 'download',
  },
  'couch-court': {
    folder: 'packages/games/couch-court',
    content: 'content/couch-court/cases.json',
    names: { en: 'Couch Court', de: 'Das Sofagericht', 'pt-BR': 'Tribunal do Sofá' },
    icon: ['ui/art.ts', 'icon'],
    ships: 'download',
  },
  'i-saw-everything': {
    folder: 'packages/games/i-saw-everything',
    content: 'content/i-saw-everything/parade.json',
    names: { en: 'I Saw Everything', de: 'Ich hab alles gesehen', 'pt-BR': 'Eu vi tudo' },
    icon: ['ui/art.ts', 'icon'],
    ships: 'download',
  },
  'hands-off-the-cake': {
    folder: 'packages/games/hands-off-the-cake',
    content: 'content/hands-off-the-cake/treats.json',
    names: { en: 'Hands Off the Cake', de: 'Finger weg vom Kuchen', 'pt-BR': 'Tira a mão do bolo' },
    icon: ['ui/art/icon.ts', 'iconSvg'],
    ships: 'download',
  },
  'have-you-seen-this-monster': {
    folder: 'packages/games/have-you-seen-this-monster',
    content: 'content/have-you-seen-this-monster/monsters.json',
    names: {
      en: 'Have You Seen This Monster?',
      de: 'Wer hat dieses Monster gesehen?',
      'pt-BR': 'Você viu este monstro?',
    },
    icon: ['ui/art.ts', 'icon'],
    ships: 'download',
  },
  'the-dragon-is-only-napping': {
    folder: 'packages/games/the-dragon-is-only-napping',
    content: 'content/the-dragon-is-only-napping/caves.json',
    names: {
      en: 'The Dragon Is Only Napping',
      de: 'Der Drache macht nur ein Nickerchen',
      'pt-BR': 'O dragão só está cochilando',
    },
    icon: ['ui/art.ts', 'icon'],
    ships: 'download',
  },
  'it-was-straight-a-minute-ago': {
    folder: 'packages/games/it-was-straight-a-minute-ago',
    content: 'content/it-was-straight-a-minute-ago/sites.json',
    names: {
      en: 'It Was Straight a Minute Ago',
      de: 'Eben stand er noch gerade',
      'pt-BR': 'Estava reto agora há pouco',
    },
    icon: ['ui/art.ts', 'icon'],
    ships: 'download',
  },
  'that-wasnt-me': {
    folder: 'packages/games/that-wasnt-me',
    content: 'content/that-wasnt-me/questions.json',
    names: { en: 'That Wasn’t Me', de: 'Das war ich nicht', 'pt-BR': 'Não fui eu' },
    icon: ['ui/art/icon.ts', 'iconSvg'],
    ships: 'download',
  },
};

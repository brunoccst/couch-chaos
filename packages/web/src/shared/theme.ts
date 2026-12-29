/** Colours and fonts of the cartoon look. */
export const COLOURS = {
  ink: '#21162b',
  paper: '#fff6e5',
  cardboard: '#c89b6d',
  cardboardDark: '#8c6239',
  curtain: '#8e2f3c',
  curtainDark: '#6c1f2d',
  night: '#2f2545',
  mustard: '#f2b134',
  tomato: '#c73f28',
  teal: '#1f7a78',
} as const;

/** Every text and background pair the pages may use. Each passes WCAG AA (4.5:1). */
export const TEXT_PAIRS: readonly [text: keyof typeof COLOURS, on: keyof typeof COLOURS][] = [
  ['ink', 'paper'],
  ['ink', 'mustard'],
  ['ink', 'cardboard'],
  ['paper', 'night'],
  ['paper', 'curtain'],
  ['paper', 'curtainDark'],
  ['paper', 'teal'],
  ['paper', 'tomato'],
  ['mustard', 'night'],
];

/**
 * The colours a game may replace, as CSS variables of the same names. Panels hold the question
 * and the answers, strips hold loose text on the scenery, and accents are buttons.
 */
export const GAME_COLOURS = {
  strip: COLOURS.night,
  'strip-text': COLOURS.paper,
  panel: COLOURS.paper,
  'panel-text': COLOURS.ink,
  accent: COLOURS.mustard,
  'accent-text': COLOURS.ink,
  phone: COLOURS.night,
  'phone-text': COLOURS.paper,
  sticker: '#8f1626',
  'sticker-text': '#ffffff',
} as const;

export type GameColours = Partial<Record<keyof typeof GAME_COLOURS, string>>;

/** Text and background of each pair a game can colour. */
export const GAME_TEXT_PAIRS: readonly [
  text: keyof typeof GAME_COLOURS,
  on: keyof typeof GAME_COLOURS,
][] = [
  ['strip-text', 'strip'],
  ['panel-text', 'panel'],
  ['accent-text', 'accent'],
  ['phone-text', 'phone'],
  ['sticker-text', 'sticker'],
];

export const FONTS = {
  title: "'Chango', system-ui, sans-serif",
  display: "'Fredoka', system-ui, sans-serif",
  text: "'Nunito', system-ui, sans-serif",
} as const;

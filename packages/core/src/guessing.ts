/** Rules shared by the games in which players invent answers to hide the true one. */
import type { PlayerId } from './lobby.ts';

/** At least this many answers to choose from, the true one included. */
export const MIN_CHOICES = 5;

/** Leading words that do not change what an answer means, in all three languages. */
const ARTICLES = new Set(
  'a an the der die das den dem des ein eine einen einem einer eines o os as um uma uns umas'.split(
    ' ',
  ),
);

/** An answer without capitals, accents, punctuation, spaces and articles. */
export function comparable(text: string): string {
  const words = text
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '');
  const kept = words.filter((word) => !ARTICLES.has(word));
  // An answer of only symbols or only articles still has to differ from another one.
  return (kept.length > 0 ? kept : words).join('') || text.trim();
}

/** Letters changed, added, removed or swapped with the next one. */
function distance(a: string, b: string): number {
  const rows: number[][] = [Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const change = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(rows[i - 1]![j]! + 1, row[j - 1]! + 1, rows[i - 1]![j - 1]! + change);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, rows[i - 2]![j - 2]! + 1);
      }
      row.push(best);
    }
    rows.push(row);
  }
  return rows[a.length]![b.length]!;
}

/** The same answer, allowing a small typo in longer ones. Numbers have to match exactly. */
export function nearlySame(a: string, b: string): boolean {
  const x = comparable(a);
  const y = comparable(b);
  if (x === y) return true;
  if (x.replace(/\D/g, '') !== y.replace(/\D/g, '')) return false;
  const length = Math.max(x.length, y.length);
  const allowed = length <= 4 ? 0 : length <= 8 ? 1 : 2;
  return allowed > 0 && distance(x, y) <= allowed;
}

/** A final full stop would tell answers apart. */
export function answerText(text: string): string {
  return text.replace(/[.\s]+$/u, '');
}

export function shuffle<Item>(items: readonly Item[], random: () => number): Item[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  return next;
}

export interface Choice {
  /** Given out after shuffling, so it says nothing about where the answer came from. */
  id: string;
  text: string;
  kind: 'truth' | 'lie' | 'decoy';
  /** Who wrote it. Two players who wrote the same share a card. */
  authors: PlayerId[];
}

/**
 * The cards to choose from: the true answer, the players' lies, and enough of the game's own
 * false answers to make MIN_CHOICES.
 */
export function makeChoices(options: {
  truth: string;
  lies: readonly { playerId: PlayerId; text: string }[];
  decoys: readonly string[];
  random: () => number;
  idPrefix: string;
}): Choice[] {
  const cards: Omit<Choice, 'id'>[] = [{ text: options.truth, kind: 'truth', authors: [] }];
  for (const { playerId, text } of options.lies) {
    const same = cards.find(
      (card) => card.kind === 'lie' && comparable(card.text) === comparable(text),
    );
    if (same) same.authors.push(playerId);
    else cards.push({ text, kind: 'lie', authors: [playerId] });
  }
  for (const text of shuffle(options.decoys, options.random)) {
    if (cards.length >= MIN_CHOICES) break;
    if (cards.some((card) => nearlySame(card.text, text))) continue;
    cards.push({ text, kind: 'decoy', authors: [] });
  }
  return shuffle(cards, options.random).map((card, i) => ({
    id: `${options.idPrefix}-${i}`,
    ...card,
  }));
}

/** Who picked a card. */
export function pickedBy(picks: Record<PlayerId, string>, cardId: string): PlayerId[] {
  return Object.keys(picks).filter((id) => picks[id] === cardId);
}

/** The cards that fooled someone, fewest first, and the true one last. */
export function revealOrderOf(cards: readonly Choice[], picks: Record<PlayerId, string>): string[] {
  const fooled = cards
    .filter((card) => card.kind !== 'truth' && pickedBy(picks, card.id).length > 0)
    .sort((a, b) => pickedBy(picks, a.id).length - pickedBy(picks, b.id).length);
  return [...fooled, ...cards.filter((card) => card.kind === 'truth')].map((card) => card.id);
}

/** Adds one question's laughs to the authors of the answers that got them. */
export function addLaughs(
  totals: Record<PlayerId, number>,
  laughs: Record<PlayerId, string>,
  cards: readonly Choice[],
): Record<PlayerId, number> {
  const next = { ...totals };
  for (const cardId of Object.values(laughs)) {
    for (const author of cards.find((card) => card.id === cardId)?.authors ?? []) {
      next[author] = (next[author] ?? 0) + 1;
    }
  }
  return next;
}

/**
 * True if no player here can still give a laugh. Only players who picked an answer, and those
 * in `alsoMay`, ever can.
 */
export function laughsAreIn(
  state: { participants: readonly PlayerId[]; laughs: Record<PlayerId, string> },
  players: readonly { id: PlayerId; connected: boolean }[],
  cards: readonly Choice[],
): boolean {
  return players.every(
    ({ id, connected }) =>
      !connected ||
      !state.participants.includes(id) ||
      state.laughs[id] !== undefined ||
      cards.every((card) => card.authors.includes(id)),
  );
}

/** A record without the entries of players who are no longer there. */
export function onlyPlayers<Value>(
  record: Record<PlayerId, Value>,
  present: ReadonlySet<PlayerId>,
): Record<PlayerId, Value> {
  return Object.fromEntries(Object.entries(record).filter(([id]) => present.has(id)));
}

/** A lie that nobody is left to have written leaves the table. */
export function cardsOfPlayers(cards: readonly Choice[], present: ReadonlySet<PlayerId>): Choice[] {
  return cards
    .map((card) => ({ ...card, authors: card.authors.filter((id) => present.has(id)) }))
    .filter((card) => card.kind !== 'lie' || card.authors.length > 0);
}

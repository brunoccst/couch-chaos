/** The words of this game, in each language of the pages. */
import { fill } from '@couch-chaos/i18n';
import type { Language } from '@couch-chaos/core';
import type { Kind, Wish } from './wishes.ts';

interface Furniture {
  name: string;
  /** With its article, as in "a piano on the top floor". */
  one: string;
  many: string;
}

const en = {
  length: 'Towers',
  introBuild:
    'Build one tower together. On each floor, secretly pick one of three things and a side.',
  introLean:
    'They all drop at once, and the tower leans. If one side gets too heavy, it falls and nobody scores.',
  introWish: 'Your phone shows a secret wish for the tower. Make it come true without toppling it.',
  introGuess:
    'Before the top floor, talk it over and guess one player’s wish. Right guesses score too.',
  towerOf: 'Tower {tower} of {towers} · Floor {floor} of {floors}',
  startTitle: 'A new tower at {site}',
  pickTitle: 'What goes on floor {floor}?',
  dropTitle: 'Floor {floor} is down',
  talkTitle: 'Who wants what?',
  guessTitle: 'Guess a wish!',
  fellTitle: 'It was straight a minute ago!',
  stoodTitle: 'Still standing!',
  readWish: 'Read your secret wish on your phone.',
  pickNow: 'Pick a thing and a side on your phone.',
  watchTower: 'Watch the tower.',
  talkNow: 'Talk it over. Defend yourselves!',
  guessNow: 'Guess on your phone.',
  left: 'Left',
  right: 'Right',
  falls: 'It falls if one side is more than {limit} heavier.',
  weights: 'Weights',
  yourWish: 'Your secret wish',
  pickAsk: 'Add one thing',
  toLeft: '◀ Left',
  toRight: 'Right ▶',
  heavy: 'weighs {weight}',
  placed: 'Yours: {thing}, {side}.',
  leftSide: 'on the left',
  rightSide: 'on the right',
  guessAsk: 'What does {name} wish for?',
  guessedNow: 'Guess noted.',
  guessSoon: 'Next you will guess what {name} wishes for.',
  met: 'Your wish came true!',
  unmet: 'Your wish did not come true.',
  rightGuess: 'You guessed right.',
  nobody: 'The tower fell, so nobody scores.',
  youGot: 'You got {points} points.',
  guessedBy: 'guessed by {names}',
  ending: 'The finest builders',
  furniture: {
    piano: { name: 'Piano', one: 'a piano', many: 'pianos' },
    bathtub: { name: 'Bathtub', one: 'a bathtub', many: 'bathtubs' },
    sofa: { name: 'Sofa', one: 'a sofa', many: 'sofas' },
    fridge: { name: 'Fridge', one: 'a fridge', many: 'fridges' },
    lamp: { name: 'Lamp', one: 'a lamp', many: 'lamps' },
  } as Record<Kind, Furniture>,
  wishSide: 'At least {count} {things} {side}',
  wishTotal: 'At least {count} {things} in the tower',
  wishTop: '{thing} on the top floor',
  wishHeavyLeft: 'The left side ends up heavier',
  wishHeavyRight: 'The right side ends up heavier',
  wishLevel: 'Both sides end up level (1 apart at most)',
};

export type GameTexts = typeof en;

const de: GameTexts = {
  length: 'Türme',
  introBuild:
    'Baut zusammen einen Turm. Wählt in jedem Stock heimlich eins von drei Dingen und eine Seite.',
  introLean:
    'Alles fällt zugleich hinein, und der Turm neigt sich. Wird eine Seite zu schwer, kippt er und niemand punktet.',
  introWish: 'Dein Handy zeigt einen geheimen Wunsch. Erfülle ihn, ohne den Turm umzuwerfen.',
  introGuess:
    'Vor dem obersten Stock wird geredet und ein Wunsch erraten. Richtig geraten bringt auch Punkte.',
  towerOf: 'Turm {tower} von {towers} · Stock {floor} von {floors}',
  startTitle: 'Ein neuer Turm: {site}',
  pickTitle: 'Was kommt in Stock {floor}?',
  dropTitle: 'Stock {floor} steht',
  talkTitle: 'Wer will was?',
  guessTitle: 'Ratet einen Wunsch!',
  fellTitle: 'Eben stand er noch gerade!',
  stoodTitle: 'Er steht noch!',
  readWish: 'Lest euren geheimen Wunsch am Handy.',
  pickNow: 'Wählt am Handy ein Ding und eine Seite.',
  watchTower: 'Schaut auf den Turm.',
  talkNow: 'Redet darüber. Verteidigt euch!',
  guessNow: 'Ratet am Handy.',
  left: 'Links',
  right: 'Rechts',
  falls: 'Er kippt, wenn eine Seite um mehr als {limit} schwerer ist.',
  weights: 'Gewichte',
  yourWish: 'Dein geheimer Wunsch',
  pickAsk: 'Stell ein Ding dazu',
  toLeft: '◀ Links',
  toRight: 'Rechts ▶',
  heavy: 'wiegt {weight}',
  placed: 'Deins: {thing}, {side}.',
  leftSide: 'links',
  rightSide: 'rechts',
  guessAsk: 'Was wünscht sich {name}?',
  guessedNow: 'Notiert.',
  guessSoon: 'Gleich rätst du, was sich {name} wünscht.',
  met: 'Dein Wunsch ist wahr geworden!',
  unmet: 'Dein Wunsch ist nicht wahr geworden.',
  rightGuess: 'Richtig geraten.',
  nobody: 'Der Turm ist gefallen, also punktet niemand.',
  youGot: 'Du bekommst {points} Punkte.',
  guessedBy: 'erraten von {names}',
  ending: 'Die besten Baumeister',
  furniture: {
    piano: { name: 'Klavier', one: 'ein Klavier', many: 'Klaviere' },
    bathtub: { name: 'Badewanne', one: 'eine Badewanne', many: 'Badewannen' },
    sofa: { name: 'Sofa', one: 'ein Sofa', many: 'Sofas' },
    fridge: { name: 'Kühlschrank', one: 'ein Kühlschrank', many: 'Kühlschränke' },
    lamp: { name: 'Lampe', one: 'eine Lampe', many: 'Lampen' },
  },
  wishSide: 'Mindestens {count} {things} {side}',
  wishTotal: 'Mindestens {count} {things} im Turm',
  wishTop: '{thing} im obersten Stock',
  wishHeavyLeft: 'Die linke Seite ist am Ende schwerer',
  wishHeavyRight: 'Die rechte Seite ist am Ende schwerer',
  wishLevel: 'Beide Seiten gleich (höchstens 1 Unterschied)',
};

const ptBR: GameTexts = {
  length: 'Torres',
  introBuild:
    'Construam juntos uma torre. Em cada andar, escolha em segredo uma de três coisas e um lado.',
  introLean:
    'Tudo cai ao mesmo tempo, e a torre se inclina. Se um lado pesar demais, ela cai e ninguém pontua.',
  introWish: 'Seu celular mostra um desejo secreto para a torre. Realize-o sem derrubá-la.',
  introGuess:
    'Antes do último andar, conversem e adivinhem o desejo de alguém. Acertar também vale pontos.',
  towerOf: 'Torre {tower} de {towers} · Andar {floor} de {floors}',
  startTitle: 'Uma torre nova: {site}',
  pickTitle: 'O que vai no andar {floor}?',
  dropTitle: 'Andar {floor} pronto',
  talkTitle: 'Quem quer o quê?',
  guessTitle: 'Adivinhem um desejo!',
  fellTitle: 'Estava reto agora há pouco!',
  stoodTitle: 'Continua de pé!',
  readWish: 'Leia seu desejo secreto no celular.',
  pickNow: 'Escolha uma coisa e um lado no celular.',
  watchTower: 'Olhem a torre.',
  talkNow: 'Conversem. Defendam-se!',
  guessNow: 'Adivinhe no celular.',
  left: 'Esquerda',
  right: 'Direita',
  falls: 'Ela cai se um lado pesar mais de {limit} que o outro.',
  weights: 'Pesos',
  yourWish: 'Seu desejo secreto',
  pickAsk: 'Coloque uma coisa',
  toLeft: '◀ Esquerda',
  toRight: 'Direita ▶',
  heavy: 'peso {weight}',
  placed: 'Você colocou: {thing}, {side}.',
  leftSide: 'à esquerda',
  rightSide: 'à direita',
  guessAsk: 'O que {name} deseja?',
  guessedNow: 'Palpite anotado.',
  guessSoon: 'Em seguida você vai adivinhar o desejo de {name}.',
  met: 'Seu desejo se realizou!',
  unmet: 'Seu desejo não se realizou.',
  rightGuess: 'Você acertou o palpite.',
  nobody: 'A torre caiu, então ninguém pontua.',
  youGot: 'Você ganhou {points} pontos.',
  guessedBy: 'adivinhado por {names}',
  ending: 'Os melhores construtores',
  furniture: {
    piano: { name: 'Piano', one: 'um piano', many: 'pianos' },
    bathtub: { name: 'Banheira', one: 'uma banheira', many: 'banheiras' },
    sofa: { name: 'Sofá', one: 'um sofá', many: 'sofás' },
    fridge: { name: 'Geladeira', one: 'uma geladeira', many: 'geladeiras' },
    lamp: { name: 'Luminária', one: 'uma luminária', many: 'luminárias' },
  },
  wishSide: 'Pelo menos {count} {things} {side}',
  wishTotal: 'Pelo menos {count} {things} na torre',
  wishTop: '{thing} no último andar',
  wishHeavyLeft: 'O lado esquerdo termina mais pesado',
  wishHeavyRight: 'O lado direito termina mais pesado',
  wishLevel: 'Os dois lados terminam iguais (1 de diferença no máximo)',
};

export const TEXTS: Record<Language, GameTexts> = { en, de, 'pt-BR': ptBR };

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** A wish as a sentence in one language. */
export function wishText(wish: Wish, language: Language): string {
  const text = TEXTS[language];
  switch (wish.type) {
    case 'side':
      return fill(text.wishSide, {
        count: String(wish.count),
        things: text.furniture[wish.kind].many,
        side: wish.side === 'left' ? text.leftSide : text.rightSide,
      });
    case 'total':
      return fill(text.wishTotal, {
        count: String(wish.count),
        things: text.furniture[wish.kind].many,
      });
    case 'top':
      return capital(fill(text.wishTop, { thing: text.furniture[wish.kind].one }));
    case 'heavy':
      return wish.side === 'left' ? text.wishHeavyLeft : text.wishHeavyRight;
    case 'level':
      return text.wishLevel;
  }
}

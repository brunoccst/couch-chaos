/** The words of this game, in each language of the pages. */
import type { Language } from '@couch-chaos/core';

const en = {
  takeABow: 'Take a bow!',
  roundOf: 'Round {round} of {rounds}',
  answerNow: 'Write your answer on your phone.',
  voteNow: 'Vote for your favourite on your phone.',
  noAnswers: 'Nobody answered this time.',
  votes: 'Votes: {votes}',
  oneVote: 'vote',
  manyVotes: 'votes',
  points: '+{points}',
  winner: 'Winner',
  waitingForOthers: 'Waiting for the others…',
  yourAnswer: 'Your answer',
  send: 'Send',
  sent: 'Sent!',
  pickFavourite: 'Pick your favourite',
  yours: 'yours',
  voted: 'Vote counted.',
  youGot: 'You got {points} points.',
  introWrite: 'You get a prompt. Write the worst helpful answer you can.',
  introAnonymous: 'Everyone’s answers appear without names.',
  introVote: 'Vote for your favourite. You can’t pick your own.',
  introScore: 'Each vote is worth 100 points. Most points after the last round wins.',
};

export type GameTexts = typeof en;

const de: GameTexts = {
  takeABow: 'Verbeugt euch!',
  roundOf: 'Runde {round} von {rounds}',
  answerNow: 'Schreib deine Antwort auf dem Handy.',
  voteNow: 'Stimm auf dem Handy für deinen Favoriten.',
  noAnswers: 'Diesmal hat niemand geantwortet.',
  votes: 'Stimmen: {votes}',
  oneVote: 'Stimme',
  manyVotes: 'Stimmen',
  points: '+{points}',
  winner: 'Gewonnen',
  waitingForOthers: 'Warte auf die anderen…',
  yourAnswer: 'Deine Antwort',
  send: 'Senden',
  sent: 'Abgeschickt!',
  pickFavourite: 'Wähl deinen Favoriten',
  yours: 'deine',
  voted: 'Stimme gezählt.',
  youGot: 'Du hast {points} Punkte bekommen.',
  introWrite: 'Du bekommst eine Aufgabe. Schreib die schlechteste hilfreiche Antwort.',
  introAnonymous: 'Alle Antworten erscheinen ohne Namen.',
  introVote: 'Stimm für deinen Favoriten. Die eigene Antwort zählt nicht.',
  introScore: 'Jede Stimme bringt 100 Punkte. Wer nach der letzten Runde die meisten hat, gewinnt.',
};

const ptBR: GameTexts = {
  takeABow: 'Hora dos aplausos!',
  roundOf: 'Rodada {round} de {rounds}',
  answerNow: 'Escreva sua resposta no celular.',
  voteNow: 'Vote na sua favorita pelo celular.',
  noAnswers: 'Ninguém respondeu desta vez.',
  votes: 'Votos: {votes}',
  oneVote: 'voto',
  manyVotes: 'votos',
  points: '+{points}',
  winner: 'Venceu',
  waitingForOthers: 'Esperando os outros…',
  yourAnswer: 'Sua resposta',
  send: 'Enviar',
  sent: 'Enviada!',
  pickFavourite: 'Escolha sua favorita',
  yours: 'sua',
  voted: 'Voto contado.',
  youGot: 'Você ganhou {points} pontos.',
  introWrite: 'Você recebe um tema. Escreva a pior resposta prestativa que conseguir.',
  introAnonymous: 'As respostas de todos aparecem sem nomes.',
  introVote: 'Vote na sua favorita. Na sua não vale.',
  introScore: 'Cada voto vale 100 pontos. Vence quem tiver mais no fim da última rodada.',
};

export const TEXTS: Record<Language, GameTexts> = { en, de, 'pt-BR': ptBR };

export function voteWord(text: GameTexts, votes: number): string {
  return votes === 1 ? text.oneVote : text.manyVotes;
}

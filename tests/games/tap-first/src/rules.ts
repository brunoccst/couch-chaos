/** A test game: whoever taps first gets a point. Never published. */
import type { GameDefinition, GameModule, PlayerId } from '@couch-chaos/core';

interface State {
  word: string;
  winner: PlayerId | null;
}

const module = (word: string): GameModule<State, true, State, State> => ({
  id: 'tap-first',
  introSteps: [],
  parseCommand: (data) => (data === 'tap' ? true : null),
  start: () => ({
    state: { word, winner: null },
    effects: [{ type: 'timer', durationMs: 60_000 }],
  }),
  handle(state, event) {
    if (event.type === 'command' && state.winner === null) {
      return {
        state: { ...state, winner: event.playerId },
        effects: [
          { type: 'award', playerId: event.playerId, points: 1 },
          { type: 'timer', durationMs: 60_000 },
        ],
      };
    }
    if (event.type === 'skip' || event.type === 'timeout') {
      return { state, effects: [{ type: 'finish' }] };
    }
    return { state, effects: [], quiet: true };
  },
  screenView: (state) => state,
  playerView: (state) => state,
});

const definition: GameDefinition = {
  id: 'tap-first',
  create(content) {
    const { word } = JSON.parse(content) as { word: string };
    return { module: module(word), useContent: () => ({ count: 1 }) };
  },
};

const scope = globalThis as { couchChaosGames?: GameDefinition[] };
(scope.couchChaosGames ??= []).push(definition);

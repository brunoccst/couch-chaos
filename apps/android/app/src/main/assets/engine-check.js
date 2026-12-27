// Runs inside both Android JavaScript engines. It tries what the shared game
// core needs and returns the results as JSON.
(() => {
  const results = [];
  const check = (name, run) => {
    try {
      results.push({ name, ok: run() === true });
    } catch (error) {
      results.push({ name, ok: false, error: String(error) });
    }
  };

  check('Modern JavaScript', () => {
    class Seat {
      #name = 'Ana';
      get name() {
        return this.#name;
      }
    }
    return Object.hasOwn({ a: 1 }, 'a') && [new Seat()].at(-1)?.name === 'Ana';
  });
  check('German and Portuguese letters', () => {
    const composed = 'Jo\u00e3o J\u00fcrgen';
    const decomposed = 'Joa\u0303o Ju\u0308rgen';
    return decomposed.normalize('NFC').toLowerCase() === composed.toLowerCase();
  });
  check('Emoji in names', () => Array.from('Bo \u{1F389}').length === 4);

  const started = Date.now();
  check('500 lobby updates', () => {
    let state = { players: [], version: 0 };
    for (let i = 0; i < 500; i += 1) {
      const players = state.players.slice(-7).concat({ id: i, name: 'Player ' + i, score: i });
      state = JSON.parse(JSON.stringify({ players, version: i + 1 }));
    }
    return state.version === 500 && state.players.length === 8;
  });

  return JSON.stringify({
    results,
    millis: Date.now() - started,
    intl: typeof Intl === 'object',
  });
})();

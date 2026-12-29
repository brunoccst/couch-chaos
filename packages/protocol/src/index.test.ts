import { describe, expect, it } from 'vitest';
import { MAX_MESSAGE_LENGTH, parseClientMessage } from './index.ts';

const parse = (value: unknown) => parseClientMessage(JSON.stringify(value));

describe('parseClientMessage', () => {
  it('keeps only the known fields', () => {
    expect(parse({ type: 'join', id: '1', name: 'Ana', admin: true })).toEqual({
      type: 'join',
      id: '1',
      name: 'Ana',
    });
  });

  it.each([
    null,
    [],
    'join',
    { type: 'join', name: 'Ana' },
    { type: 'join', id: '1', name: 5 },
    { type: 'rejoin', id: '1' },
    { type: 'set-language', id: '1', language: 'fr' },
    { type: 'unknown', id: '1' },
  ])('rejects %j', (value) => {
    expect(parse(value)).toBeNull();
  });

  it('rejects broken or oversized input', () => {
    expect(parseClientMessage('{')).toBeNull();
    expect(parse({ type: 'join', id: '1', name: 'a'.repeat(MAX_MESSAGE_LENGTH) })).toBeNull();
  });
});

describe('library requests', () => {
  const send = (request: unknown) => parse({ type: 'library', id: 'c1', request });

  it('accepts a cancel, with nothing else on it', () => {
    expect(send({ do: 'cancel-download', game: 'quiz' })).toMatchObject({
      request: { do: 'cancel-download' },
    });
    expect(send({ do: 'cancel' })).toBeNull();
  });

  it('accepts removing every game, with nothing else on it', () => {
    expect(send({ do: 'remove-all', game: 'quiz' })).toMatchObject({
      request: { do: 'remove-all' },
    });
  });
});

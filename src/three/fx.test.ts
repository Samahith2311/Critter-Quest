import { describe, expect, it } from 'vitest';
import { FALLBACK_MOVE, MOVES } from '../logic/creature';
import { LOOKS } from './fx';

describe('move looks', () => {
  const moves = Object.keys(MOVES).filter((id) => id !== FALLBACK_MOVE);

  it('gives each of the 16 moves its own look', () => {
    expect(moves).toHaveLength(16);
    for (const id of moves) expect(LOOKS[id], id).toBeDefined();
    const shapes = new Set(moves.map((id) => JSON.stringify(LOOKS[id])));
    expect(shapes.size).toBe(16);
  });

  it('makes the moves of one type differ in shot, trail or impact', () => {
    const byType = new Map<string, string[]>();
    for (const id of moves) byType.set(MOVES[id].type!, [...(byType.get(MOVES[id].type!) ?? []), id]);
    for (const ids of byType.values()) {
      const keys = ids.map((id) => `${LOOKS[id].shot}/${LOOKS[id].trail}/${LOOKS[id].impact}/${LOOKS[id].above}/${LOOKS[id].count}`);
      expect(new Set(keys).size).toBe(ids.length);
    }
  });
});

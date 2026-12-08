import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FALLBACK_MOVE, MOVES } from '../logic/creature';
import { Effects, LOOKS } from './fx';

describe('move looks', () => {
  const moves = Object.keys(MOVES).filter((id) => id !== FALLBACK_MOVE);

  it('gives each of the 28 moves its own look', () => {
    expect(moves).toHaveLength(28);
    for (const id of moves) expect(LOOKS[id], id).toBeDefined();
    const shapes = new Set(moves.map((id) => JSON.stringify(LOOKS[id])));
    expect(shapes.size).toBe(28);
  });

  it.each(moves)('%s flies, lands once and leaves nothing behind', (id) => {
    const effects = new Effects();
    const type = MOVES[id].type!;
    const at = new Vector3(3, 1, 0);
    let hits = 0;
    let drawn = 0;
    effects.shoot(id, type, new Vector3(0, 1, 0), at, () => {
      hits++;
      effects.impact(id, type, at);
    });
    for (let frame = 0; frame < 300; frame++) {
      effects.update(1 / 60);
      drawn = Math.max(drawn, effects.group.children.length);
    }
    expect(hits).toBe(1);
    expect(drawn).toBeGreaterThan(5);
    expect(effects.group.children).toHaveLength(0);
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

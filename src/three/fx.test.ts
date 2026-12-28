import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FALLBACK_MOVE, MOVES } from '../logic/creature';
import { Effects, LOOKS } from './fx';

describe('move looks', () => {
  const moves = Object.keys(MOVES).filter((id) => id !== FALLBACK_MOVE);

  it('gives each of the 40 moves its own look', () => {
    expect(moves).toHaveLength(40);
    for (const id of moves) expect(LOOKS[id], id).toBeDefined();
    const shapes = new Set(moves.map((id) => JSON.stringify(LOOKS[id])));
    expect(shapes.size).toBe(40);
  });

  it('lands each of the four mightiest moves as no other move does', () => {
    const mightiest = moves.filter((id) => MOVES[id].power === 120);
    expect(mightiest).toHaveLength(4);
    for (const id of mightiest) expect(moves.filter((other) => LOOKS[other].impact === LOOKS[id].impact), id).toEqual([id]);
  });

  /** The shots of a move fired from x = 0 to x = 3, before any trail is drawn, and where they are as they fly. */
  const fire = (id: string) => {
    const effects = new Effects();
    effects.shoot(id, MOVES[id].type!, new Vector3(0, 1, 0), new Vector3(3, 1, 0), () => undefined);
    return { effects, shots: [...effects.group.children] };
  };

  it('snaps Tong Pinch shut from both sides at once', () => {
    const { effects, shots } = fire('tongPinch');
    effects.update(1 / 60);
    expect(shots).toHaveLength(2);
    expect(shots.every((shot) => shot.visible)).toBe(true);
    expect(shots[0].position.z).toBeCloseTo(-shots[1].position.z);
    const gap = () => Math.abs(shots[0].position.z - shots[1].position.z);
    const wide = gap();
    effects.update(0.2);
    expect(gap()).toBeLessThan(wide / 2);
  });

  it('closes Bracken Clutch in from every side, and rakes Thistle Rake in three rows', () => {
    const bracken = fire('brackenClutch');
    bracken.effects.update(1 / 60);
    const quarters = new Set(bracken.shots.map(({ position }) => `${position.x > 3}/${position.z > 0}`));
    expect(quarters.size).toBe(4);
    const thistle = fire('thistleRake');
    thistle.effects.update(1 / 60);
    const rows = thistle.shots.map(({ position }) => position.z);
    expect(new Set(rows.map((z) => z.toFixed(2))).size).toBe(3);
    thistle.effects.update(0.15);
    thistle.shots.forEach(({ position }, i) => expect(position.z).toBeCloseTo(rows[i])); // side by side all the way
  });

  it('skips the pebble of Pebble Skim off the water twice on its way', () => {
    const { effects, shots: [pebble] } = fire('pebbleSkim');
    const heights: number[] = [];
    for (let ms = 0; ms < LOOKS.pebbleSkim.ms - 10; ms += 10) {
      effects.update(0.01);
      heights.push(pebble.position.y);
    }
    const touches = heights.filter((y, i) => i > 0 && i < heights.length - 1 && y < heights[i - 1] && y <= heights[i + 1]);
    expect(touches).toHaveLength(2);
  });

  it('widens the rings of Crag Whistle as the sound travels', () => {
    const { effects, shots: [ring] } = fire('cragWhistle');
    effects.update(1 / 60);
    const near = ring.scale.x;
    effects.update(0.25);
    expect(ring.scale.x).toBeGreaterThan(near * 1.5);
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

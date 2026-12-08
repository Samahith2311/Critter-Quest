import { describe, expect, it } from 'vitest';
import { SPECIES } from '../logic/creature';
import { CRIES, parseLine, SONGS, tokens } from './songs';

describe('songs', () => {
  it('reads notes, holds and rests', () => {
    expect(parseLine('C4 - . | A#3 Bb3 -')).toEqual([[0, 60, 2], [3, 58, 1], [4, 58, 2]]);
  });

  for (const [name, song] of Object.entries(SONGS)) {
    it(`${name}: every line is the same length, whole bars, and every token is understood`, () => {
      const length = tokens(song.lead).length;
      expect(length % 8).toBe(0);
      const drums = 'drums' in song ? song.drums : undefined;
      for (const line of [song.lead, song.bass, drums ?? song.lead]) expect(tokens(line)).toHaveLength(length);
      for (const line of [song.lead, song.bass]) {
        const notes = tokens(line).filter((t) => t !== '.' && t !== '-');
        expect(parseLine(line)).toHaveLength(notes.length); // nothing misread as a rest
      }
      for (const t of tokens(drums ?? '')) expect('.oxs').toContain(t);
    });
  }
});

describe('cries', () => {
  it('gives every creature its own call', () => {
    for (const id of Object.keys(SPECIES)) expect(CRIES[id], id).toBeDefined();
    const calls = new Set(Object.values(CRIES).map((c) => JSON.stringify(c)));
    expect(calls.size).toBe(Object.keys(SPECIES).length);
  });

  it("keeps the family's voice in the grown form, calling lower and longer", () => {
    const pitch = (notes: number[]) => notes.reduce((sum, n) => sum + n, 0) / notes.length;
    for (const [id, { evolves }] of Object.entries(SPECIES)) {
      if (!evolves) continue;
      const small = CRIES[id];
      const grown = CRIES[evolves.into];
      expect(grown.wave, id).toBe(small.wave);
      expect(pitch(grown.notes), id).toBeLessThan(pitch(small.notes));
      expect(grown.notes.length * grown.step, id).toBeGreaterThan(small.notes.length * small.step);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { SPECIES } from '../logic/creature';
import { MAPS } from '../logic/world';
import { CRIES, MAP_SONGS, parseLine, SONGS, tokens, type Song } from './songs';

describe('songs', () => {
  it('reads notes, holds and rests', () => {
    expect(parseLine('C4 - . | A#3 Bb3 -')).toEqual([[0, 60, 2], [3, 58, 1], [4, 58, 2]]);
  });

  for (const [name, song] of Object.entries(SONGS)) {
    it(`${name}: every line is the same length, whole bars, and every token is understood`, () => {
      const length = tokens(song.lead).length;
      const bars = song.lead.split('|').map((bar) => tokens(bar).length);
      expect([6, 8], 'six or eight eighths to the bar').toContain(bars[0]);
      expect(new Set(bars).size, 'every bar as long as the first').toBe(1);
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

describe('where each song plays', () => {
  it('gives every map a song that exists', () => {
    for (const id of Object.keys(MAPS)) expect(SONGS[MAP_SONGS[id]], id).toBeDefined();
  });

  it('gives Marram Path, Driftquay and the second Trial Hall songs of their own, kept by its Rest House and shop', () => {
    expect([MAP_SONGS.marram, MAP_SONGS.driftquay, MAP_SONGS.driftquayHall]).toEqual(['marram', 'driftquay', 'quayHall']);
    expect([MAP_SONGS.driftquayRest, MAP_SONGS.driftquayShop]).toEqual(['driftquay', 'driftquay']);
    expect([MAP_SONGS.rest, MAP_SONGS.shop]).toEqual(['town', 'town']);
    expect([MAP_SONGS.kilnscarRest, MAP_SONGS.kilnscarShop]).toEqual([MAP_SONGS.kilnscar, MAP_SONGS.kilnscar]);
    const tunes = new Set(Object.values(SONGS).map((song) => song.lead));
    expect(tunes.size).toBe(Object.keys(SONGS).length);
  });

  it('gives Heather Climb, Kilnscar and the foundry songs that play nowhere else', () => {
    expect([MAP_SONGS.climb, MAP_SONGS.kilnscar, MAP_SONGS.kilnscarHall]).toEqual(['climb', 'kilnscar', 'foundry']);
    const users = (song: string) => Object.keys(MAP_SONGS).filter((id) => MAP_SONGS[id] === song);
    expect(users('climb')).toEqual(['climb']);
    expect(users('kilnscar')).toEqual(['kilnscar', 'kilnscarRest', 'kilnscarShop']);
    expect(users('foundry')).toEqual(['kilnscarHall']);
  });

  it('writes those three as new tunes: no bar has the shape and rhythm of a bar in any other song, even in another key', () => {
    const bars = (name: string) => (SONGS as Record<string, Song>)[name].lead.split('|').flatMap((bar) => {
      const notes = parseLine(bar);
      return notes.length < 4 ? [] : [notes.map(([step, midi, length]) => `${step}:${midi - notes[0][1]}:${length}`).join(' ')];
    });
    const fresh = ['climb', 'kilnscar', 'foundry'];
    for (const name of fresh) {
      expect(bars(name).length, name).toBeGreaterThan(2);
      const others = new Set(Object.keys(SONGS).filter((other) => other !== name).flatMap(bars));
      expect(bars(name).filter((bar) => others.has(bar)), name).toEqual([]);
    }
  });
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

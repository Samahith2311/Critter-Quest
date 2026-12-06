import data from '../data/maps.json';
import type { Direction } from '../input';
import type { Wild } from './creature';

export interface Warp { x: number; y: number; to: string; tx: number; ty: number; facing: Direction }
export interface Sign { x: number; y: number; text: string }
/** An opposing tamer. `text` is said before the battle and `after` once they are beaten. */
export interface Keeper { id: string; name: string; team: [string, number][]; prize: number; badge?: boolean; after: string }
/** A Keeper battles, a nurse heals the team and a clerk opens the shop. */
export interface Npc extends Sign { facing: Direction; keeper?: Keeper; role?: 'nurse' | 'clerk' }
export interface GameMap {
  rows: string[]; // one character per tile; see art/tiles.ts
  encounterRate: number;
  wild?: Wild[]; // who appears in tall grass
  warps: Warp[];
  signs: Sign[];
  npcs: Npc[];
}
export interface Location { map: string; x: number; y: number; facing: Direction }

// JSON imports type facings as plain strings; world.test.ts validates the data.
export const MAPS = data as unknown as Record<string, GameMap>;
export const START: Location = { map: 'town', x: 7, y: 8, facing: 'down' };

export const STEP: Record<Direction, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const WALKABLE = '.,;DFM';
const TALL_GRASS = ';';

export function tileAt(map: GameMap, x: number, y: number): string {
  return map.rows[y]?.[x] ?? 'T';
}

const at = <T extends { x: number; y: number }>(list: T[], x: number, y: number): T | undefined =>
  list.find((item) => item.x === x && item.y === y);

export const warpAt = (map: GameMap, x: number, y: number) => at(map.warps, x, y);
export const signAt = (map: GameMap, x: number, y: number) => at(map.signs, x, y);
export const npcAt = (map: GameMap, x: number, y: number) => at(map.npcs, x, y);

export function canWalk(map: GameMap, x: number, y: number): boolean {
  return WALKABLE.includes(tileAt(map, x, y)) && !npcAt(map, x, y) && !signAt(map, x, y);
}

export function startsEncounter(map: GameMap, x: number, y: number, random = Math.random): boolean {
  return tileAt(map, x, y) === TALL_GRASS && random() < map.encounterRate;
}

/** Word-wraps text into dialogue pages of at most `lines` lines. */
export function paginate(text: string, width = 24, lines = 2): string[][] {
  const wrapped: string[] = [];
  for (const word of text.split(' ')) {
    const last = wrapped.at(-1);
    if (last !== undefined && last.length + 1 + word.length <= width) wrapped[wrapped.length - 1] = `${last} ${word}`;
    else wrapped.push(word);
  }
  const pages: string[][] = [];
  for (let i = 0; i < wrapped.length; i += lines) pages.push(wrapped.slice(i, i + lines));
  return pages;
}

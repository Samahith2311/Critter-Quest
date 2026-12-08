import data from '../data/maps.json';
import type { Direction } from '../input';
import type { Wild } from './creature';

export interface Warp { x: number; y: number; to: string; tx: number; ty: number; facing: Direction }
export interface Sign { x: number; y: number; text: string }
/** An opposing tamer. `text` is said before the battle and `after` once they are beaten. */
export interface Keeper { id: string; name: string; team: [string, number][]; prize: number; badge?: string; after: string }
/** Badge id -> the name it is shown by. A Trial Hall leader's `badge` is one of these ids. */
export const BADGES: Record<string, string> = { gale: 'Gale' };
/** A Keeper battles, a nurse heals the team and a clerk opens the shop. */
export interface Npc extends Sign { facing: Direction; keeper?: Keeper; role?: 'nurse' | 'clerk'; stock?: string[] } // stock: the item ids a clerk sells
export interface GameMap {
  rows: string[]; // one character per tile; see three/layout.ts and three/mapview.ts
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

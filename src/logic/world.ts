import data from '../data/maps.json';
import type { Direction } from '../input';
import { FIRST_REST_HOUSE, healParty, type Player, type Wild } from './creature';

export interface Warp { x: number; y: number; to: string; tx: number; ty: number; facing: Direction }
export interface Sign { x: number; y: number; text: string }
/** An opposing tamer. `text` is said before the battle and `after` once they are beaten. */
export interface Keeper {
  id: string; name: string; team: [string, number][]; prize: number; badge?: string; after: string;
  rematch?: { team: [string, number][]; prize: number; badge?: string }; // won at most once; `badge` opens it, if not the Anchor Badge
}
/** Badge id -> the name it is shown by. A Trial Hall leader's `badge` is one of these ids. */
export const BADGES: Record<string, string> = { gale: 'Gale', anchor: 'Anchor', anvil: 'Anvil' };
/** Someone guarding a road, dressed for their `trade`: once the player holds `badge` they stand here instead, and say this. */
export interface Gate {
  badge: string; trade: 'woodcutter' | 'roadmender'; x: number; y: number; facing: Direction; text: string;
  rubble?: { x: number; y: number }[]; // road tiles buried under rock until then
}
/** A Keeper battles, a nurse heals the team and a clerk opens the shop. `stock`: the item ids a clerk sells. */
export interface Npc extends Sign {
  facing: Direction; keeper?: Keeper; role?: 'nurse' | 'clerk'; stock?: string[]; gate?: Gate;
  quest?: string; // offers this side quest; see quests.ts
  recipient?: string; // takes delivery for this side quest
}
export interface GameMap {
  rows: string[]; // one character per tile; see three/layout.ts and three/mapview.ts
  encounterRate: number;
  wild?: Wild[]; // who appears in tall grass
  warps: Warp[];
  signs: Sign[];
  npcs: Npc[];
  floats?: Float[]; // things a side quest looks for (cork floats, flock bells), picked up by walking over them
}
export interface Float { id: string; x: number; y: number }
export interface Location { map: string; x: number; y: number; facing: Direction }
/** How the world is entered: where, what is read out first, and a banner for something worth celebrating. */
export type Arrival = Partial<Location> & { message?: string; celebrate?: string };

// JSON imports type facings as plain strings; world.test.ts validates the data.
export const MAPS = data as unknown as Record<string, GameMap>;
export const START: Location = { map: 'town', x: 7, y: 8, facing: 'down' };

export const STEP: Record<Direction, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const WALKABLE = '.,;DFMG';
const TALL_GRASS = ';';

export function tileAt(map: GameMap, x: number, y: number): string {
  return map.rows[y]?.[x] ?? 'T';
}

const at = <T extends { x: number; y: number }>(list: T[], x: number, y: number): T | undefined =>
  list.find((item) => item.x === x && item.y === y);

export const warpAt = (map: GameMap, x: number, y: number) => at(map.warps, x, y);
export const signAt = (map: GameMap, x: number, y: number) => at(map.signs, x, y);
export const npcAt = (map: GameMap, x: number, y: number) => at(map.npcs, x, y);

/**
 * The map as this player finds it: anyone guarding a road has stepped aside, and cleared it, if the player holds their
 * badge.
 */
export function mapFor(id: string, badges: string[]): GameMap {
  const map = MAPS[id];
  const buried = map.npcs.flatMap(({ gate }) => (gate?.rubble && !badges.includes(gate.badge) ? gate.rubble : []));
  const rows = map.rows.map((row, y) => [...row].map((tile, x) => (at(buried, x, y) ? 'K' : tile)).join(''));
  const npcs = map.npcs.map((npc) => {
    if (!npc.gate || !badges.includes(npc.gate.badge)) return npc;
    const { x, y, facing, text } = npc.gate;
    return { ...npc, x, y, facing, text };
  });
  return { ...map, rows, npcs };
}

/** The towns on the Way Chart, in the order the road meets them, with the maps that belong to each. */
export const TOWNS = [
  { id: 'town', name: 'Mosswick', restHouse: 'rest', maps: ['town', 'rest', 'shop', 'hall'] },
  { id: 'driftquay', name: 'Driftquay', restHouse: 'driftquayRest', maps: ['driftquay', 'driftquayRest', 'driftquayShop', 'driftquayHall'] },
  { id: 'kilnscar', name: 'Kilnscar', restHouse: 'kilnscarRest', maps: ['kilnscar', 'kilnscarRest', 'kilnscarShop', 'kilnscarHall'] },
];
export const townOf = (map: unknown): string | undefined => TOWNS.find((town) => town.maps.includes(map as string))?.id;

/** Fast travel works from under the open sky, not from inside a building (the maps with walls). */
export const isOutdoors = (map: string): boolean => !MAPS[map].rows.some((row) => row.includes('B'));

/** Where fast travel sets the player down: just outside that town's Rest House door. */
export function travelSpot(town: string): Location {
  const { restHouse } = TOWNS.find((t) => t.id === town)!;
  const { to, tx, ty } = MAPS[restHouse].warps[0]; // where its mat leads
  return { map: to, x: tx, y: ty, facing: 'down' };
}

/** Setting foot in a town puts it on the Way Chart. */
export function visit(player: Player, map: string): void {
  const town = townOf(map);
  if (town && !player.visited.includes(town)) player.visited.push(town);
}

/** A map with a nurse in it. */
export const isRestHouse = (id: unknown): id is string =>
  typeof id === 'string' && Object.hasOwn(MAPS, id) && MAPS[id].npcs.some((npc) => npc.role === 'nurse');

/** The nurse of this Rest House heals the team, and the player will wake here after a lost battle. */
export function restAt(player: Player, id: string): void {
  healParty(player.party);
  player.restHouse = id;
}

/** A lost battle: the team recovers, and the player stands before the nurse of the last Rest House used. */
export function loseBattle(player: Player): Location {
  healParty(player.party);
  const map = isRestHouse(player.restHouse) ? player.restHouse : FIRST_REST_HOUSE;
  const nurse = MAPS[map].npcs.find((npc) => npc.role === 'nurse')!;
  return { map, x: nurse.x, y: nurse.y + 1, facing: 'up' };
}

export function canWalk(map: GameMap, x: number, y: number): boolean {
  return WALKABLE.includes(tileAt(map, x, y)) && !npcAt(map, x, y) && !signAt(map, x, y);
}

export function startsEncounter(map: GameMap, x: number, y: number, random = Math.random): boolean {
  return tileAt(map, x, y) === TALL_GRASS && random() < map.encounterRate;
}

import { PARTY_SIZE } from './collection';
import { FALLBACK_MOVE, ITEMS, MOVES, SPECIES, statsFor, type Creature, type Player } from './creature';
import { canWalk, MAPS, STEP, type Location } from './world';

export const SAVE_KEY = 'critter-quest-save';
const VERSION = 1;
const MAX_LEVEL = 100;
const MAX_ITEMS = 99;

/** The part of `localStorage` we use, so tests can pass a fake. */
export interface SaveStore { getItem(key: string): string | null; setItem(key: string, value: string): void }

export const browserStore = (): SaveStore | null => {
  try {
    return globalThis.localStorage ?? null; // reading it throws when the browser blocks storage
  } catch {
    return null;
  }
};

export function saveGame(store: SaveStore | null, player: Player, where: Location): boolean {
  try {
    store?.setItem(SAVE_KEY, JSON.stringify({ version: VERSION, player, where }));
    return store !== null;
  } catch {
    return false; // storage full or blocked
  }
}

type Raw = Record<string, unknown>;

function check(ok: unknown, what: string): asserts ok {
  if (!ok) throw new Error(`bad save: ${what}`);
}
const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value);
const isInt = (value: unknown, min: number, max: number): value is number =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max;
const list = (value: unknown, max: number): unknown[] => {
  check(Array.isArray(value) && value.length <= max, 'list');
  return value;
};
const known = (table: object, id: unknown): id is string => typeof id === 'string' && Object.hasOwn(table, id);

/** Rebuilds a creature from its saved choices; stats always come from the current species data. */
function creatureFrom(raw: unknown): Creature {
  check(isObject(raw) && known(SPECIES, raw.species), 'species');
  const { species, level, xp, hp } = raw as Raw & { species: string };
  check(isInt(level, 1, MAX_LEVEL) && isInt(xp, 0, Number.MAX_SAFE_INTEGER), 'level');
  const stats = statsFor(species, level);
  check(isInt(hp, 0, stats.maxHp), 'hp');
  const moves = list(raw.moves, 4).filter((id): id is string => known(MOVES, id) && id !== FALLBACK_MOVE);
  check(moves.length >= 1 && moves.length === (raw.moves as unknown[]).length && new Set(moves).size === moves.length, 'moves');
  check(isObject(raw.uses), 'uses');
  const uses = Object.fromEntries(moves.map((id) => {
    check(isInt(raw.uses && (raw.uses as Raw)[id], 0, MOVES[id].uses!), 'uses');
    return [id, (raw.uses as Raw)[id] as number];
  }));
  return { species, level, xp, hp, ...stats, moves, uses };
}

const keeperIds = new Set(Object.values(MAPS).flatMap((map) => map.npcs.flatMap((npc) => (npc.keeper ? [npc.keeper.id] : []))));

function playerFrom(raw: unknown): Player {
  check(isObject(raw), 'player');
  const party = list(raw.party, PARTY_SIZE).map(creatureFrom);
  check(party.some((c) => c.hp > 0), 'a team that can fight');
  check(isObject(raw.bag), 'bag');
  const bag = Object.fromEntries(Object.entries(raw.bag).map(([id, count]) => {
    check(known(ITEMS, id) && isInt(count, 0, MAX_ITEMS), 'item');
    return [id, count];
  }));
  const species = (value: unknown) => [...new Set(list(value, Object.keys(SPECIES).length))].map((id) => {
    check(known(SPECIES, id), 'species id');
    return id;
  });
  const beaten = [...new Set(list(raw.beaten, keeperIds.size))].map((id) => {
    check(typeof id === 'string' && keeperIds.has(id), 'keeper');
    return id;
  });
  check(isInt(raw.money, 0, 999_999) && typeof raw.badge === 'boolean', 'money or badge');
  return {
    party, storage: list(raw.storage, 999).map(creatureFrom), bag, seen: species(raw.seen), caught: species(raw.caught),
    money: raw.money, badge: raw.badge, beaten,
  };
}

function locationFrom(raw: unknown): Location {
  check(isObject(raw) && known(MAPS, raw.map) && isInt(raw.x, 0, 999) && isInt(raw.y, 0, 999), 'location');
  check(known(STEP, raw.facing) && canWalk(MAPS[raw.map], raw.x, raw.y), 'spot');
  return { map: raw.map, x: raw.x, y: raw.y, facing: raw.facing as Location['facing'] };
}

/** The saved game, or null when there is none or it does not pass every check. */
export function readSave(store: SaveStore | null): { player: Player; where: Location } | null {
  try {
    const raw: unknown = JSON.parse(store?.getItem(SAVE_KEY) ?? 'null');
    check(isObject(raw) && raw.version === VERSION, 'version');
    return { player: playerFrom(raw.player), where: locationFrom(raw.where) };
  } catch {
    return null;
  }
}

/** Replaces `target` with the saved game and returns where to stand, or null (leaving `target` alone). */
export function loadGame(store: SaveStore | null, target: Player): Location | null {
  const saved = readSave(store);
  if (!saved) return null;
  Object.assign(target, saved.player);
  return saved.where;
}

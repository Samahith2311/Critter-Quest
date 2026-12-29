import { PARTY_SIZE } from './collection';
import { FALLBACK_MOVE, FIRST_REST_HOUSE, ITEMS, MOVES, SPECIES, statsFor, type Creature, type Player, type QuestState } from './creature';
import { NEWS } from './news';
import { QUESTS } from './quests';
import { BADGES, canWalk, isRestHouse, mapFor, MAPS, START, STEP, TOWNS, townOf, warpAt, type Location, type Warp } from './world';

export const SAVE_KEY = 'critter-quest-save';
/**
 * Bump when the saved shape changes, or when an older game would drop something it does not know, and read older
 * versions in readSave. 1: one badge, yes or no. 2: a list of badges. 3: `told`, and the content of Expansion 2.
 */
const VERSION = 3;
const MAX_LEVEL = 100;
const MAX_ITEMS = 99;

/** The part of `localStorage` we use, so tests can pass a fake. */
export interface SaveStore { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem?(key: string): void }

/** `blocked`: the browser does not let pages store anything; `full`: its storage for this site is full. */
export type SaveResult = 'saved' | 'blocked' | 'full';

const isFull = (error: unknown): boolean =>
  error instanceof DOMException && (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED');

export const browserStore = (): SaveStore | null => {
  try {
    return globalThis.localStorage ?? null; // reading it throws when the browser blocks storage
  } catch {
    return null;
  }
};

export function saveGame(store: SaveStore | null, player: Player, where: Location): SaveResult {
  if (!store) return 'blocked';
  try {
    store.setItem(SAVE_KEY, JSON.stringify({ version: VERSION, player, where }));
    return 'saved';
  } catch (error) {
    return isFull(error) ? 'full' : 'blocked';
  }
}

/** Whether this browser lets the game save at all: some private modes and privacy settings block storage. */
export function canSave(store: SaveStore | null): boolean {
  if (!store) return false;
  try {
    store.setItem(`${SAVE_KEY}-probe`, '1');
    store.removeItem?.(`${SAVE_KEY}-probe`);
    return true;
  } catch (error) {
    return isFull(error); // full storage can still take a save once something is cleared; blocked never can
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

/**
 * Rebuilds a creature from its saved choices; stats always come from the current species data.
 * Returns null for a species that no longer exists, and forgets moves that no longer exist.
 */
function creatureFrom(raw: unknown): Creature | null {
  check(isObject(raw) && typeof raw.species === 'string', 'species');
  if (!known(SPECIES, raw.species)) return null;
  const { species, level, xp, hp } = raw as Raw & { species: string };
  check(isInt(level, 1, MAX_LEVEL) && isInt(xp, 0, Number.MAX_SAFE_INTEGER), 'level');
  const stats = statsFor(species, level);
  check(isInt(hp, 0, Number.MAX_SAFE_INTEGER), 'hp');
  const listed = list(raw.moves, 4);
  check(listed.every((id) => typeof id === 'string'), 'moves');
  const moves = listed.filter((id): id is string => known(MOVES, id) && id !== FALLBACK_MOVE);
  check(new Set(moves).size === moves.length, 'moves');
  if (!moves.length) return null; // nothing left to fight with
  check(isObject(raw.uses), 'uses');
  const uses = Object.fromEntries(moves.map((id) => {
    const left = (raw.uses as Raw)[id];
    check(isInt(left, 0, Number.MAX_SAFE_INTEGER), 'uses');
    return [id, Math.min(left, MOVES[id].uses!)];
  }));
  // A balance change may have lowered a maximum since the save was written, so HP and uses are brought down to it.
  return { species, level, xp, ...stats, hp: Math.min(hp, stats.maxHp), moves, uses };
}

const keeperIds = new Set(Object.values(MAPS).flatMap((map) => map.npcs.flatMap((npc) => (npc.keeper ? [npc.keeper.id] : []))));
/** Everything a side quest can have the player pick up, on any map: cork floats and flock bells. */
const lostIds = new Set(Object.values(MAPS).flatMap((map) => (map.floats ?? []).map((thing) => thing.id)));

const present = <T>(value: T | null): value is T => value !== null;

/** Entries must be strings; the ones that no longer exist are dropped, so the rest of the save survives. */
const idsStillKnown = (value: unknown, exists: (id: string) => boolean): string[] => {
  const ids = list(value, 999);
  check(ids.every((id) => typeof id === 'string'), 'ids');
  return [...new Set(ids as string[])].filter(exists);
};

/** Version 1 had one Trial Hall, so its badge was a yes or no. */
function badgesFrom(player: Raw, version: number): string[] {
  if (version > 1) return idsStillKnown(player.badges, (id) => known(BADGES, id));
  check(typeof player.badge === 'boolean', 'badge');
  return player.badge ? ['gale'] : [];
}

/** For a field added since version 2 began: a missing or damaged one is empty rather than a reason to refuse the save. */
const optionalIds = (value: unknown, exists: (id: string) => boolean): string[] =>
  Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === 'string' && exists(id)))] : [];

const questsFrom = (value: unknown): Record<string, QuestState> => Object.fromEntries(
  (isObject(value) ? Object.entries(value) : [])
    .filter((entry): entry is [string, QuestState] => known(QUESTS, entry[0]) && (entry[1] === 'active' || entry[1] === 'done')),
);

/** The towns on the Way Chart. A save from before the chart shows where it has been by other things. */
function visitedFrom(player: Raw, where: unknown): string[] {
  if (Array.isArray(player.visited)) {
    return [...new Set(['town', ...optionalIds(player.visited, (id) => TOWNS.some((town) => town.id === id))])];
  }
  const beaten = Array.isArray(player.beaten) ? player.beaten : [];
  const wasInDriftquay = townOf(isObject(where) ? where.map : undefined) === 'driftquay'
    || townOf(player.restHouse) === 'driftquay'
    || beaten.some((id) => typeof id === 'string' && id.startsWith('quay-'))
    || (Array.isArray(player.badges) && player.badges.includes('anchor'));
  return wasInDriftquay ? ['town', 'driftquay'] : ['town'];
}

function playerFrom(raw: unknown, version: number, where: unknown): Player {
  check(isObject(raw), 'player');
  const party = list(raw.party, PARTY_SIZE).map(creatureFrom).filter(present);
  check(party.some((c) => c.hp > 0), 'a team that can fight');
  check(isObject(raw.bag), 'bag');
  const bag = Object.fromEntries(Object.entries(raw.bag).filter(([id]) => known(ITEMS, id)).map(([id, count]) => {
    check(isInt(count, 0, MAX_ITEMS), 'item count');
    return [id, count];
  }));
  const species = (value: unknown) => idsStillKnown(value, (id) => known(SPECIES, id));
  check(isInt(raw.money, 0, 999_999), 'money');
  return {
    party, storage: list(raw.storage, 999).map(creatureFrom).filter(present), bag, seen: species(raw.seen),
    caught: species(raw.caught), money: raw.money, badges: badgesFrom(raw, version),
    beaten: idsStillKnown(raw.beaten, (id) => keeperIds.has(id)),
    // Older saves have none. Always set, so loading never keeps the Rest House of the game before.
    restHouse: isRestHouse(raw.restHouse) ? raw.restHouse : FIRST_REST_HOUSE,
    visited: visitedFrom(raw, where),
    rematched: optionalIds(raw.rematched, (id) => keeperIds.has(id)),
    quests: questsFrom(raw.quests),
    floats: optionalIds(raw.floats, (id) => lostIds.has(id)),
    told: optionalIds(raw.told, (id) => known(NEWS, id)),
  };
}

/**
 * The saved tile, or the nearest free way into that map when a map change has since blocked it. A warp counts as
 * blocked: no game saves on one, because stepping onto it leaves the map.
 */
function standingSpot(map: string, x: number, y: number, badges: string[]): { map: string; x: number; y: number } {
  const here = mapFor(map, badges); // the badges decide where a road guard stands
  const free = (x: number, y: number) => canWalk(here, x, y) && !warpAt(here, x, y);
  if (free(x, y)) return { map, x, y };
  const far = (way: Warp) => Math.abs(way.tx - x) + Math.abs(way.ty - y);
  const [way] = Object.values(MAPS)
    .flatMap((from) => from.warps)
    .filter((warp) => warp.to === map && free(warp.tx, warp.ty))
    .sort((a, b) => far(a) - far(b));
  return way ? { map, x: way.tx, y: way.ty } : START;
}

function locationFrom(raw: unknown, badges: string[]): Location {
  check(isObject(raw) && known(MAPS, raw.map) && isInt(raw.x, 0, 999) && isInt(raw.y, 0, 999), 'location');
  check(known(STEP, raw.facing), 'facing');
  return { ...standingSpot(raw.map, raw.x, raw.y, badges), facing: raw.facing as Location['facing'] };
}

/** The saved game, or null when there is none or it does not pass every check. */
export function readSave(store: SaveStore | null): { player: Player; where: Location } | null {
  try {
    const raw: unknown = JSON.parse(store?.getItem(SAVE_KEY) ?? 'null');
    check(isObject(raw) && isInt(raw.version, 1, VERSION), 'version'); // a newer game's save is not ours to read
    const player = playerFrom(raw.player, raw.version, raw.where);
    return { player, where: locationFrom(raw.where, player.badges) };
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

import creatures from '../data/creatures.json';
import items from '../data/items.json';
import moves from '../data/moves.json';
import types from '../data/types.json';

export type TypeId = 'ember' | 'brine' | 'moss' | 'gale';
export interface Species {
  name: string;
  type: TypeId;
  base: { hp: number; atk: number; def: number; spd: number };
  learnset: [number, string][]; // [level, move id], in level order
  catchRate: number; // 1..255
  xpYield: number;
  evolves?: { level: number; into: string };
  entry: string; // Field Guide text
  habitat: string; // Field Guide hint for a creature not met yet
}
/** The fallback move has no type (always neutral) and never runs out. */
export interface Move { name: string; type?: TypeId; power: number; accuracy: number; uses?: number; about: string }
/** An item catches (`catchBonus`), heals a standing creature (`heal` HP) or wakes a fainted one (`revive`, a share of its HP). */
export interface Item { name: string; price: number; heal?: number; catchBonus?: number; revive?: number }

// JSON imports widen the literal types; battle.test.ts validates the references.
export const SPECIES = creatures as unknown as Record<string, Species>;
export const MOVES = moves as Record<string, Move>;
export const ITEMS: Record<string, Item> = items;
export const TYPES = types as Record<TypeId, Partial<Record<TypeId, number>>>;

export interface Creature {
  species: string;
  level: number;
  xp: number; // total
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  spd: number;
  moves: string[];
  uses: Record<string, number>; // move id -> uses left
}

export const FALLBACK_MOVE = 'tiredSwat';

const fullUses = (moves: string[]): Record<string, number> =>
  Object.fromEntries(moves.map((id) => [id, MOVES[id].uses!]));

/** Moves with uses left, or only the fallback once all have run out. */
export function usableMoves(creature: Creature): string[] {
  const left = creature.moves.filter((id) => creature.uses[id] > 0);
  return left.length ? left : [FALLBACK_MOVE];
}

export interface Player {
  party: Creature[];
  storage: Creature[];
  bag: Record<string, number>; // item id -> count
  seen: string[]; // species ids, for the Field Guide
  caught: string[];
  money: number; // coins
  badges: string[]; // ids of the Trial Hall badges won; see BADGES in world.ts
  beaten: string[]; // ids of the Keepers already beaten
  restHouse: string; // map id of the last Rest House used; a lost battle returns the player there
  visited: string[]; // towns on the Way Chart; see TOWNS in world.ts
  rematched: string[]; // ids of the Keepers whose one rematch has been won
  quests: Record<string, QuestState>; // side quests taken up; see quests.ts
  floats: string[]; // ids of the things picked up for side quests: cork floats and flock bells
  told: string[]; // ids of the one-time messages already shown; see news.ts
}

export type QuestState = 'active' | 'done';

/** Mosswick's, where a player who has not rested anywhere else wakes after losing. */
export const FIRST_REST_HOUSE = 'rest';

/** Total XP a creature has on reaching a level. */
export const xpAt = (level: number): number => level ** 3;

export function statsFor(species: string, level: number): Pick<Creature, 'maxHp' | 'atk' | 'def' | 'spd'> {
  const { base } = SPECIES[species];
  const stat = (value: number) => Math.floor((value * 2 * level) / 100) + 5;
  return { maxHp: stat(base.hp) + level + 5, atk: stat(base.atk), def: stat(base.def), spd: stat(base.spd) };
}

export function createCreature(species: string, level: number): Creature {
  const stats = statsFor(species, level);
  const moves = SPECIES[species].learnset.filter(([at]) => at <= level).slice(-4).map(([, move]) => move);
  return { species, level, xp: xpAt(level), hp: stats.maxHp, ...stats, moves, uses: fullUses(moves) };
}

export const typeMultiplier = (attack: TypeId, defend: TypeId): number => TYPES[attack][defend] ?? 1;

export interface Wild { species: string; weight: number; min: number; max: number }

export function pickWild(table: Wild[], random = Math.random): Creature {
  let roll = random() * table.reduce((sum, wild) => sum + wild.weight, 0);
  const wild = table.find((entry) => (roll -= entry.weight) < 0) ?? table[table.length - 1];
  return createCreature(wild.species, wild.min + Math.floor(random() * (wild.max - wild.min + 1)));
}

const freshPlayer = (): Player => ({
  party: [],
  storage: [],
  bag: { snare: 5, tonic: 3, bigTonic: 1 }, // the shop sells more
  seen: [],
  caught: [],
  money: 100,
  badges: [],
  beaten: [],
  restHouse: FIRST_REST_HOUSE,
  visited: ['town'],
  rematched: [],
  quests: {},
  floats: [],
  told: [],
});

/** The game in progress; the party is empty until a starter is chosen. Saved by save.ts. */
export const player: Player = freshPlayer();

/** Starts over in place, because every scene holds the same `player` object. */
export const resetPlayer = (): void => void Object.assign(player, freshPlayer());

export function healParty(party: Creature[]): void {
  for (const creature of party) {
    creature.hp = creature.maxHp;
    creature.uses = fullUses(creature.moves);
  }
}

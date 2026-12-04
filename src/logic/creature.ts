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
}
/** The fallback move has no type (always neutral) and never runs out. */
export interface Move { name: string; type?: TypeId; power: number; accuracy: number; uses?: number }
export interface Item { name: string; heal: number }

// JSON imports widen the literal types; battle.test.ts validates the references.
export const SPECIES = creatures as unknown as Record<string, Species>;
export const MOVES = moves as Record<string, Move>;
export const ITEMS: Record<string, Item> = items;
export const TYPES = types as Record<TypeId, Partial<Record<TypeId, number>>>;

export interface Creature {
  species: string;
  level: number;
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
  bag: Record<string, number>; // item id -> count
}

export function createCreature(species: string, level: number): Creature {
  const { base, learnset } = SPECIES[species];
  const stat = (value: number) => Math.floor((value * 2 * level) / 100) + 5;
  const maxHp = stat(base.hp) + level + 5;
  const moves = learnset.filter(([at]) => at <= level).slice(-4).map(([, move]) => move);
  return {
    species,
    level,
    hp: maxHp,
    maxHp,
    atk: stat(base.atk),
    def: stat(base.def),
    spd: stat(base.spd),
    moves,
    uses: fullUses(moves),
  };
}

export const typeMultiplier = (attack: TypeId, defend: TypeId): number => TYPES[attack][defend] ?? 1;

export interface Wild { species: string; weight: number; min: number; max: number }

export function pickWild(table: Wild[], random = Math.random): Creature {
  let roll = random() * table.reduce((sum, wild) => sum + wild.weight, 0);
  const wild = table.find((entry) => (roll -= entry.weight) < 0) ?? table[table.length - 1];
  return createCreature(wild.species, wild.min + Math.floor(random() * (wild.max - wild.min + 1)));
}

/** A fixed team so battles can be play-tested. shortcut: Phase 4 replaces this with the starter choice. */
export const player: Player = {
  party: ['kindlet', 'brinny', 'mossop'].map((id) => createCreature(id, 12)),
  bag: { tonic: 3, bigTonic: 1 },
};

export function healParty(party: Creature[]): void {
  for (const creature of party) {
    creature.hp = creature.maxHp;
    creature.uses = fullUses(creature.moves);
  }
}

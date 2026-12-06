import { createCreature, MOVES, SPECIES, statsFor, xpAt, type Creature, type Player } from './creature';

export const PARTY_SIZE = 6;
export const STARTERS = ['kindlet', 'brinny', 'mossop'];
const STARTER_LEVEL = 5;
const MAX_LEVEL = 100;

export const catchChance = (creature: Creature, itemBonus: number): number =>
  Math.min(1, (SPECIES[creature.species].catchRate / 255) * (1 - (2 / 3) * (creature.hp / creature.maxHp)) * itemBonus);

export const xpReward = (foe: Creature): number => Math.floor((SPECIES[foe.species].xpYield * foe.level) / 4);

export function markSeen(player: Player, species: string): void {
  if (!player.seen.includes(species)) player.seen.push(species);
}

export function markCaught(player: Player, species: string): void {
  markSeen(player, species);
  if (!player.caught.includes(species)) player.caught.push(species);
}

export function chooseStarter(player: Player, species: string): void {
  player.party = [createCreature(species, STARTER_LEVEL)];
  markCaught(player, species);
}

/** Adds a new creature to the team, or to storage when the team is full. True if it joined the team. */
export function addCreature(player: Player, creature: Creature): boolean {
  const joins = player.party.length < PARTY_SIZE;
  (joins ? player.party : player.storage).push(creature);
  markCaught(player, creature.species);
  return joins;
}

/** Refuses to leave the team without a creature that can fight. */
export function deposit(player: Player, index: number): boolean {
  if (!player.party[index] || !player.party.some((c, i) => i !== index && c.hp > 0)) return false;
  player.storage.push(...player.party.splice(index, 1));
  return true;
}

export function withdraw(player: Player, index: number): boolean {
  if (!player.storage[index] || player.party.length >= PARTY_SIZE) return false;
  player.party.push(...player.storage.splice(index, 1));
  return true;
}

export function makeLead(player: Player, index: number): void {
  player.party.unshift(...player.party.splice(index, 1));
}

/** Changes level or species, keeping the damage already taken. */
function grow(creature: Creature, species: string, level: number): void {
  const stats = statsFor(species, level);
  creature.hp += stats.maxHp - creature.maxHp;
  Object.assign(creature, stats, { species, level });
}

/** A move waiting for the player to pick which known move to forget, or to skip it. */
export interface Learning { creature: Creature; move: string }

function addMove(creature: Creature, move: string): void {
  creature.moves.push(move);
  creature.uses[move] = MOVES[move].uses!;
}

/** Learns at once while there is room; otherwise queues it in `pending`. */
function learn(creature: Creature, move: string, say: (text: string) => void, pending: Learning[]): void {
  if (creature.moves.includes(move)) return;
  const name = SPECIES[creature.species].name;
  if (creature.moves.length < 4) {
    addMove(creature, move);
    say(`${name} learned ${MOVES[move].name}!`);
  } else {
    pending.push({ creature, move });
    say(`${name} wants to learn ${MOVES[move].name}.`);
  }
}

/** Finishes a queued move: `forget` is the index of the move to drop, or null to skip the new one. */
export function resolveLearning({ creature, move }: Learning, forget: number | null, say: (text: string) => void): void {
  const name = SPECIES[creature.species].name;
  if (forget === null) {
    say(`${name} did not learn ${MOVES[move].name}.`);
    return;
  }
  const [forgotten] = creature.moves.splice(forget, 1);
  delete creature.uses[forgotten];
  addMove(creature, move);
  say(`${name} forgets ${MOVES[forgotten].name} and learned ${MOVES[move].name}!`);
}

/** Applies XP one level at a time, so each message is said while the creature matches it. */
export function gainXp(creature: Creature, amount: number, say: (text: string) => void, pending: Learning[]): void {
  say(`${SPECIES[creature.species].name} gains ${amount} XP!`);
  creature.xp += amount;
  while (creature.level < MAX_LEVEL && creature.xp >= xpAt(creature.level + 1)) {
    grow(creature, creature.species, creature.level + 1);
    const { name, learnset, evolves } = SPECIES[creature.species];
    say(`${name} grew to level ${creature.level}!`);
    for (const [at, move] of learnset) if (at === creature.level) learn(creature, move, say, pending);
    if (evolves && creature.level >= evolves.level) {
      grow(creature, evolves.into, creature.level);
      say(`${name} grows into ${SPECIES[evolves.into].name}!`);
    }
  }
}

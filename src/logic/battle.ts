import { addCreature, catchChance, gainXp, markCaught, markSeen, xpReward, type Learning } from './collection';
import {
  createCreature, ITEMS, MOVES, SPECIES, typeMultiplier, usableMoves, type Creature, type Player, type TypeId,
} from './creature';
import { newsFor } from './news';
import { BADGES, loseBattle, type Arrival, type Keeper, type Location } from './world';

const CRIT_CHANCE = 1 / 16;
const SAME_TYPE_BONUS = 1.5;
const AI_RANDOM_CHANCE = 0.2;

export type Action =
  | { kind: 'move'; move: string }
  | { kind: 'switch'; index: number }
  | { kind: 'item'; item: string; index: number }
  | { kind: 'run' };

/** What to animate while a message is up. `byFoe` says whose side acts (attack) or is hit (faint). */
export type Fx =
  | { kind: 'attack'; move: string; type: TypeId | null; byFoe: boolean; crit: boolean; effect: number; miss: boolean }
  | { kind: 'faint'; byFoe: boolean }
  | { kind: 'heal' }
  | { kind: 'snare' }
  | { kind: 'caught' };

/** One message, with what the screen should show while it is up. */
export interface BattleEvent {
  text: string;
  sound?: 'hit' | 'faint' | 'heal';
  fx?: Fx;
  active: number;
  species: string;
  level: number;
  hp: number;
  maxHp: number;
  foeSpecies: string;
  foeLevel: number;
  foeHp: number;
  foeMaxHp: number;
  caught: boolean;
}

/** A Keeper's creatures still waiting behind the one in the ring. */
export interface KeeperSide {
  id: string; name: string; rest: Creature[]; prize: number; badge?: string;
  leader?: boolean; // leads a Trial Hall, with or without a badge at stake
  rematch?: boolean;
}

export interface Battle {
  player: Player;
  foe: Creature;
  keeper?: KeeperSide; // absent against wild creatures
  active: number;
  mustSwitch: boolean;
  fought: Set<Creature>; // your creatures that took part, for the XP split
  learning: Learning[]; // moves waiting for a forget-or-skip choice
  outcome: 'won' | 'lost' | 'fled' | 'caught' | null;
}

/** What the screen shows right now, copied so later changes do not leak into earlier messages. */
export function snapshot(battle: Battle): Omit<BattleEvent, 'text' | 'sound'> {
  const { active, foe, outcome, player } = battle;
  const { species, level, hp, maxHp } = player.party[active];
  return {
    active, species, level, hp, maxHp, foeSpecies: foe.species, foeLevel: foe.level, foeHp: foe.hp, foeMaxHp: foe.maxHp,
    caught: outcome === 'caught',
  };
}

type Say = (text: string, sound?: BattleEvent['sound'], fx?: Fx) => void;

export function damage(
  level: number, crit: 1 | 2, power: number, atk: number, def: number,
  sameTypeBonus: number, effect: number, roll: number, // roll: 217..255
): number {
  if (effect === 0) return 0;
  const base = ((((2 * level * crit) / 5 + 2) * power * atk) / def) / 50 + 2;
  return Math.max(1, Math.floor((base * sameTypeBonus * effect * roll) / 255));
}

export const fleeChance = (mine: number, theirs: number): number => Math.min(1, Math.max(0.25, (0.75 * mine) / theirs));

export const nameOf = (creature: Creature): string => SPECIES[creature.species].name;

/** One row of a team list. */
export const teamLine = (c: Creature): string => `${nameOf(c).padEnd(10)}LV${c.level} ${c.hp}/${c.maxHp}`;

const bonus = (attacker: Creature, move: string) =>
  MOVES[move].type === SPECIES[attacker.species].type ? SAME_TYPE_BONUS : 1;

const effectOf = (move: string, target: Creature) => {
  const { type } = MOVES[move];
  return type ? typeMultiplier(type, SPECIES[target.species].type) : 1;
};

export function chooseFoeMove(foe: Creature, target: Creature, random = Math.random): string {
  const moves = usableMoves(foe);
  if (random() < AI_RANDOM_CHANCE) return moves[Math.floor(random() * moves.length)];
  const score = (move: string) => MOVES[move].power * bonus(foe, move) * effectOf(move, target);
  return moves.reduce((best, move) => (score(move) > score(best) ? move : best));
}

/** The first creature to fight and the Keeper's record, to hand to `startBattle`. */
export function keeperTeam({ id, name, team, prize, badge }: Keeper): { foe: Creature; keeper: KeeperSide } {
  const [foe, ...rest] = team.map(([species, level]) => createCreature(species, level));
  return { foe, keeper: { id, name, rest, prize, badge, leader: !!badge } };
}

/** The badge that opens a rematch, unless its data names a later one. */
export const REMATCH_BADGE = 'anchor';

/** A Keeper's one rematch: open with its badge, to those already beaten and not yet beaten again. */
export const rematchOpen = (player: Player, { id, rematch }: Keeper): boolean => !!rematch
  && player.badges.includes(rematch.badge ?? REMATCH_BADGE) && player.beaten.includes(id) && !player.rematched.includes(id);

/** The stronger team and bigger prize. No badge is at stake the second time. */
export function rematchTeam(keeper: Keeper): { foe: Creature; keeper: KeeperSide } {
  const side = keeperTeam({ ...keeper, ...keeper.rematch!, badge: undefined });
  return { foe: side.foe, keeper: { ...side.keeper, leader: !!keeper.badge, rematch: true } };
}

export function startBattle(player: Player, foe: Creature, keeper?: KeeperSide): Battle {
  const active = Math.max(0, player.party.findIndex((c) => c.hp > 0));
  markSeen(player, foe.species);
  return { player, foe, keeper, active, mustSwitch: false, fought: new Set([player.party[active]]), learning: [], outcome: null };
}

/** The badge that ends the story: winning it rolls the ending and the credits. */
export const ENDING_BADGE = 'anvil';

/** What winning each badge brings, said after "The ... Badge is yours!". */
const BADGE_WORDS: Record<string, string> = {
  gale: 'The road north of Fernway will open for you.',
  anchor: 'The road east of Driftquay will open for you.',
  anvil: 'Every hearth in Kilnscar burns brighter tonight.',
};

/**
 * Where play goes when a battle is over: back where it was, to a Rest House after a loss, or to the ending. A badge is
 * celebrated in the world, after the ending if there is one.
 */
export function afterBattle({ player, outcome, keeper }: Battle, from: Location): ['world' | 'ending', Arrival] {
  if (outcome === 'lost') {
    return ['world', { ...loseBattle(player), message: 'You hurry back to the Rest House, and your team recovers.' }];
  }
  const badge = outcome === 'won' ? keeper?.badge : undefined;
  if (!badge) return ['world', from];
  newsFor(player); // these words tell of the road a badge opens, so no later load has to
  const name = `${BADGES[badge]} Badge`;
  return [
    badge === ENDING_BADGE ? 'ending' : 'world',
    { ...from, celebrate: `${name}!`, message: `The ${name} is yours! ${BADGE_WORDS[badge]}` },
  ];
}

export function canSwitch(battle: Battle, index: number): boolean {
  return index !== battle.active && (battle.player.party[index]?.hp ?? 0) > 0;
}

function attack(battle: Battle, byFoe: boolean, move: string, say: Say, random: () => number): void {
  const mine = battle.player.party[battle.active];
  const [attacker, defender] = byFoe ? [battle.foe, mine] : [mine, battle.foe];
  const label = (creature: Creature) =>
    creature === battle.foe ? `${battle.keeper ? 'Foe' : 'Wild'} ${nameOf(creature)}` : nameOf(creature);

  const { name, power, accuracy } = MOVES[move];
  if (move in attacker.uses) attacker.uses[move]--;
  if (random() < 1 - accuracy / 100) {
    say(`${label(attacker)} used ${name}!`, undefined, { kind: 'attack', move, type: MOVES[move].type ?? null, byFoe, crit: false, effect: 1, miss: true });
    say('It misses!');
    return;
  }
  const crit = random() < CRIT_CHANCE ? 2 : 1;
  const effect = effectOf(move, defender);
  const roll = 217 + Math.floor(random() * 39);
  const dealt = damage(attacker.level, crit, power, attacker.atk, defender.def, bonus(attacker, move), effect, roll);
  defender.hp = Math.max(0, defender.hp - dealt);

  say(`${label(attacker)} used ${name}!`, 'hit', { kind: 'attack', move, type: MOVES[move].type ?? null, byFoe, crit: crit === 2, effect, miss: false });
  if (crit === 2) say('A sharp hit!');
  if (effect > 1) say('It hits hard!');
  if (effect < 1) say('It barely stings.');
  if (defender.hp > 0) return;

  say(`${label(defender)} is knocked out!`, 'faint', { kind: 'faint', byFoe: defender === battle.foe });
  if (defender === battle.foe) {
    const winners = battle.player.party.filter((c) => c.hp > 0 && battle.fought.has(c));
    const share = Math.max(1, Math.floor(xpReward(battle.foe) / winners.length));
    for (const winner of winners) {
      gainXp(winner, share, say, battle.learning);
      markCaught(battle.player, winner.species); // in case it just evolved
    }
    const next = battle.keeper?.rest.shift();
    if (next) {
      battle.foe = next;
      battle.fought = new Set([mine]);
      markSeen(battle.player, next.species);
      say(`${battle.keeper!.name} sends out ${nameOf(next)}!`);
    } else {
      battle.outcome = 'won';
      say('You win the battle!');
      const { keeper, player } = battle;
      if (keeper) {
        player.money += keeper.prize;
        const record = keeper.rematch ? player.rematched : player.beaten;
        if (!record.includes(keeper.id)) record.push(keeper.id);
        say(`${keeper.name} pays you ${keeper.prize} coins.`);
        if (keeper.badge) {
          if (!player.badges.includes(keeper.badge)) player.badges.push(keeper.badge);
          say(`You earned the ${BADGES[keeper.badge]} Badge!`);
        }
      }
    }
  } else if (battle.player.party.some((c) => c.hp > 0)) {
    battle.mustSwitch = true;
  } else {
    battle.outcome = 'lost';
    say('Your whole team is knocked out!');
  }
}

/** Resolves one player action and the foe's answer, changing `battle` as it goes. */
export function takeTurn(battle: Battle, action: Action, random = Math.random): BattleEvent[] {
  const { player } = battle;
  const log: BattleEvent[] = [];
  const mine = () => player.party[battle.active];
  const say: Say = (text, sound, fx) => log.push({ text, sound, fx, ...snapshot(battle) });
  const foeTurn = () => attack(battle, true, chooseFoeMove(battle.foe, mine(), random), say, random);

  if (battle.outcome) return log;
  if (battle.mustSwitch && action.kind !== 'switch') return log;

  switch (action.kind) {
    case 'switch': {
      if (!canSwitch(battle, action.index)) break;
      const forced = battle.mustSwitch;
      battle.active = action.index;
      battle.fought.add(mine());
      battle.mustSwitch = false;
      say(`${nameOf(mine())} steps up!`);
      if (!forced) foeTurn();
      break;
    }
    case 'run':
      if (battle.keeper) {
        say("There is no running from a Keeper!"); // no turn lost
      } else if (random() < fleeChance(mine().spd, battle.foe.spd)) {
        battle.outcome = 'fled';
        say('You slip away.');
      } else {
        say("You can't get away!");
        foeTurn();
      }
      break;
    case 'item': {
      const item = ITEMS[action.item];
      if (item.catchBonus) {
        if (!(player.bag[action.item] > 0)) break;
        if (battle.keeper) {
          say("You can't catch a Keeper's critter!"); // not used up, and no turn lost
          break;
        }
        const { foe } = battle;
        player.bag[action.item]--;
        say(`You throw a ${item.name}!`, undefined, { kind: 'snare' });
        if (random() < catchChance(foe, item.catchBonus)) {
          battle.outcome = 'caught';
          const joins = addCreature(player, foe);
          say(`${nameOf(foe)} is caught!`, 'heal', { kind: 'caught' });
          say(joins ? `${nameOf(foe)} joins your team.` : `${nameOf(foe)} is sent to storage.`);
        } else {
          say('It breaks free!');
          foeTurn();
        }
        break;
      }
      const target = player.party[action.index];
      // Wake Salts are for a knocked out creature; a Tonic is for one that is standing and hurt.
      const helps = target && (item.revive ? target.hp <= 0 : target.hp > 0 && target.hp < target.maxHp);
      if (!(player.bag[action.item] > 0) || !helps) {
        say('It would have no effect.'); // not used up, and no turn lost
        break;
      }
      const gained = item.revive
        ? Math.max(1, Math.floor(target.maxHp * item.revive))
        : Math.min(item.heal!, target.maxHp - target.hp);
      target.hp += gained;
      player.bag[action.item]--;
      const told = item.revive ? `wakes up with ${gained} HP.` : `drinks a ${item.name} and gets ${gained} HP back.`;
      say(`${nameOf(target)} ${told}`, 'heal', { kind: 'heal' });
      foeTurn();
      break;
    }
    case 'move': {
      if (!usableMoves(mine()).includes(action.move)) break;
      const { foe } = battle;
      const foeMove = chooseFoeMove(foe, mine(), random);
      const first = mine().spd > foe.spd || (mine().spd === foe.spd && random() < 0.5);
      for (const byFoe of first ? [false, true] : [true, false]) {
        // A knocked out creature does not act, and a Keeper's new creature waits for the next turn.
        if ((byFoe ? foe : mine()).hp > 0 && battle.foe === foe && !battle.outcome && !battle.mustSwitch) {
          attack(battle, byFoe, byFoe ? foeMove : action.move, say, random);
        }
      }
      break;
    }
  }
  return log;
}

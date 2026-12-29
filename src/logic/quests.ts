import data from '../data/quests.json';
import { ITEMS, type Player } from './creature';
import { MAX_STACK } from './shop';
import { MAPS, type Float, type Npc } from './world';

/** A side quest as written in quests.json. From `ask` on, the strings are what its giver (or the one who receives it) says. */
export interface Quest {
  title: string;
  giver: string;
  town: string; // where the giver is
  kind: 'find' | 'catch' | 'deliver'; // everything lost on `map`, `goal` kinds of creature from `map`, or `item` handed over
  map?: string;
  goal?: number;
  item?: string; // the name of one lost thing, or of what is carried
  unit?: string; // what the progress counts
  step: string; // what to do, for the Tasks screen
  ask: string; // offering it
  accepted: string;
  waiting: string; // not finished yet
  done: string; // finishing it
  thanks: string; // ever after
  reward: { coins: number; items: Record<string, number> };
}

export const QUESTS = data as Record<string, Quest>;
export const FLOATS = MAPS.marram.floats!;
const MAX_COINS = 999_999; // a save with more is refused

/** How far a quest has got: lost things carried, kinds caught (ever), or the delivery made. */
export function progress(player: Player, id: string): { have: number; need: number } {
  const { kind, map, goal = 1 } = QUESTS[id];
  if (kind === 'find') {
    const lost = MAPS[map!].floats!;
    return { have: lost.filter((thing) => player.floats.includes(thing.id)).length, need: lost.length };
  }
  if (kind === 'catch') {
    const caught = MAPS[map!].wild!.filter((wild) => player.caught.includes(wild.species)).length;
    return { have: Math.min(goal, caught), need: goal };
  }
  return { have: player.quests[id] === 'done' ? 1 : 0, need: 1 };
}

/** The progress in words, for the Tasks screen. */
export function progressText(player: Player, id: string): string {
  const { have, need } = progress(player, id);
  const { kind, item, unit } = QUESTS[id];
  if (kind === 'deliver') return `${item} ${have ? '' : 'not '}delivered`;
  return `${have} of ${need} ${unit}`;
}

/** What to do next, for the Tasks screen. */
export function nextStep(player: Player, id: string): string {
  if (player.quests[id] === 'done') return 'Done';
  const { have, need } = progress(player, id);
  const { giver, town, step } = QUESTS[id];
  return have >= need ? `Go back to ${giver} in ${town}.` : step;
}

export const rewardText = ({ coins, items }: Quest['reward']): string =>
  [...Object.entries(items).map(([id, count]) => `${count} × ${ITEMS[id].name}`), `${coins} coins`].join(', ');

/** Hands over the reward and closes the quest. Returns what to tell the player. */
function finish(player: Player, id: string): string {
  const { reward } = QUESTS[id];
  const full: string[] = [];
  for (const [item, count] of Object.entries(reward.items)) {
    const held = player.bag[item] ?? 0;
    player.bag[item] = Math.min(MAX_STACK, held + count);
    if (held + count > MAX_STACK) full.push(ITEMS[item].name);
  }
  player.money = Math.min(MAX_COINS, player.money + reward.coins);
  player.quests[id] = 'done';
  const left = full.length ? ` Your bag holds ${MAX_STACK} of each at most, so some ${full.join(' and ')} stayed behind.` : '';
  return `You got ${rewardText(reward)}.${left}`;
}

/**
 * What a person with a part in a quest says, with `offer` when they are asking for help. Finishing a quest happens as
 * they speak. Undefined for anyone with nothing of the sort to say, who then talks as usual.
 */
export function questTalk(player: Player, npc: Npc): { text: string; offer?: string } | undefined {
  // A delivery comes first: Hollis takes the hook before any talk of floats.
  const brought = npc.recipient;
  if (brought && player.quests[brought] === 'active') return { text: `${QUESTS[brought].done} ${finish(player, brought)}` };
  if (npc.quest) {
    const id = npc.quest;
    const quest = QUESTS[id];
    const state = player.quests[id];
    if (!state) return { text: quest.ask, offer: id };
    if (state === 'done') return { text: quest.thanks };
    const { have, need } = progress(player, id);
    return { text: have >= need ? `${quest.done} ${finish(player, id)}` : quest.waiting };
  }
  return undefined;
}

export function acceptQuest(player: Player, id: string): string {
  player.quests[id] ??= 'active';
  return QUESTS[id].accepted;
}

/** The side quest that looks for the things lost on this map. */
const searchOn = (map: string): string | undefined =>
  Object.keys(QUESTS).find((id) => QUESTS[id].kind === 'find' && QUESTS[id].map === map);

/** The floats (or other lost things) lying on a map now: only the ones not yet found, and only while someone wants them. */
export function floatsOnGround(player: Player, map = 'marram'): Float[] {
  const id = searchOn(map);
  if (!id || player.quests[id] !== 'active') return [];
  return MAPS[map].floats!.filter((thing) => !player.floats.includes(thing.id));
}

/** Picks up the lost thing on this tile of a map, if one lies there, and returns what to tell the player. */
export function pickFloat(player: Player, x: number, y: number, map = 'marram'): string | undefined {
  const found = floatsOnGround(player, map).find((thing) => thing.x === x && thing.y === y);
  if (!found) return undefined;
  player.floats.push(found.id);
  const id = searchOn(map)!;
  const { have, need } = progress(player, id);
  const { item, giver } = QUESTS[id];
  return have >= need ? `You found the last ${item}! Take them back to ${giver}.` : `You found a ${item}! (${have} of ${need})`;
}

import data from '../data/quests.json';
import { ITEMS, type Player } from './creature';
import { MAX_STACK } from './shop';
import { MAPS, type Float, type Npc } from './world';

/** A side quest as written in quests.json. The strings are what its giver (or the one who receives it) says. */
export interface Quest {
  title: string;
  giver: string;
  ask: string; // offering it
  accepted: string;
  waiting: string; // not finished yet
  done: string; // finishing it
  thanks: string; // ever after
  goal?: number;
  reward: { coins: number; items: Record<string, number> };
}

export const QUESTS = data as Record<string, Quest>;
export const FLOATS = MAPS.marram.floats!;
const MARRAM_KINDS = MAPS.marram.wild!.map((wild) => wild.species);
const MAX_COINS = 999_999; // a save with more is refused

/** How far a quest has got: floats carried, Marram Path kinds caught, or the note handed over. */
export function progress(player: Player, id: string): { have: number; need: number } {
  if (id === 'floats') return { have: player.floats.length, need: FLOATS.length };
  const need = QUESTS[id].goal ?? 1;
  if (id === 'ledger') return { have: Math.min(need, MARRAM_KINDS.filter((s) => player.caught.includes(s)).length), need };
  return { have: player.quests[id] === 'done' ? need : 0, need };
}

/** The progress in words, for the Tasks screen. */
export function progressText(player: Player, id: string): string {
  const { have, need } = progress(player, id);
  if (id === 'note') return have ? 'Note delivered' : 'Note not delivered';
  return `${have} of ${need} ${id === 'floats' ? 'floats' : 'kinds'}`;
}

/** What to do next, for the Tasks screen. */
export function nextStep(player: Player, id: string): string {
  if (player.quests[id] === 'done') return 'Done';
  if (id === 'note') return 'Give the note to the greeter near the Mosswick Rest House.';
  const { have, need } = progress(player, id);
  if (have >= need) return `Go back to ${QUESTS[id].giver} in Driftquay.`;
  return id === 'floats' ? 'Walk over the floats on Marram Path.' : 'Catch different kinds on Marram Path.';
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
  if (npc.quest) {
    const id = npc.quest;
    const quest = QUESTS[id];
    const state = player.quests[id];
    if (!state) return { text: quest.ask, offer: id };
    if (state === 'done') return { text: quest.thanks };
    const { have, need } = progress(player, id);
    return { text: have >= need ? `${quest.done} ${finish(player, id)}` : quest.waiting };
  }
  const brought = npc.recipient;
  if (brought && player.quests[brought] === 'active') return { text: `${QUESTS[brought].done} ${finish(player, brought)}` };
  return undefined;
}

export function acceptQuest(player: Player, id: string): string {
  player.quests[id] ??= 'active';
  return QUESTS[id].accepted;
}

/** The floats lying on Marram Path now: only the ones not yet found, and only while Hollis wants them. */
export const floatsOnGround = (player: Player): Float[] =>
  player.quests.floats === 'active' ? FLOATS.filter((float) => !player.floats.includes(float.id)) : [];

/** Picks up the float on this tile of Marram Path, if one lies there, and returns what to tell the player. */
export function pickFloat(player: Player, x: number, y: number): string | undefined {
  const found = floatsOnGround(player).find((float) => float.x === x && float.y === y);
  if (!found) return undefined;
  player.floats.push(found.id);
  const { have, need } = progress(player, 'floats');
  return have >= need
    ? `You found the last cork float! Take them back to ${QUESTS.floats.giver}.`
    : `You found a cork float! (${have} of ${need})`;
}

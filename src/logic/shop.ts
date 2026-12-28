import { ITEMS, type Item, type Player } from './creature';

export const MAX_STACK = 99;

/** What an item does, in a few words, for the shop, the bag and the battle menu. */
export function itemUse({ heal, revive, catchBonus }: Item): string {
  if (revive) return 'Wakes a fainted creature';
  if (heal) return `Heals ${heal} HP`;
  if (catchBonus! >= 2) return 'Catches twice as often';
  return catchBonus! > 1 ? 'Catches wild creatures more often' : 'Catches a wild creature';
}

/** Buys one item. Returns what went wrong, or null on success. */
export function buy(player: Player, item: string): 'poor' | 'full' | null {
  if ((player.bag[item] ?? 0) >= MAX_STACK) return 'full';
  if (player.money < ITEMS[item].price) return 'poor';
  player.money -= ITEMS[item].price;
  player.bag[item] = (player.bag[item] ?? 0) + 1;
  return null;
}

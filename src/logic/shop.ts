import { ITEMS, type Player } from './creature';

export const MAX_STACK = 99;

/** Buys one item. Returns what went wrong, or null on success. */
export function buy(player: Player, item: string): 'poor' | 'full' | null {
  if ((player.bag[item] ?? 0) >= MAX_STACK) return 'full';
  if (player.money < ITEMS[item].price) return 'poor';
  player.money -= ITEMS[item].price;
  player.bag[item] = (player.bag[item] ?? 0) + 1;
  return null;
}

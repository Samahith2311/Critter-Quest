import type { Player } from './creature';

export interface News {
  badge: string; // whoever holds it is owed the message
  text: string;
  on: boolean; // false until the thing it tells of is in the game
}

/** Messages shown once, on loading a save, about something added to the game since. The ids are kept in `told`. */
export const NEWS: Record<string, News> = {
  eastRoad: { badge: 'anchor', text: 'News from the coast: the road east of Driftquay is open!', on: false },
};

/** The message this player is still owed, now marked as told. Saving keeps the mark, so it comes only once. */
export function newsFor(player: Player, news = NEWS): string | undefined {
  const due = Object.entries(news).find(([id, { badge, on }]) => on && player.badges.includes(badge) && !player.told.includes(id));
  if (!due) return undefined;
  player.told.push(due[0]);
  return due[1].text;
}

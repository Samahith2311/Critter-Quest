import type { Player } from './creature';

export interface News {
  badge: string; // whoever holds it is owed the message
  text: string;
}

/**
 * Messages shown once, about something a badge has opened: right after the badge is won, or on loading a save that won it
 * before there was anything to open. The ids are kept in `told`.
 */
export const NEWS: Record<string, News> = {
  eastRoad: { badge: 'anchor', text: 'News from the coast: the road east of Driftquay is open!' },
};

/** The message this player is still owed, now marked as told. Saving keeps the mark, so it comes only once. */
export function newsFor(player: Player): string | undefined {
  const due = Object.entries(NEWS).find(([id, { badge }]) => player.badges.includes(badge) && !player.told.includes(id));
  if (!due) return undefined;
  player.told.push(due[0]);
  return due[1].text;
}

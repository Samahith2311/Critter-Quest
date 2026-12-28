import { describe, expect, it } from 'vitest';
import { createCreature, type Player } from './creature';
import { NEWS, newsFor } from './news';
import { BADGES } from './world';

const holder = (...badges: string[]): Player => ({
  party: [createCreature('kindlet', 30)], storage: [], bag: {}, seen: [], caught: [], money: 0, badges, beaten: [],
  restHouse: 'rest', visited: ['town'], rematched: [], quests: {}, floats: [], told: [],
});

describe('news of the road east', () => {
  it('is told once to a player with the Anchor Badge', () => {
    const player = holder('gale', 'anchor');
    expect(newsFor(player)).toContain('road east of Driftquay');
    expect(player.told).toEqual(['eastRoad']);
    expect(newsFor(player)).toBeUndefined();
    expect(player.told).toEqual(['eastRoad']);
  });

  it('is not told, or marked as told, without that badge', () => {
    const player = holder('gale');
    expect(newsFor(player)).toBeUndefined();
    expect(player.told).toEqual([]);
  });

  it('waits for badges that exist', () => {
    for (const { badge } of Object.values(NEWS)) expect(BADGES).toHaveProperty(badge);
  });
});

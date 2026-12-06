import { describe, expect, it } from 'vitest';
import { MAPS } from '../logic/world';
import { findBuildings, tilesOf } from './layout';

describe('3D map layout', () => {
  it('finds the three town houses, each with one door the player can walk into', () => {
    const houses = findBuildings(MAPS.town);
    expect(houses).toHaveLength(3);
    for (const house of houses) {
      expect(house.doors, `house at ${house.x},${house.y}`).toHaveLength(1);
      expect(house.w).toBeGreaterThanOrEqual(4);
      expect(house.h).toBeGreaterThanOrEqual(2);
      expect(house.tiles.length).toBeGreaterThanOrEqual(house.w * (house.h - 1));
    }
  });

  it('every house door is a warp, so the 3D door leads somewhere', () => {
    for (const house of findBuildings(MAPS.town)) {
      for (const door of house.doors) expect(MAPS.town.warps.some((w) => w.x === door.x && w.y === door.y)).toBe(true);
    }
  });

  it('builds no houses indoors or on the route', () => {
    for (const id of ['route', 'hall', 'rest', 'shop']) expect(findBuildings(MAPS[id]), id).toHaveLength(0);
  });

  it('lists tiles by kind in map order', () => {
    const trees = tilesOf(MAPS.route, 'T');
    expect(trees.length).toBeGreaterThan(20);
    expect(trees.every((t) => t.tile === 'T')).toBe(true);
    expect(tilesOf(MAPS.town, 'W').length).toBeGreaterThan(0);
  });
});

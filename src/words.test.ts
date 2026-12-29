import { describe, expect, it } from 'vitest';
import page from '../index.html?raw';
import licences from '../public/LICENSES.md?raw';
import models from '../public/models/README.md?raw';
import readme from '../README.md?raw';
import { ITEMS, MOVES, SPECIES, TYPES } from './logic/creature';
import { QUESTS } from './logic/quests';
import { BADGES, isOutdoors, MAPS, TOWNS } from './logic/world';
import { DESCRIPTION, TAGLINE } from './title';

/** The texts outside the game's own screens say what is in the game. These tests hold them to the data. */

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const towns = TOWNS.length;
const routes = Object.keys(MAPS).filter(isOutdoors).length - towns;
const badges = Object.keys(BADGES).length;
const keepers = Object.values(MAPS).flatMap((map) => (map.npcs ?? []).flatMap((npc) => npc.keeper ?? []));
const leaders = keepers.filter((keeper) => keeper.badge);
const rematches = keepers.filter((keeper) => keeper.rematch);
const late = rematches.filter((keeper) => keeper.rematch!.badge === 'anvil');
const moves = Object.values(MOVES).filter((move) => move.type);
const species = Object.values(SPECIES);

describe('README', () => {
  it.each([
    `**${towns} towns:** Mosswick, Driftquay and Kilnscar`,
    `**${routes} routes:**`,
    `**${species.length} creatures** (3 are starters), of **${Object.keys(TYPES).length} types:**`,
    `${NUMBERS[species.filter((s) => s.evolves).length]} of them grow into a stronger form`,
    `**${moves.length} moves** and **${Object.keys(ITEMS).length} items:**`,
    `**${badges} badges**, from ${leaders.length} Trial Hall leaders, and ${keepers.length - leaders.length} other Keepers`,
    `**${rematches.length} rematches:**`,
    `the ${NUMBERS[rematches.length - late.length]} Keepers and Leaders`,
    `the ${NUMBERS[late.length]} on Heather Climb and in Kilnscar`,
    `**${Object.keys(QUESTS).length} side quests**`,
  ])('says "%s"', (words) => expect(readme.toLowerCase()).toContain(words.toLowerCase()));

  it('gives the levels of the wild creatures on each route', () => {
    for (const [map, name] of [['route', 'Fernway Route'], ['marram', 'Marram Path'], ['climb', 'Heather Climb']]) {
      const wild = MAPS[map].wild!;
      const levels = `levels ${Math.min(...wild.map((w) => w.min))} to ${Math.max(...wild.map((w) => w.max))}`;
      expect(readme).toMatch(new RegExp(`${name} \\([^)]*${levels}\\)`));
    }
  });

  it('names every type and item, and each town that gives a side quest', () => {
    for (const type of Object.keys(TYPES)) expect(readme).toContain(type[0].toUpperCase() + type.slice(1));
    for (const { name } of Object.values(ITEMS)) expect(readme).toContain(name);
    const line = readme.split('\n').find((text) => text.includes('side quests**'))!;
    for (const { town } of Object.values(QUESTS)) expect(line).toContain(town);
  });
});

describe('the title, the landing page and the link preview', () => {
  it('counts the towns and badges in the tagline and the description', () => {
    expect(TAGLINE).toBe(`Catch critters. Cross ${NUMBERS[towns]} towns. Win ${NUMBERS[badges]} badges.`);
    for (const part of [`${species.length} critters`, `${NUMBERS[towns]} towns`, `${NUMBERS[badges]} badges`]) expect(DESCRIPTION).toContain(part);
    expect(DESCRIPTION.length, 'short enough for a link preview').toBeLessThanOrEqual(200);
  });

  it('uses the one description for search engines and both kinds of link preview', () => {
    expect(page.match(/content="%DESCRIPTION%"/g)).toHaveLength(3);
  });

  it('names every town and badge on the landing page', () => {
    const line = /<p class="tagline">([^<]*)</.exec(page)![1];
    for (const { name } of TOWNS) expect(line).toContain(name);
    for (const name of Object.values(BADGES)) expect(line).toContain(name);
  });
});

describe('the licence list and the model list', () => {
  it('counts what is ours', () => {
    expect(licences).toContain(`${species.length} creatures, ${moves.length} moves, ${Object.keys(ITEMS).length} items, `
      + `${towns} towns, ${routes} routes, ${badges} Trial Halls, ${badges} badges and ${Object.keys(QUESTS).length} side quests`);
  });

  it('lists a model file for every creature and no other', () => {
    expect([...models.matchAll(/(\w+)\.glb/g)].map(([, id]) => id).sort()).toEqual(Object.keys(SPECIES).sort());
  });
});

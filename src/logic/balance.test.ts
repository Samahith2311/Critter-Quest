import { describe, expect, it } from 'vitest';
import { keeperTeam, startBattle, takeTurn } from './battle';
import { gainXp, xpReward, type Learning } from './collection';
import { createCreature, MOVES, player, resetPlayer, SPECIES, typeMultiplier, usableMoves, xpAt } from './creature';
import { MAPS, type Keeper } from './world';

const keeper = (name: string): Keeper =>
  Object.values(MAPS).flatMap((map) => map.npcs).find((npc) => npc.keeper?.name === name)!.keeper!;

const keeperXp = (...names: string[]): number => names
  .flatMap((name) => keeper(name).team)
  .reduce((sum, [species, level]) => sum + xpReward(createCreature(species, level)), 0);

/** XP for an average wild win on this map. */
function wildXp(map: string): number {
  const table = MAPS[map].wild!;
  const weight = table.reduce((sum, wild) => sum + wild.weight, 0);
  return table.reduce((sum, wild) => sum + (wild.weight / weight) * xpReward(createCreature(wild.species, Math.round((wild.min + wild.max) / 2))), 0);
}

function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Share of fights a lone creature, grown from level 5 and using its hardest hit, wins against a Keeper. */
function winShare(species: string, level: number, name: string, fights = 200): number {
  const random = seeded(1);
  let wins = 0;
  for (let i = 0; i < fights; i++) {
    resetPlayer();
    const mine = createCreature(species, 5);
    const turnedDown: Learning[] = []; // a fifth move is turned down
    gainXp(mine, xpAt(level) - mine.xp, () => undefined, turnedDown);
    player.party = [mine];
    player.bag = {};
    const { foe, keeper: side } = keeperTeam(keeper(name));
    const battle = startBattle(player, foe, side);
    while (!battle.outcome) {
      const score = (id: string) => {
        const { power, accuracy, type } = MOVES[id];
        return power * accuracy * (type === SPECIES[mine.species].type ? 1.5 : 1)
          * (type ? typeMultiplier(type, SPECIES[battle.foe.species].type) : 1);
      };
      const move = usableMoves(mine).reduce((best, id) => (score(id) > score(best) ? id : best));
      takeTurn(battle, { kind: 'move', move }, random);
    }
    if (battle.outcome === 'won') wins++;
  }
  return wins / fights;
}

describe('balance', () => {
  it('asks for at most 15 wild wins on Fernway to bring a starter to level 12 for Leader Fenn', () => {
    const fromKeepers = xpAt(5) + keeperXp('Keeper Wren', 'Keeper Tarn', 'Keeper Bram');
    expect(Math.ceil((xpAt(12) - fromKeepers) / wildXp('route'))).toBeLessThanOrEqual(15);
  });

  it('asks for at most 14 wild wins on Marram Path to reach level 22 for Leader Oriel', () => {
    const fromKeepers = xpAt(12) + keeperXp('Leader Fenn', 'Keeper Ebba', 'Keeper Isla', 'Keeper Corm', 'Keeper Skerry', 'Keeper Nell');
    expect(Math.ceil((xpAt(22) - fromKeepers) / wildXp('marram'))).toBeLessThanOrEqual(14);
  });

  it.each(['kindlet', 'brinny', 'mossop'])('lets a lone %s of level 13 beat Leader Fenn more often than not', (starter) => {
    expect(winShare(starter, 13, 'Leader Fenn')).toBeGreaterThan(0.5);
  });
});

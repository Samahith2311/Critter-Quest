import { describe, expect, it } from 'vitest';
import {
  afterBattle, canSwitch, chooseFoeMove, damage, ENDING_BADGE, fleeChance, keeperTeam, REMATCH_BADGE, rematchOpen, rematchTeam,
  startBattle, takeTurn, type Battle,
} from './battle';
import { catchChance } from './collection';
import { itemUse } from './shop';
import {
  createCreature, FALLBACK_MOVE, healParty, ITEMS, MOVES, pickWild, SPECIES, typeMultiplier, TYPES, usableMoves,
  type Player,
} from './creature';
import { moveCursor } from './menu';
import { newsFor } from './news';
import { BADGES, MAPS, type Keeper, type Location } from './world';

/** The leader, or the first Keeper with this name, as the map data has them. */
const keeperOn = (map: string, name: string): Keeper => MAPS[map].npcs.find((n) => n.keeper?.name === name)!.keeper!;

describe('what follows a battle', () => {
  const from: Location = { map: 'driftquayHall', x: 5, y: 2, facing: 'up' };
  const over = (outcome: Battle['outcome'], keeper?: Keeper) => {
    const battle = startBattle(newPlayer('kindlet'), createCreature('mossop', 5), keeper && keeperTeam(keeper).keeper);
    battle.outcome = outcome;
    return afterBattle(battle, from);
  };
  const fenn = () => keeperOn('hall', 'Leader Fenn');
  const oriel = () => keeperOn('driftquayHall', 'Leader Oriel');
  const ingle = () => keeperOn('kilnscarHall', 'Leader Ingle');

  // Deliberate: the ending and credits move to the last badge each time a new Trial Hall opens.
  it('rolls the ending and credits for the Anvil Badge, with its celebration waiting in the world after them', () => {
    expect(ENDING_BADGE).toBe('anvil');
    const [scene, to] = over('won', ingle());
    expect(scene).toBe('ending');
    expect(to).toEqual({ ...from, celebrate: 'Anvil Badge!', message: 'The Anvil Badge is yours! Every hearth in Kilnscar burns brighter tonight.' });
  });

  it.each([
    ['Gale', fenn, 'The Gale Badge is yours! The road north of Fernway will open for you.'],
    ['Anchor', oriel, 'The Anchor Badge is yours! The road east of Driftquay will open for you.'],
  ])('no longer rolls them for the %s Badge, which gets a short celebration in the world, in its own words', (name, leader, message) => {
    expect(over('won', leader())).toEqual(['world', { ...from, celebrate: `${name} Badge!`, message }]);
  });

  it('counts the road east as told once the Anchor Badge has said it, so that no later load says it again', () => {
    const player = Object.assign(newPlayer('kindlet'), { badges: ['gale', 'anchor'] });
    const battle = startBattle(player, createCreature('mossop', 5), keeperTeam(oriel()).keeper);
    battle.outcome = 'won';
    afterBattle(battle, from);
    expect(player.told).toEqual(['eastRoad']);
    expect(newsFor(player)).toBeUndefined();
  });

  it('has words of its own for every badge there is', () => {
    const words = Object.keys(BADGES).map((badge) => {
      const leader = Object.values(MAPS).flatMap((map) => map.npcs).find((n) => n.keeper?.badge === badge)!.keeper!;
      return over('won', leader)[1].message;
    });
    expect(new Set(words).size).toBe(3);
    expect(words).not.toContain(undefined);
  });

  it('goes straight back after any other battle', () => {
    expect(over('won', keeperOn('driftquayHall', 'Keeper Nell'))).toEqual(['world', from]);
    for (const outcome of ['won', 'fled', 'caught'] as const) expect(over(outcome), outcome).toEqual(['world', from]);
  });

  it('wakes a loser at the Rest House, even against the final leader', () => {
    const [scene, to] = over('lost', ingle());
    expect(scene).toBe('world');
    expect(to).toMatchObject({ map: 'rest' });
    expect(to.celebrate).toBeUndefined();
  });
});

describe('rematches', () => {
  const from: Location = { map: 'route', x: 12, y: 9, facing: 'right' };
  const wren = () => keeperOn('route', 'Keeper Wren');
  /** Both badges, and these Keepers beaten. */
  const champion = (...beaten: string[]) => Object.assign(newPlayer('mosshorn'), { badges: ['gale', 'anchor'], beaten });
  /** Fights a rematch to its end: won by leaving the last foe on 1 HP, lost by leaving yourself on 1. */
  const rematch = (player: Player, keeper: Keeper, win: boolean) => {
    const side = rematchTeam(keeper);
    const battle = startBattle(player, side.foe, side.keeper);
    if (win) {
      side.keeper.rest.length = 0;
      battle.foe.hp = 1;
      player.party[0].spd = 999;
    } else {
      player.party[0].hp = 1;
      player.party[0].spd = 0;
    }
    takeTurn(battle, { kind: 'move', move: player.party[0].moves[0] }, high);
    return battle;
  };

  const keepers = Object.values(MAPS).flatMap((map) => map.npcs.flatMap((npc) => (npc.keeper ? [npc.keeper] : [])));
  /** The team and prize of each rematch that names this badge to open it, or none. */
  const table = (badge?: string) => Object.fromEntries(keepers.filter((k) => k.rematch && k.rematch.badge === badge)
    .map(({ id, rematch: again }) => [id, `${again!.team.map(([s, l]) => `${s} ${l}`).join(', ')} = ${again!.prize}`]));

  it('has the team and prize proposed for the six Keepers and the Leader met after the Anchor Badge', () => {
    expect(table('anvil')).toEqual({
      'climb-brindle': 'huffurnace 32, cataroar 32 = 520',
      'climb-fallow': 'cairngrove 32, vanemast 33 = 560',
      'climb-heddle': 'vanemast 33, cataroar 33, crooklume 34 = 620',
      'kiln-clinker': 'huffurnace 34, flintmail 34 = 680',
      'kiln-tansy': 'lanterlo 35, bonfang 35 = 720',
      'kiln-ingle': 'bonfang 36, flintmail 37, huffurnace 38 = 1200',
    });
    expect(keepers.filter((k) => !k.rematch), 'everyone has one').toEqual([]);
  });

  it('carries on from the first ten: every new one is above them in level, and Leader Ingle is above all in level and prize', () => {
    const top = (k: Keeper) => Math.max(...k.rematch!.team.map(([, level]) => level));
    const low = (k: Keeper) => Math.min(...k.rematch!.team.map(([, level]) => level));
    const [ingle] = keepers.filter((k) => k.badge === 'anvil');
    const later = keepers.filter((k) => k.rematch!.badge === 'anvil');
    const first = keepers.filter((k) => !k.rematch!.badge);
    expect(Math.min(...later.map(low))).toBeGreaterThanOrEqual(Math.max(...first.map(top)));
    for (const k of keepers.filter((other) => other !== ingle)) {
      expect(top(k), k.name).toBeLessThan(low(ingle));
      expect(k.rematch!.prize, k.name).toBeLessThan(ingle.rematch!.prize);
    }
    for (const k of later) {
      expect(low(k), `${k.name}, against the first fight`).toBeGreaterThan(Math.max(...k.team.map(([, level]) => level)));
      expect(k.rematch!.prize, k.name).toBeGreaterThan(k.prize);
    }
  });

  it('brings the 70 power moves in every new team, and the 120 power ones with Leader Ingle', () => {
    for (const k of keepers.filter((other) => other.rematch!.badge === 'anvil')) {
      const { foe, keeper } = rematchTeam(k);
      for (const creature of [foe, ...keeper.rest]) {
        const powers = creature.moves.map((move) => MOVES[move].power);
        expect(powers, `${k.name}: ${creature.species}`).toContain(70);
        expect(powers.includes(120), `${k.name}: ${creature.species}`).toBe(k.badge === 'anvil');
      }
    }
  });

  it('has the approved team and prize for the ten Keepers and Leaders of the first two towns', () => {
    expect(table(undefined)).toEqual({
      'route-wren': 'galecrest 24, mosshorn 24 = 200',
      'route-tarn': 'bonfang 25, galecrest 25 = 220',
      'marram-ebba': 'bulwhelk 26, billowyrm 26 = 320',
      'hall-bram': 'galecrest 26, billowyrm 26 = 300',
      'marram-isla': 'rushstilt 27, bulwhelk 27 = 340',
      'marram-corm': 'flintmail 28, billowyrm 28, bulwhelk 29 = 400',
      'quay-skerry': 'brinemaw 28, bulwhelk 28 = 450',
      'quay-nell': 'bulwhelk 29, brinemaw 29 = 480',
      'hall-fenn': 'galecrest 28, billowyrm 28, galecrest 30 = 700',
      'quay-oriel': 'glimbuoy 30, brinemaw 31, bulwhelk 32 = 1000',
    });
  });

  it('opens only with the Anchor Badge, for a Keeper already beaten and not yet rematched', () => {
    expect(REMATCH_BADGE).toBe('anchor'); // its own constant: the ending will move on, these ten rematches will not
    expect(rematchOpen(champion('route-wren'), wren())).toBe(true);
    expect(rematchOpen(champion(), wren())).toBe(false);
    expect(rematchOpen(Object.assign(champion('route-wren'), { badges: ['gale'] }), wren())).toBe(false);
    expect(rematchOpen(Object.assign(champion('route-wren'), { rematched: ['route-wren'] }), wren())).toBe(false);
  });

  it('opens with the Anvil Badge for the six met after the Anchor Badge, and changes nothing for the first ten', () => {
    const everyone = keepers.map((k) => k.id);
    const open = (...badges: string[]) => {
      const player = Object.assign(champion(...everyone), { badges });
      return keepers.filter((k) => rematchOpen(player, k)).map((k) => k.id);
    };
    const later = Object.keys(table('anvil'));
    expect(open('gale')).toEqual([]);
    expect(open('gale', 'anchor')).toEqual(everyone.filter((id) => !later.includes(id)));
    expect(open('gale', 'anchor')).toHaveLength(10);
    expect(open('gale', 'anchor', 'anvil')).toEqual(everyone);
  });

  it.each([
    ['climb', 'Keeper Brindle'], ['climb', 'Keeper Fallow'], ['climb', 'Keeper Heddle'],
    ['kilnscarHall', 'Keeper Clinker'], ['kilnscarHall', 'Keeper Tansy'], ['kilnscarHall', 'Leader Ingle'],
  ])('on %s with %s: lost it stays on offer, won it is over, with no badge, ending or duplicate', (map, name) => {
    const keeper = keeperOn(map, name);
    const player = Object.assign(champion(keeper.id), { badges: ['gale', 'anchor', 'anvil'] });
    expect(rematch(player, keeper, false).outcome).toBe('lost');
    expect([player.rematched, player.money, rematchOpen(player, keeper)]).toEqual([[], 0, true]);

    healParty(player.party);
    const battle = rematch(player, keeper, true);
    expect(battle.outcome).toBe('won');
    expect(player.money).toBe(keeper.rematch!.prize);
    expect(player.badges).toEqual(['gale', 'anchor', 'anvil']);
    expect(player.beaten).toEqual([keeper.id]);
    expect(player.rematched).toEqual([keeper.id]);
    expect(rematchOpen(player, keeper)).toBe(false);
    expect(afterBattle(battle, from)).toEqual(['world', from]);
  });

  it('allows no running and no catching, as in any Keeper battle', () => {
    const player = Object.assign(champion('kiln-ingle'), { badges: ['gale', 'anchor', 'anvil'], bag: { rivetedSnare: 1 } });
    const { foe, keeper } = rematchTeam(keeperOn('kilnscarHall', 'Leader Ingle'));
    const battle = startBattle(player, foe, keeper);
    expect(takeTurn(battle, { kind: 'run' }, high).map((e) => e.text)).toEqual(['There is no running from a Keeper!']);
    expect(takeTurn(battle, { kind: 'item', item: 'rivetedSnare', index: 0 }, high).map((e) => e.text)).toEqual(["You can't catch a Keeper's critter!"]);
    expect(player.bag.rivetedSnare).toBe(1);
    expect(battle.outcome).toBeNull();
  });

  it('can be won once, for its prize, and never adds a duplicate to the beaten list', () => {
    const player = champion('route-wren');
    expect(rematch(player, wren(), true).outcome).toBe('won');
    expect(player.beaten).toEqual(['route-wren']);
    expect(player.rematched).toEqual(['route-wren']);
    expect(player.money).toBe(200);
    expect(rematchOpen(player, wren())).toBe(false);
  });

  it('stays on offer after a loss', () => {
    const player = champion('route-wren');
    const battle = rematch(player, wren(), false);
    expect(battle.outcome).toBe('lost');
    expect(afterBattle(battle, from)[1]).toMatchObject({ map: 'rest' });
    expect(player.rematched).toEqual([]);
    expect(player.beaten).toEqual(['route-wren']);
    expect(rematchOpen(player, wren())).toBe(true);
  });

  it.each([['hall', 'Leader Fenn'], ['driftquayHall', 'Leader Oriel']])('against %s %s gives no badge, ending or celebration', (map, name) => {
    const leader = keeperOn(map, name);
    const player = champion(leader.id);
    const battle = rematch(player, leader, true);
    expect(player.badges).toEqual(['gale', 'anchor']);
    expect(afterBattle(battle, from)).toEqual(['world', from]);
    expect(battle.keeper!.leader).toBe(true);
  });
});

describe('a badge', () => {
  it.each([
    ['anchor', 'Anchor', 'driftquayHall', 'Leader Oriel'], ['anvil', 'Anvil', 'kilnscarHall', 'Leader Ingle'],
  ])('(%s) is awarded once the last creature of its leader is down', (badge, name, map, leader) => {
    const player = newPlayer('mossop');
    const { foe, keeper } = keeperTeam(keeperOn(map, leader));
    const battle = startBattle(player, foe, keeper);
    keeper.rest.length = 0;
    battle.foe.hp = 1;
    const log = takeTurn(battle, { kind: 'move', move: player.party[0].moves[0] }, () => 0);
    expect(player.badges).toEqual([badge]);
    expect(log.map((e) => e.text)).toContain(`You earned the ${name} Badge!`);
  });
});

/** Never crits, always rolls the highest damage, and the foe takes its best move. */
const high = () => 0.99;

const newPlayer = (...ids: string[]): Player => ({
  party: ids.map((id) => createCreature(id, 12)),
  storage: [],
  bag: { tonic: 1 },
  seen: [],
  caught: [],
  money: 0,
  badges: [],
  beaten: [],
  restHouse: 'rest',
  visited: ['town'],
  rematched: [],
  quests: {},
  floats: [],
  told: [],
});

describe('data', () => {
  it('has 27 creatures, 4 types and 40 moves', () => {
    expect(Object.keys(SPECIES)).toHaveLength(27);
    expect(Object.keys(TYPES)).toHaveLength(4);
    const typed = Object.entries(MOVES).filter(([id]) => id !== FALLBACK_MOVE);
    expect(typed).toHaveLength(40);
    for (const [id, move] of typed) {
      expect(TYPES[move.type!], id).toBeDefined();
      expect(move.uses, id).toBeGreaterThan(0);
    }
    for (const { accuracy } of Object.values(MOVES)) {
      expect(accuracy).toBeGreaterThan(0);
      expect(accuracy).toBeLessThanOrEqual(100);
    }
  });

  const NEW_MOVES: Record<string, [string, string, string]> = {
    ember: ['Cinder Flick', 'Slag Hurl', 'Forge Burst'],
    brine: ['Spray Jab', 'Reef Grind', 'Flood Crest'],
    moss: ['Pod Pop', 'Briar Coil', 'Canopy Fall'],
    gale: ['Dust Whirl', 'Updraft Ram', 'Roaring Gyre'],
  };
  const TIERS = [{ power: 40, accuracy: 100, uses: 28 }, { power: 75, accuracy: 85, uses: 10 }, { power: 100, accuracy: 70, uses: 5 }];
  const idOf = (name: string) => Object.keys(MOVES).find((id) => MOVES[id].name === name)!;

  it('gives each type a light, a heavy and a finisher move among its new ones', () => {
    for (const [type, names] of Object.entries(NEW_MOVES)) {
      names.forEach((name, tier) => expect(MOVES[idOf(name)], name).toMatchObject({ name, type, ...TIERS[tier] }));
    }
  });

  const FORGE_MOVES: Record<string, [string, string, string]> = {
    ember: ['Tong Pinch', 'Rivet Volley', 'Crucible Pour'],
    brine: ['Pebble Skim', 'Sluice Surge', 'Weir Break'],
    moss: ['Thistle Rake', 'Bracken Clutch', 'Cairn Topple'],
    gale: ['Vane Spin', 'Crag Whistle', 'Summit Shear'],
  };
  const FORGE_TIERS = [{ power: 55, accuracy: 100, uses: 18 }, { power: 70, accuracy: 100, uses: 6 }, { power: 120, accuracy: 70, uses: 3 }];

  it('gives each type a steady, a sure and a mighty move from Expansion 2', () => {
    for (const [type, names] of Object.entries(FORGE_MOVES)) {
      names.forEach((name, tier) => expect(MOVES[idOf(name)], name).toMatchObject({ name, type, ...FORGE_TIERS[tier] }));
    }
  });

  // The steady and sure moves never miss, but run out sooner than the moves around them. So the rule is no longer that
  // every stronger move is less accurate, but that no move beats another of its type in every way.
  it('makes a stronger move of a type pay for it, in accuracy or in uses', () => {
    for (const type of Object.keys(TYPES)) {
      const moves = Object.values(MOVES).filter((m) => m.type === type);
      expect(moves, type).toHaveLength(10);
      for (const strong of moves) {
        for (const weak of moves.filter((m) => m.power < strong.power)) {
          expect(strong.accuracy < weak.accuracy || strong.uses! < weak.uses!, `${strong.name} over ${weak.name}`).toBe(true);
        }
      }
    }
  });

  it('describes every move in a short sentence of its own', () => {
    for (const { name, about } of Object.values(MOVES)) {
      expect(about, name).toMatch(/^[A-Z].{8,46}\.$/);
    }
    expect(new Set(Object.values(MOVES).map((m) => m.about)).size).toBe(Object.keys(MOVES).length);
  });

  it('misses 30% of the time with each of the finishers, old and new', () => {
    for (const type of Object.keys(TYPES)) {
      for (const move of [NEW_MOVES[type][2], FORGE_MOVES[type][2]].map(idOf)) {
        const used = (roll: number) => {
          const player = newPlayer('kindlet');
          player.party[0].moves = [move];
          player.party[0].uses = { [move]: 1 };
          const foe = createCreature('mossop', 8);
          const log = takeTurn(startBattle(player, foe), { kind: 'move', move }, () => roll);
          expect(player.party[0].uses[move], move).toBe(0); // a miss spends the use as well
          return log[1].text;
        };
        expect(used(0.29), move).toBe('It misses!');
        expect(used(0.31), move).not.toBe('It misses!');
      }
    }
  });

  it('teaches every creature the four strongest moves of its type at 24, 27, 30 and 36', () => {
    for (const id of Object.keys(SPECIES)) {
      const [, heavy, finisher] = NEW_MOVES[SPECIES[id].type];
      const [, sure, mighty] = FORGE_MOVES[SPECIES[id].type];
      expect(SPECIES[id].learnset.slice(-4), id)
        .toEqual([[24, idOf(heavy)], [27, idOf(sure)], [30, idOf(finisher)], [36, idOf(mighty)]]);
    }
  });

  it('teaches every creature a move of its own type at level 5: the light one, or the steady one from Heather Climb on', () => {
    const FIRST_EIGHTEEN = 18;
    Object.entries(SPECIES).forEach(([id, species], i) => {
      const [name] = (i < FIRST_EIGHTEEN ? NEW_MOVES : FORGE_MOVES)[species.type];
      expect(species.learnset.find(([level]) => level === 5), id).toEqual([5, idOf(name)]);
      expect(createCreature(id, 5).moves, id).toContain(idOf(name)); // so a new starter has it
    });
  });

  it('leaves no move unlearnable', () => {
    const taught = new Set(Object.values(SPECIES).flatMap((s) => s.learnset.map(([, move]) => move)));
    expect(Object.keys(MOVES).filter((id) => id !== FALLBACK_MOVE && !taught.has(id))).toEqual([]);
  });

  it('puts the new powers through the damage formula', () => {
    // Level 30, Attack 50 into Defense 40, same type, strong against, top roll.
    const hit = (power: number) => damage(30, 1, power, 50, 40, 1.5, 2, 255);
    expect([hit(40), hit(75), hit(100)]).toEqual([48, 84, 111]);
    expect([hit(55), hit(70), hit(120)]).toEqual([63, 79, 132]);
  });

  it('only refers to things that exist, with names that fit the menus', () => {
    for (const [id, species] of Object.entries(SPECIES)) {
      expect(TYPES[species.type], id).toBeDefined();
      for (const [, move] of species.learnset) expect(MOVES[move], move).toBeDefined();
    }
    for (const { name } of [...Object.values(SPECIES), ...Object.values(MOVES), ...Object.values(ITEMS)]) {
      expect(name.length, name).toBeLessThanOrEqual(14); // Bracken Clutch, the longest seen to fit on a phone
    }
  });

  it('lists known wild creatures wherever encounters happen', () => {
    for (const map of Object.values(MAPS)) {
      if (map.encounterRate === 0) continue;
      expect(map.wild?.length).toBeGreaterThan(0);
      for (const wild of map.wild!) expect(SPECIES[wild.species]).toBeDefined();
    }
  });
});

describe('creatures', () => {
  it('derives stats from level', () => {
    expect(createCreature('kindlet', 12)).toMatchObject({ hp: 32, maxHp: 32, atk: 18, def: 14, spd: 19 });
  });

  it('knows at most the four newest moves', () => {
    expect(createCreature('kindlet', 1).moves).toEqual(['coalNip']);
    expect(createCreature('kindlet', 20).moves).toEqual(['cinderFlick', 'sootPuff', 'kilnRush', 'pyreCrash']);
  });

  it('picks wild creatures by weight within the level range', () => {
    const table = [
      { species: 'pipwing', weight: 3, min: 8, max: 10 },
      { species: 'lanterlo', weight: 1, min: 11, max: 11 },
    ];
    expect(pickWild(table, () => 0)).toMatchObject({ species: 'pipwing', level: 8 });
    expect(pickWild(table, high)).toMatchObject({ species: 'lanterlo', level: 11 });
  });
});

describe('type chart', () => {
  it('matches the plan', () => {
    const strong = [['ember', 'moss'], ['moss', 'brine'], ['brine', 'ember'], ['brine', 'gale'], ['gale', 'moss']] as const;
    for (const [attack, defend] of strong) {
      expect(typeMultiplier(attack, defend), `${attack}>${defend}`).toBe(2);
      expect(typeMultiplier(defend, attack), `${defend}<${attack}`).toBe(0.5);
    }
    expect(typeMultiplier('ember', 'ember')).toBe(1);
    expect(typeMultiplier('ember', 'gale')).toBe(1);
  });
});

describe('damage', () => {
  it('follows the formula', () => {
    expect(damage(10, 1, 50, 20, 20, 1, 1, 255)).toBe(8);
    expect(damage(10, 2, 50, 20, 20, 1, 1, 255)).toBe(12);
    expect(damage(10, 1, 50, 20, 20, 1.5, 2, 255)).toBe(24);
    expect(damage(10, 1, 50, 20, 20, 1, 1, 217)).toBe(6);
  });

  it('does at least 1, unless the target is immune', () => {
    expect(damage(1, 1, 1, 1, 100, 1, 0.5, 217)).toBe(1);
    expect(damage(10, 1, 50, 20, 20, 1, 0, 255)).toBe(0);
  });
});

describe('turns', () => {
  it('lets the faster creature move first', () => {
    const fast = takeTurn(startBattle(newPlayer('pipwing'), createCreature('mossop', 8)), { kind: 'move', move: 'dustWhirl' }, high);
    expect(fast[0].text).toBe('Pipwing used Dust Whirl!');
    const slow = takeTurn(startBattle(newPlayer('mossop'), createCreature('pipwing', 12)), { kind: 'move', move: 'podPop' }, high);
    expect(slow[0].text).toMatch(/^Wild Pipwing used/);
  });

  it('stops a knocked out creature from acting and wins the battle', () => {
    const foe = createCreature('mossop', 8);
    foe.hp = 1;
    const battle = startBattle(newPlayer('kindlet'), foe);
    const log = takeTurn(battle, { kind: 'move', move: 'cinderFlick' }, high);
    expect(battle.outcome).toBe('won');
    expect(log.some((e) => e.text.startsWith('Wild Mossop used'))).toBe(false);
  });

  it('asks for a new creature after a knock out, without a free hit', () => {
    const player = newPlayer('mossop', 'brinny');
    player.party[0].hp = 1;
    const battle = startBattle(player, createCreature('pipwing', 12));
    takeTurn(battle, { kind: 'move', move: 'podPop' }, high);
    expect(battle.mustSwitch).toBe(true);
    expect(takeTurn(battle, { kind: 'move', move: 'podPop' }, high)).toEqual([]);
    takeTurn(battle, { kind: 'switch', index: 1 }, high);
    expect(battle).toMatchObject({ active: 1, mustSwitch: false });
    expect(player.party[1].hp).toBe(player.party[1].maxHp);
  });

  it('is lost when the whole team is down', () => {
    const player = newPlayer('mossop');
    player.party[0].hp = 1;
    const battle = startBattle(player, createCreature('pipwing', 12));
    takeTurn(battle, { kind: 'move', move: 'podPop' }, high);
    expect(battle.outcome).toBe('lost');
  });

  it('starts with the first creature that can still fight', () => {
    const player = newPlayer('mossop', 'brinny');
    player.party[0].hp = 0;
    expect(startBattle(player, createCreature('pipwing', 8)).active).toBe(1);
  });

  it('gives the foe a turn after a switch', () => {
    const player = newPlayer('mossop', 'brinny');
    takeTurn(startBattle(player, createCreature('pipwing', 12)), { kind: 'switch', index: 1 }, high);
    expect(player.party[1].hp).toBeLessThan(player.party[1].maxHp);
  });

  it('uses up an item and a turn only when it does something', () => {
    const player = newPlayer('brinny');
    const battle = startBattle(player, createCreature('pipwing', 8));
    takeTurn(battle, { kind: 'item', item: 'tonic', index: 0 }, high);
    expect(player.bag.tonic).toBe(1);
    expect(player.party[0].hp).toBe(player.party[0].maxHp);
    player.party[0].hp = 5;
    const log = takeTurn(battle, { kind: 'item', item: 'tonic', index: 0 }, high);
    expect(player.bag.tonic).toBe(0);
    expect(log[0].hp).toBe(25);
    expect(log.length).toBeGreaterThan(1);
  });

  it('can flee, or lose the turn trying', () => {
    expect(fleeChance(20, 10)).toBe(1);
    expect(fleeChance(10, 10)).toBe(0.75);
    expect(fleeChance(1, 100)).toBe(0.25);
    const away = startBattle(newPlayer('mossop'), createCreature('pipwing', 12));
    takeTurn(away, { kind: 'run' }, () => 0);
    expect(away.outcome).toBe('fled');
    const player = newPlayer('mossop');
    const stuck = startBattle(player, createCreature('pipwing', 12));
    takeTurn(stuck, { kind: 'run' }, high);
    expect(stuck.outcome).toBeNull();
    expect(player.party[0].hp).toBeLessThan(player.party[0].maxHp);
  });
});

describe('accuracy and uses', () => {
  it('can miss, and a miss still spends a use', () => {
    const player = newPlayer('kindlet'); // faster than the foe
    const foe = createCreature('mossop', 8);
    const log = takeTurn(startBattle(player, foe), { kind: 'move', move: 'kilnRush' }, () => 0.05); // 90% accuracy
    expect(log.slice(0, 2).map((e) => e.text)).toEqual(['Kindlet used Kiln Rush!', 'It misses!']);
    expect(foe.hp).toBe(foe.maxHp);
    expect(player.party[0].uses.kilnRush).toBe(MOVES.kilnRush.uses! - 1);
  });

  it('refuses a spent move and offers the fallback only when all are spent', () => {
    const player = newPlayer('kindlet');
    const mine = player.party[0];
    const battle = startBattle(player, createCreature('mossop', 8));
    mine.uses.cinderFlick = 0;
    expect(takeTurn(battle, { kind: 'move', move: 'cinderFlick' }, high)).toEqual([]);
    expect(takeTurn(battle, { kind: 'move', move: FALLBACK_MOVE }, high)).toEqual([]);
    for (const id of mine.moves) mine.uses[id] = 0;
    expect(usableMoves(mine)).toEqual([FALLBACK_MOVE]);
    expect(takeTurn(battle, { kind: 'move', move: FALLBACK_MOVE }, high)[0].text).toBe('Kindlet used Tired Swat!');
  });

  it('keeps the foe to moves it can still use', () => {
    const foe = createCreature('brinny', 12);
    foe.uses.undertow = 0;
    expect(chooseFoeMove(foe, createCreature('kindlet', 12), high)).toBe('foamSlap');
  });

  it('restores HP and uses when healed', () => {
    const mine = createCreature('kindlet', 12);
    mine.hp = 0;
    mine.uses.cinderFlick = 0;
    healParty([mine]);
    expect(mine).toEqual(createCreature('kindlet', 12));
  });
});

describe('enemy AI', () => {
  it('usually takes the strongest move against its target', () => {
    const foe = createCreature('brinny', 12); // Burr Toss, Spray Jab, Foam Slap, Undertow
    expect(chooseFoeMove(foe, createCreature('kindlet', 12), high)).toBe('undertow');
    expect(chooseFoeMove(foe, createCreature('brinny', 12), () => 0)).toBe('burrToss');
  });
});

describe('menu cursor', () => {
  it('moves around a two-column grid without leaving it', () => {
    expect(moveCursor(0, 'right', 4, 2)).toBe(1);
    expect(moveCursor(1, 'down', 4, 2)).toBe(3);
    expect(moveCursor(1, 'right', 4, 2)).toBe(1);
    expect(moveCursor(0, 'up', 4, 2)).toBe(0);
    expect(moveCursor(1, 'down', 3, 2)).toBe(1);
  });

  it('moves up and down a list', () => {
    expect(moveCursor(0, 'down', 3, 1)).toBe(1);
    expect(moveCursor(2, 'down', 3, 1)).toBe(2);
    expect(moveCursor(2, 'left', 3, 1)).toBe(2);
  });
});

describe('Wake Salts and the Braid Snare', () => {
  /** Brinny leads Mossop against a wild Pipwing, with a few of everything in the bag. */
  const duo = () => {
    const player = newPlayer('brinny', 'mossop');
    player.bag = { wakeSalts: 2, tonic: 1, snare: 1, braidSnare: 1 };
    return { player, battle: startBattle(player, createCreature('pipwing', 4)) };
  };
  const salts = { kind: 'item', item: 'wakeSalts', index: 1 } as const;

  it('costs 120 for Wake Salts (half HP) and 40 for a Braid Snare (catch bonus 1.5)', () => {
    expect(ITEMS.wakeSalts).toEqual({ name: 'Wake Salts', price: 120, revive: 0.5 });
    expect(ITEMS.braidSnare).toEqual({ name: 'Braid Snare', price: 40, catchBonus: 1.5 });
  });

  it('wakes a fainted creature with half its HP, uses one up and lets the foe take its turn', () => {
    const { player, battle } = duo();
    const [lead, fainted] = player.party;
    fainted.hp = 0;
    fainted.uses.podPop = 3;
    const log = takeTurn(battle, salts, high);
    expect(fainted.hp).toBe(Math.floor(fainted.maxHp / 2));
    expect(fainted.uses.podPop).toBe(3); // move uses stay as they were
    expect(player.bag.wakeSalts).toBe(1);
    expect(log[0].text).toBe(`Mossop wakes up with ${Math.floor(fainted.maxHp / 2)} HP.`);
    expect(lead.hp).toBeLessThan(lead.maxHp);
    expect(canSwitch(battle, 1)).toBe(true);
  });

  it('does nothing for a standing creature, healthy or hurt, and wastes neither the item nor the turn', () => {
    const { player, battle } = duo();
    const [lead, other] = player.party;
    for (const hp of [other.maxHp, 1]) {
      other.hp = hp;
      expect(takeTurn(battle, salts, high).map((e) => e.text)).toEqual(['It would have no effect.']);
      expect(other.hp).toBe(hp);
    }
    expect(takeTurn(battle, { ...salts, index: 0 }, high).map((e) => e.text)).toEqual(['It would have no effect.']);
    expect(player.bag.wakeSalts).toBe(2);
    expect(lead.hp).toBe(lead.maxHp);
  });

  it('does nothing without Wake Salts in the bag, or for an empty team slot', () => {
    const { player, battle } = duo();
    player.party[1].hp = 0;
    player.bag.wakeSalts = 0;
    takeTurn(battle, salts, high);
    expect(player.party[1].hp).toBe(0);
    player.bag.wakeSalts = 1;
    takeTurn(battle, { ...salts, index: 5 }, high);
    expect(player.bag.wakeSalts).toBe(1);
  });

  it('still leaves a Tonic useless on a fainted creature', () => {
    const { player, battle } = duo();
    player.party[1].hp = 0;
    takeTurn(battle, { kind: 'item', item: 'tonic', index: 1 }, high);
    expect(player.party[1].hp).toBe(0);
    expect(player.bag.tonic).toBe(1);
  });

  it('gives the Braid Snare half as much again of the catch chance, never above certainty', () => {
    const full = createCreature('kindlet', 5); // catch rate 120
    expect(catchChance(full, ITEMS.snare.catchBonus!)).toBeCloseTo(120 / 255 / 3);
    expect(catchChance(full, ITEMS.braidSnare.catchBonus!)).toBeCloseTo((120 / 255 / 3) * 1.5);
    const weak = createCreature('pipwing', 4); // catch rate 200
    weak.hp = 1;
    expect(catchChance(weak, ITEMS.braidSnare.catchBonus!)).toBe(1);
  });

  it('throws whichever snare was picked, with its own bonus', () => {
    for (const [item, outcome] of [['snare', null], ['braidSnare', 'caught']] as const) {
      const { player } = duo();
      const battle = startBattle(player, createCreature('kindlet', 5));
      takeTurn(battle, { kind: 'item', item, index: 0 }, () => 0.2); // between the two chances
      expect(battle.outcome, item).toBe(outcome);
      expect(player.bag[item], item).toBe(0);
    }
  });

  it('says what every item does', () => {
    expect(Object.fromEntries(Object.entries(ITEMS).map(([id, item]) => [id, itemUse(item)]))).toEqual({
      snare: 'Catches a wild creature',
      tonic: 'Heals 20 HP',
      bigTonic: 'Heals 50 HP',
      braidSnare: 'Catches wild creatures more often',
      wakeSalts: 'Wakes a fainted creature',
      rivetedSnare: 'Catches twice as often',
      kettleTonic: 'Heals 100 HP',
    });
  });
});

describe('the Riveted Snare and the Kettle Tonic', () => {
  it('cost 90 (catch bonus 2) and 100 (heals 100 HP)', () => {
    expect(ITEMS.rivetedSnare).toEqual({ name: 'Riveted Snare', price: 90, catchBonus: 2 });
    expect(ITEMS.kettleTonic).toEqual({ name: 'Kettle Tonic', price: 100, heal: 100 });
  });

  it('are the best of their kind, and no cheaper for what they do than the ones before', () => {
    const better = (key: 'catchBonus' | 'heal', ids: string[]) => {
      for (let i = 1; i < ids.length; i++) {
        const [less, more] = [ITEMS[ids[i - 1]], ITEMS[ids[i]]];
        expect(more[key]!, more.name).toBeGreaterThan(less[key]!);
        expect(more.price / more[key]!, more.name).toBeGreaterThanOrEqual(less.price / less[key]!);
      }
    };
    better('catchBonus', ['snare', 'braidSnare', 'rivetedSnare']);
    better('heal', ['tonic', 'bigTonic', 'kettleTonic']);
  });

  it('gives the Riveted Snare twice the catch chance of a Snare, never above certainty', () => {
    const full = createCreature('kindlet', 5); // catch rate 120
    expect(catchChance(full, ITEMS.rivetedSnare.catchBonus!)).toBeCloseTo((120 / 255 / 3) * 2);
    const weak = createCreature('kindlet', 5);
    weak.hp = 1;
    expect(catchChance(weak, ITEMS.snare.catchBonus!)).toBeLessThan(0.5);
    const easy = createCreature('pipwing', 4); // catch rate 200
    easy.hp = 1;
    expect(catchChance(easy, ITEMS.rivetedSnare.catchBonus!)).toBe(1);
  });

  it('catches with a Riveted Snare what a Braid Snare lets go, and uses it up', () => {
    for (const [item, outcome] of [['braidSnare', null], ['rivetedSnare', 'caught']] as const) {
      const player = newPlayer('brinny');
      player.bag = { [item]: 1 };
      const battle = startBattle(player, createCreature('kindlet', 5));
      takeTurn(battle, { kind: 'item', item, index: 0 }, () => 0.27); // between the two chances
      expect(battle.outcome, item).toBe(outcome);
      expect(player.bag[item], item).toBe(0);
    }
  });

  it('keeps a Riveted Snare from a Keeper\'s critter, and does not use it up', () => {
    const player = newPlayer('brinny');
    player.bag = { rivetedSnare: 1 };
    const { foe, keeper } = keeperTeam(keeperOn('route', 'Keeper Wren'));
    const battle = startBattle(player, foe, keeper);
    takeTurn(battle, { kind: 'item', item: 'rivetedSnare', index: 0 }, () => 0);
    expect(battle.outcome).toBeNull();
    expect(player.bag.rivetedSnare).toBe(1);
  });

  it('heals 100 HP with a Kettle Tonic, or as much as is missing', () => {
    for (const [hurt, gained] of [[120, 100], [60, 60]]) {
      const player = newPlayer('mossop');
      const other = createCreature('mosshorn', 60);
      player.party.push(other);
      expect(other.maxHp).toBeGreaterThan(121);
      other.hp = other.maxHp - hurt;
      player.bag = { kettleTonic: 1 };
      const log = takeTurn(startBattle(player, createCreature('pipwing', 4)), { kind: 'item', item: 'kettleTonic', index: 1 }, high);
      expect(log[0].text).toBe(`Mosshorn drinks a Kettle Tonic and gets ${gained} HP back.`);
      expect(other.hp).toBe(other.maxHp - hurt + gained);
      expect(player.bag.kettleTonic).toBe(0);
    }
  });

  it('leaves a Kettle Tonic useless on a fainted or a healthy creature', () => {
    for (const hp of [0, 99999]) {
      const player = newPlayer('mossop', 'brinny');
      player.party[1].hp = Math.min(hp, player.party[1].maxHp);
      player.bag = { kettleTonic: 1 };
      const log = takeTurn(startBattle(player, createCreature('pipwing', 4)), { kind: 'item', item: 'kettleTonic', index: 1 }, high);
      expect(log.map((e) => e.text)).toEqual(['It would have no effect.']);
      expect(player.bag.kettleTonic).toBe(1);
    }
  });
});

describe('Keeper battles', () => {
  const keeper = (badge?: string) => keeperTeam({
    id: 'k', name: 'Keeper Test', team: [['pipwing', 4], ['pipwing', 4]], prize: 40, badge, after: '',
  });
  const start = (badge?: string) => {
    const player = newPlayer('brinny');
    const { foe, keeper: side } = keeper(badge);
    return { player, battle: startBattle(player, foe, side) };
  };

  it('sends out the next creature, with no foe attack that turn', () => {
    const { player, battle } = start();
    const first = battle.foe;
    first.hp = 1;
    const log = takeTurn(battle, { kind: 'move', move: 'sprayJab' }, high);
    expect(battle.foe).not.toBe(first);
    expect(battle.outcome).toBeNull();
    expect(player.party[0].hp).toBe(player.party[0].maxHp);
    expect(log.map((e) => e.text)).toContain('Keeper Test sends out Pipwing!');
    expect(log.at(-1)).toMatchObject({ foeHp: battle.foe.hp, foeSpecies: 'pipwing' });
    expect(player.seen).toContain('pipwing');
  });

  it('pays the prize and records the win only after the last creature', () => {
    const { player, battle } = start('gale');
    battle.foe.hp = 1;
    takeTurn(battle, { kind: 'move', move: 'sprayJab' }, high);
    expect(player).toMatchObject({ money: 0, beaten: [], badges: [] });
    battle.foe.hp = 1;
    const log = takeTurn(battle, { kind: 'move', move: 'sprayJab' }, high);
    expect(battle.outcome).toBe('won');
    expect(player).toMatchObject({ money: 40, beaten: ['k'], badges: ['gale'] });
    expect(log.at(-1)?.text).toBe('You earned the Gale Badge!');
  });

  it('gives no badge unless the Keeper carries one', () => {
    const { player, battle } = start();
    battle.keeper!.rest.length = 0;
    battle.foe.hp = 1;
    takeTurn(battle, { kind: 'move', move: 'sprayJab' }, high);
    expect(player).toMatchObject({ money: 40, beaten: ['k'], badges: [] });
  });

  it('does not allow running or catching, and costs no turn', () => {
    const { player, battle } = start();
    player.bag.snare = 1;
    takeTurn(battle, { kind: 'run' }, () => 0);
    takeTurn(battle, { kind: 'item', item: 'snare', index: 0 }, () => 0);
    expect(battle.outcome).toBeNull();
    expect(player.bag.snare).toBe(1);
    expect(player.party[0].hp).toBe(player.party[0].maxHp);
  });
});

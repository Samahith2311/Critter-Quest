import { describe, expect, it } from 'vitest';
import { afterBattle, startBattle, takeTurn } from './battle';
import { createCreature, player as shared, resetPlayer, type Player } from './creature';
import { acceptQuest, FLOATS, floatsOnGround, pickFloat, progressText, QUESTS, questTalk, rewardText } from './quests';
import { readSave, saveGame, type SaveStore } from './save';
import { MAPS, type Npc } from './world';

/** A new game, as its own copy, with one creature. */
const newcomer = (): Player => {
  resetPlayer();
  return Object.assign(structuredClone(shared), { party: [createCreature('mossop', 20)] });
};
const giver = (id: string): Npc => MAPS.driftquay.npcs.find((n) => n.quest === id)!;
const greeter = (): Npc => MAPS.town.npcs.find((n) => n.recipient === 'note')!;
const talk = (player: Player, npc: Npc) => questTalk(player, npc)!;
const findAll = (player: Player) => FLOATS.map(({ x, y }) => pickFloat(player, x, y));

describe('the side quests', () => {
  it('are offered by Hollis, Old Pennock and Mab, with the approved rewards', () => {
    expect(['floats', 'ledger', 'note'].map((id) => [QUESTS[id].giver, !!giver(id), rewardText(QUESTS[id].reward)])).toEqual([
      ['Hollis', true, '3 × Braid Snare, 150 coins'],
      ['Old Pennock', true, '2 × Wake Salts, 300 coins'],
      ['Mab', true, '3 × Big Tonic, 200 coins'],
    ]);
  });

  it.each(['floats', 'ledger', 'note'])('%s is asked about first and begins only when accepted', (id) => {
    const player = newcomer();
    expect(talk(player, giver(id))).toEqual({ text: QUESTS[id].ask, offer: id });
    expect(player.quests).toEqual({}); // asking, or saying no, starts nothing
    expect(acceptQuest(player, id)).toBe(QUESTS[id].accepted);
    expect(player.quests).toEqual({ [id]: 'active' });
    expect(talk(player, giver(id))).toEqual({ text: QUESTS[id].waiting });
  });

  it('Hollis: floats lie on Marram Path only while wanted, and three of them finish the job', () => {
    const player = newcomer();
    expect(floatsOnGround(player)).toEqual([]);
    expect(findAll(player)).toEqual([undefined, undefined, undefined]);
    acceptQuest(player, 'floats');
    expect(floatsOnGround(player)).toHaveLength(3);
    const [first, second, third] = FLOATS;
    expect(pickFloat(player, first.x, first.y)).toBe('You found a cork float! (1 of 3)');
    expect(pickFloat(player, first.x, first.y), 'only once').toBeUndefined();
    expect(progressText(player, 'floats')).toBe('1 of 3 floats');
    pickFloat(player, second.x, second.y);
    expect(talk(player, giver('floats')).text).toBe(QUESTS.floats.waiting);
    expect(pickFloat(player, third.x, third.y)).toBe('You found the last cork float! Take them back to Hollis.');
    expect(talk(player, giver('floats')).text).toBe(`${QUESTS.floats.done} You got 3 × Braid Snare, 150 coins.`);
    expect(player).toMatchObject({ money: 250, bag: { braidSnare: 3 }, quests: { floats: 'done' } });
    expect(talk(player, giver('floats'))).toEqual({ text: QUESTS.floats.thanks });
    expect(player.money, 'paid once').toBe(250);
  });

  it('Old Pennock: kinds caught before accepting count, and it takes three different ones from Marram Path', () => {
    const player = newcomer();
    player.caught = ['mossop', 'pipwing', 'tidecap', 'sedgit'];
    acceptQuest(player, 'ledger');
    expect(progressText(player, 'ledger')).toBe('2 of 3 kinds');
    expect(talk(player, giver('ledger')).text).toBe(QUESTS.ledger.waiting);
    player.caught.push('glimbuoy');
    expect(talk(player, giver('ledger')).text).toContain(QUESTS.ledger.done);
    expect(player).toMatchObject({ money: 400, bag: { wakeSalts: 2 }, quests: { ledger: 'done' } });
  });

  it('Mab: the Mosswick greeter takes the note, once, and only a note that was accepted', () => {
    const player = newcomer();
    expect(questTalk(player, greeter())).toBeUndefined(); // they just greet
    acceptQuest(player, 'note');
    expect(progressText(player, 'note')).toBe('Note not delivered');
    expect(talk(player, greeter()).text).toContain(QUESTS.note.done);
    expect(player).toMatchObject({ money: 300, bag: { bigTonic: 4 }, quests: { note: 'done' } });
    expect(questTalk(player, greeter())).toBeUndefined();
    expect(talk(player, giver('note'))).toEqual({ text: QUESTS.note.thanks });
  });

  it('stops an item at 99, says what stayed behind, and keeps coins within what a save can hold', () => {
    const player = Object.assign(newcomer(), { money: 999_900, quests: { floats: 'active' }, floats: FLOATS.map((f) => f.id) });
    player.bag.braidSnare = 98;
    const { text } = talk(player, giver('floats'));
    expect(player.bag.braidSnare).toBe(99);
    expect(player.money).toBe(999_999);
    expect(text).toContain('Your bag holds 99 of each at most, so some Braid Snare stayed behind.');
  });

  it('keeps a half-done quest through a lost battle and a reload', () => {
    const player = newcomer();
    acceptQuest(player, 'floats');
    acceptQuest(player, 'note');
    pickFloat(player, FLOATS[0].x, FLOATS[0].y);

    const battle = startBattle(player, createCreature('bulwhelk', 60));
    player.party[0].hp = 1;
    takeTurn(battle, { kind: 'move', move: player.party[0].moves[0] }, () => 0.99);
    expect(battle.outcome).toBe('lost');
    afterBattle(battle, { map: 'marram', x: 7, y: 11, facing: 'up' });

    const data: Record<string, string> = {};
    const store: SaveStore = { getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
    saveGame(store, player, { map: 'rest', x: 4, y: 3, facing: 'up' });
    const loaded = readSave(store)!.player;
    expect(loaded.quests).toEqual({ floats: 'active', note: 'active' });
    expect(loaded.floats).toEqual([FLOATS[0].id]);
    expect(floatsOnGround(loaded).map((f) => f.id)).toEqual([FLOATS[1].id, FLOATS[2].id]);
  });
});

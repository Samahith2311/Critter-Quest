import { describe, expect, it } from 'vitest';
import { afterBattle, startBattle, takeTurn } from './battle';
import { createCreature, ITEMS, player as shared, resetPlayer, type Player } from './creature';
import { acceptQuest, FLOATS, floatsOnGround, nextStep, pickFloat, progressText, QUESTS, questTalk, rewardText } from './quests';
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

describe('the side quests from Kilnscar', () => {
  const NEW = ['bells', 'pages', 'hook'];
  const from = (id: string): Npc => MAPS.kilnscar.npcs.find((n) => n.quest === id)!;
  const hollis = (): Npc => MAPS.driftquay.npcs.find((n) => n.recipient === 'hook')!;
  const bells = () => MAPS.climb.floats!;
  const pick = (player: Player, i: number) => pickFloat(player, bells()[i].x, bells()[i].y, 'climb');

  it('are offered by Senara, Old Marl and Tibb, with the rewards proposed', () => {
    expect(NEW.map((id) => [QUESTS[id].title, QUESTS[id].giver, !!from(id), rewardText(QUESTS[id].reward)])).toEqual([
      ['The Strayed Bells', 'Senara', true, '3 × Riveted Snare, 250 coins'],
      ['The Upland Pages', 'Old Marl', true, '2 × Kettle Tonic, 400 coins'],
      ['A Hook for Hollis', 'Tibb', true, '2 × Wake Salts, 350 coins'],
    ]);
  });

  it.each(NEW)('%s is asked about first and begins only when accepted', (id) => {
    const player = newcomer();
    expect(talk(player, from(id))).toEqual({ text: QUESTS[id].ask, offer: id });
    expect(player.quests).toEqual({});
    expect(acceptQuest(player, id)).toBe(QUESTS[id].accepted);
    expect(player.quests).toEqual({ [id]: 'active' });
    expect(talk(player, from(id))).toEqual({ text: QUESTS[id].waiting });
  });

  it('Senara: bells lie on Heather Climb only while wanted, and three of them finish the job', () => {
    const player = newcomer();
    expect(floatsOnGround(player, 'climb')).toEqual([]);
    expect(pick(player, 0)).toBeUndefined();
    acceptQuest(player, 'bells');
    expect(floatsOnGround(player, 'climb')).toHaveLength(3);
    expect(floatsOnGround(player, 'marram'), 'no floats appear for it').toEqual([]);
    expect(progressText(player, 'bells')).toBe('0 of 3 bells');
    expect(nextStep(player, 'bells')).toBe('Walk over the bells on Heather Climb.');
    expect(pick(player, 0)).toBe('You found a flock bell! (1 of 3)');
    expect(pick(player, 0), 'only once').toBeUndefined();
    expect(pick(player, 1)).toBe('You found a flock bell! (2 of 3)');
    expect(talk(player, from('bells')).text).toBe(QUESTS.bells.waiting);
    expect(pick(player, 2)).toBe('You found the last flock bell! Take them back to Senara.');
    expect(nextStep(player, 'bells')).toBe('Go back to Senara in Kilnscar.');
    expect(talk(player, from('bells')).text).toBe(`${QUESTS.bells.done} You got 3 × Riveted Snare, 250 coins.`);
    expect(player).toMatchObject({ money: 350, bag: { rivetedSnare: 3 }, quests: { bells: 'done' } });
    expect(talk(player, from('bells'))).toEqual({ text: QUESTS.bells.thanks });
    expect(player.money, 'paid once').toBe(350);
    expect(nextStep(player, 'bells')).toBe('Done');
  });

  it('Old Marl: kinds caught before accepting count, but only the kinds of Heather Climb', () => {
    const player = newcomer();
    player.caught = ['tidecap', 'sedgit', 'whiffet', 'beckling', 'crooklume'];
    acceptQuest(player, 'pages');
    expect(progressText(player, 'pages')).toBe('2 of 3 kinds');
    expect(nextStep(player, 'pages')).toBe('Catch different kinds on Heather Climb.');
    expect(talk(player, from('pages')).text).toBe(QUESTS.pages.waiting);
    player.caught.push('swivane', 'huffkin');
    expect(progressText(player, 'pages'), 'never more than it takes').toBe('3 of 3 kinds');
    expect(nextStep(player, 'pages')).toBe('Go back to Old Marl in Kilnscar.');
    expect(talk(player, from('pages')).text).toBe(`${QUESTS.pages.done} You got 2 × Kettle Tonic, 400 coins.`);
    expect(player).toMatchObject({ money: 500, bag: { kettleTonic: 2 }, quests: { pages: 'done' } });
  });

  it('Tibb: Hollis takes the hook, once, and only a hook that was accepted', () => {
    const player = newcomer();
    expect(talk(player, hollis()), 'the floats, as before').toEqual({ text: QUESTS.floats.ask, offer: 'floats' });
    acceptQuest(player, 'hook');
    expect(progressText(player, 'hook')).toBe('Hook not delivered');
    expect(nextStep(player, 'hook')).toBe('Give the hook to Hollis in Driftquay.');
    expect(talk(player, hollis())).toEqual({ text: `${QUESTS.hook.done} You got 2 × Wake Salts, 350 coins.` });
    expect(progressText(player, 'hook')).toBe('Hook delivered');
    expect(player).toMatchObject({ money: 450, bag: { wakeSalts: 2 }, quests: { hook: 'done' } });
    expect(talk(player, hollis()), 'then the floats again').toEqual({ text: QUESTS.floats.ask, offer: 'floats' });
    expect(talk(player, from('hook'))).toEqual({ text: QUESTS.hook.thanks });
    expect(player.money, 'paid once').toBe(450);
  });

  it.each([
    ['not begun', undefined, 0, () => QUESTS.floats.ask],
    ['one float short', 'active', 2, () => QUESTS.floats.waiting],
    ['all floats in hand', 'active', 3, () => QUESTS.floats.done],
    ['finished', 'done', 3, () => QUESTS.floats.thanks],
  ] as const)('Hollis takes the hook first with the floats %s, and then goes on about the floats', (_, state, found, next) => {
    const player = newcomer();
    if (state) player.quests.floats = state;
    player.floats = FLOATS.slice(0, found).map((f) => f.id);
    acceptQuest(player, 'hook');
    expect(talk(player, hollis()).text).toContain(QUESTS.hook.done);
    expect(player.quests.floats, 'untouched by the hook').toBe(state);
    expect(talk(player, hollis()).text).toContain(next());
  });

  it('can all run at once with the first three, each counting only its own', () => {
    const player = newcomer();
    const all = Object.keys(QUESTS);
    expect(all).toEqual(['floats', 'ledger', 'note', ...NEW]);
    for (const id of all) acceptQuest(player, id);
    const bag = structuredClone(player.bag);
    pickFloat(player, FLOATS[0].x, FLOATS[0].y);
    pick(player, 0);
    pick(player, 1);
    player.caught = ['tidecap', 'beckling'];
    expect(all.map((id) => progressText(player, id))).toEqual([
      '1 of 3 floats', '1 of 3 kinds', 'Note not delivered', '2 of 3 bells', '1 of 3 kinds', 'Hook not delivered',
    ]);
    expect(player.bag, 'nothing carried for a quest is in the bag').toEqual(bag);
  });

  it.each(NEW)('%s stops its item at 99 and says what stayed behind', (id) => {
    const player = newcomer();
    const [[item]] = Object.entries(QUESTS[id].reward.items);
    player.bag[item] = 98;
    player.floats = bells().map((b) => b.id);
    player.caught = MAPS.climb.wild!.map((w) => w.species);
    acceptQuest(player, id);
    const { text } = talk(player, id === 'hook' ? hollis() : from(id));
    expect(player.bag[item]).toBe(99);
    expect(text).toContain(`Your bag holds 99 of each at most, so some ${ITEMS[item].name} stayed behind.`);
  });

  it('keep their progress through a lost battle and a reload', () => {
    const player = newcomer();
    for (const id of NEW) acceptQuest(player, id);
    pick(player, 1);
    player.caught = ['mossop', 'cairnip'];

    const battle = startBattle(player, createCreature('bulwhelk', 60));
    player.party[0].hp = 1;
    takeTurn(battle, { kind: 'move', move: player.party[0].moves[0] }, () => 0.99);
    expect(battle.outcome).toBe('lost');
    afterBattle(battle, { map: 'climb', x: 7, y: 11, facing: 'up' });

    const data: Record<string, string> = {};
    const store: SaveStore = { getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
    saveGame(store, player, { map: 'rest', x: 4, y: 3, facing: 'up' });
    const loaded = readSave(store)!.player;
    expect(loaded.quests).toEqual({ bells: 'active', pages: 'active', hook: 'active' });
    expect(NEW.map((id) => progressText(loaded, id))).toEqual(['1 of 3 bells', '1 of 3 kinds', 'Hook not delivered']);
    expect(floatsOnGround(loaded, 'climb').map((b) => b.id)).toEqual([bells()[0].id, bells()[2].id]);
  });
});

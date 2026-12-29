// @vitest-environment happy-dom
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCreature, MOVES, player, resetPlayer } from '../logic/creature';
import { buildArena } from './arena';
import { Battle3D } from './battle3d';
import type { Gfx } from './gfx';

/** Bare arenas: painting a sky needs a real canvas. */
vi.mock('./arena', async (original) => ({
  ...(await original<typeof import('./arena')>()),
  buildArena: vi.fn(() => ({
    group: new THREE.Group(), background: new THREE.Texture(), fog: new THREE.Fog(0), update: vi.fn(), dispose: vi.fn(),
  })),
}));

const built = () => vi.mocked(buildArena).mock.calls.map(([kind]) => kind);
const arena = (n: number) => vi.mocked(buildArena).mock.results[n].value as { dispose: () => void };

const game = (high = false) => {
  const warm = vi.fn();
  const gfx = { width: 800, height: 600, high,onResize: vi.fn(), render: vi.fn(), glow: vi.fn(), warm };
  return { warm, battle: new Battle3D(gfx as unknown as Gfx, document.body, { finish: vi.fn() }) };
};

beforeEach(() => {
  resetPlayer();
  player.party = [createCreature('mossop', 12)];
  vi.stubGlobal('requestAnimationFrame', () => 0); // no frames: only what is set up matters here
});
afterEach(() => {
  vi.mocked(buildArena).mockClear();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('the move menu', () => {
  it('says what the highlighted move does, under its numbers', () => {
    const { battle } = game();
    player.party[0].moves = ['cairnTopple'];
    player.party[0].uses = { cairnTopple: 2 };
    battle.start({ foe: createCreature('pipwing', 3), from: { map: 'route', x: 7, y: 18, facing: 'up' } });
    battle['showMoves']();
    const lines = [...document.querySelectorAll('.bui-info div')].map((line) => line.textContent);
    expect(lines).toEqual(['Type: moss', 'Power: 120', 'Accuracy: 70%', 'Uses: 2/3', MOVES.cairnTopple.about]);
  });
});

describe('warming up the battle arena', () => {
  it('happens as a map with fights loads, and not again while the same arena will do', () => {
    const { battle, warm } = game();
    battle.prepare('town');
    expect(built(), 'nobody fights in Mosswick').toEqual([]);
    battle.prepare('marram');
    expect(built()).toEqual(['coast']);
    expect(warm).toHaveBeenCalledTimes(1);
    for (const map of ['driftquay', 'driftquayRest', 'marram']) battle.prepare(map);
    expect(built()).toEqual(['coast']);
    expect(warm).toHaveBeenCalledTimes(1);
  });

  it('frees the old arena when the next map needs another', () => {
    const { battle, warm } = game();
    battle.prepare('route');
    battle.prepare('hall');
    expect(built()).toEqual(['meadow', 'hall']);
    expect(arena(0).dispose).toHaveBeenCalledTimes(1);
    expect(arena(1).dispose).not.toHaveBeenCalled();
    expect(warm).toHaveBeenCalledTimes(2);
  });

  it('gets the moor ready on Heather Climb, keeps it through Kilnscar, and gets the foundry ready in its hall', () => {
    const { battle, warm } = game();
    for (const map of ['climb', 'kilnscar', 'kilnscarRest', 'kilnscarShop', 'climb']) battle.prepare(map);
    expect(built()).toEqual(['moor']);
    expect(warm).toHaveBeenCalledTimes(1);
    battle.prepare('kilnscarHall');
    expect(built()).toEqual(['moor', 'foundry']);
    expect(warm).toHaveBeenCalledTimes(2);
    expect(arena(0).dispose).toHaveBeenCalledTimes(1);
  });

  it('stages the fight in the arena that is ready, and builds one only when none is', () => {
    const { battle } = game();
    battle.prepare('marram');
    battle.start({ foe: createCreature('sedgit', 12), from: { map: 'marram', x: 7, y: 20, facing: 'up' } });
    expect(built()).toEqual(['coast']);

    game().battle.start({ foe: createCreature('pipwing', 3), from: { map: 'route', x: 7, y: 18, facing: 'up' } });
    expect(built()).toEqual(['coast', 'meadow']);
  });

  it('paints the panels once ahead of time, where they cannot take a tap', () => {
    const { battle } = game();
    battle.prepare('marram');
    battle.prepare('hall');
    const panels = document.querySelectorAll('.bui');
    expect(panels).toHaveLength(1);
    expect(panels[0].hasAttribute('inert')).toBe(true);
  });

  it.each([true, false])('lights the scene as the fight will, or the wrong shaders are compiled (high quality: %s)', (high) => {
    const { battle, warm } = game(high);
    battle.prepare('marram');
    const scene = warm.mock.calls[0][0] as THREE.Scene;
    const sun = scene.children.find((o) => o instanceof THREE.DirectionalLight)!;
    expect(sun.castShadow).toBe(high);
  });

  it('happens again when the graphics quality changes, which can mean a new renderer', () => {
    const { battle, warm } = game();
    window.dispatchEvent(new Event('quality'));
    expect(warm, 'no arena yet').not.toHaveBeenCalled();
    battle.prepare('marram');
    window.dispatchEvent(new Event('quality'));
    expect(warm).toHaveBeenCalledTimes(2);
  });
});

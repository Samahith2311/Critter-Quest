// @vitest-environment happy-dom
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Gfx } from './gfx';
import { setQuality } from './quality';

/** There is no WebGL here, so the renderer alone is a stand-in. Like the real one, it can drop its own context. */
vi.mock('three', async (original) => {
  class Renderer {
    domElement = document.createElement('canvas');
    shadowMap = { type: 0, enabled: false };
    toneMapping = 0;
    constructor(private readonly options: { antialias: boolean }) {}
    getContext() {
      return { getContextAttributes: () => ({ antialias: this.options.antialias }) };
    }
    setPixelRatio() {}
    setSize() {}
    dispose() {}
    compileAsync = vi.fn(async () => undefined);
    render = vi.fn();
    forceContextLoss() {
      this.domElement.dispatchEvent(new Event('webglcontextlost'));
    }
  }
  return { ...(await original<typeof import('three')>()), WebGLRenderer: Renderer };
});

const noticeShown = () => document.querySelector<HTMLElement>('.gfx-notice')?.hidden === false;

const game = () => {
  const box = document.createElement('div');
  document.body.append(box);
  new Gfx(box);
  return () => box.querySelector('canvas')!; // the canvas on screen now
};

afterEach(() => {
  setQuality('high');
  document.body.innerHTML = '';
});

describe('warming up a scene', () => {
  const setUp = () => {
    const gfx = new Gfx(document.body.appendChild(document.createElement('div')));
    const camera = new THREE.Camera();
    const [world, battle] = [new THREE.Scene(), new THREE.Scene()];
    const drawn = () => vi.mocked(gfx.renderer.render).mock.calls.map(([scene]) => (scene === battle ? 'battle' : 'world'));
    return { gfx, camera, world, battle, drawn };
  };

  it('draws it once, underneath the next picture, after its shaders are compiled', async () => {
    const { gfx, camera, world, battle, drawn } = setUp();
    const warm = gfx.warm(battle, camera);
    gfx.render(world, camera);
    expect(drawn(), 'still compiling').toEqual(['world']);
    await warm;
    gfx.render(world, camera);
    gfx.render(world, camera);
    expect(drawn()).toEqual(['world', 'battle', 'world', 'world']);
  });

  it('is dropped if the renderer was replaced while the shaders compiled', async () => {
    const { gfx, camera, world, battle, drawn } = setUp();
    const warm = gfx.warm(battle, camera);
    setQuality('low');
    await warm;
    gfx.render(world, camera);
    expect(drawn()).toEqual(['world']);
  });
});

describe('the lost-graphics note', () => {
  it('stays away when changing quality swaps the renderer', () => {
    const canvas = game();
    const first = canvas();
    setQuality('low');
    expect(canvas(), 'a new canvas took its place').not.toBe(first);
    expect(noticeShown()).toBe(false);
  });

  it('shows while the canvas on screen has lost its graphics, and goes when they come back', () => {
    const canvas = game();
    setQuality('low');
    canvas().dispatchEvent(new Event('webglcontextlost'));
    expect(noticeShown()).toBe(true);
    canvas().dispatchEvent(new Event('webglcontextrestored'));
    expect(noticeShown()).toBe(false);
  });
});

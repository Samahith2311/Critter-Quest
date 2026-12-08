// @vitest-environment happy-dom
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

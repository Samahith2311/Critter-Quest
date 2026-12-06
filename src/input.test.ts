import { describe, expect, it } from 'vitest';
import { InputState, KEY_MAP, padDirection } from './input';

describe('InputState', () => {
  it('maps the required keys', () => {
    expect(['ArrowUp', 'KeyW', 'KeyZ', 'Enter', 'KeyX', 'Escape'].map((k) => KEY_MAP[k])).toEqual([
      'up', 'up', 'confirm', 'confirm', 'cancel', 'cancel',
    ]);
  });

  it('reports a press once', () => {
    const input = new InputState();
    input.press('KeyZ', 'confirm');
    expect(input.takePressed('confirm')).toBe(true);
    expect(input.takePressed('confirm')).toBe(false);
    expect(input.isDown('confirm')).toBe(true);
  });

  it('stays down until every source lets go', () => {
    const input = new InputState();
    input.press('KeyZ', 'confirm');
    input.press('Enter', 'confirm');
    input.release('KeyZ');
    expect(input.isDown('confirm')).toBe(true);
    input.release('Enter');
    expect(input.isDown('confirm')).toBe(false);
  });

  it('drops unread presses at the end of a frame', () => {
    const input = new InputState();
    input.press('KeyX', 'cancel');
    input.endFrame();
    expect(input.takePressed('cancel')).toBe(false);
  });

  it('hands out presses from one frame over the next frames, in order', () => {
    const input = new InputState();
    for (const button of ['down', 'down', 'confirm'] as const) {
      input.press('k', button);
      input.release('k');
    }
    const frames: string[] = [];
    for (let i = 0; i < 4; i++) {
      frames.push(['confirm', 'cancel', 'down'].find((b) => input.takePressed(b as 'down')) ?? '-');
      input.endFrame();
    }
    expect(frames).toEqual(['down', 'down', 'confirm', '-']);
  });

  it('drops a press nobody wants, so it cannot block the next one', () => {
    const input = new InputState();
    input.press('a', 'left');
    input.press('b', 'confirm');
    expect(input.takePressed('confirm')).toBe(false); // the left comes first
    input.endFrame(); // nobody took the left
    expect(input.takePressed('confirm')).toBe(true);
  });

  it('clear forgets waiting presses', () => {
    const input = new InputState();
    input.press('a', 'confirm');
    input.clear();
    expect(input.takePressed('confirm')).toBe(false);
  });

  it('releaseAll clears held buttons', () => {
    const input = new InputState();
    input.press('ArrowUp', 'up');
    input.releaseAll();
    expect(input.isDown('up')).toBe(false);
  });

  it('changes direction when one source moves to another button', () => {
    const input = new InputState();
    input.press('pad', 'left');
    input.press('pad', 'up');
    expect(input.isDown('left')).toBe(false);
    expect(input.heldDirection()).toBe('up');
  });

  it('prefers the most recently pressed direction', () => {
    const input = new InputState();
    input.press('ArrowRight', 'right');
    input.press('ArrowUp', 'up');
    input.press('KeyZ', 'confirm');
    expect(input.heldDirection()).toBe('up');
    input.release('ArrowUp');
    expect(input.heldDirection()).toBe('right');
    input.release('ArrowRight');
    expect(input.heldDirection()).toBeNull();
  });
});

describe('padDirection', () => {
  it('picks the dominant axis from the pad centre', () => {
    expect(padDirection(-40, 10)).toBe('left');
    expect(padDirection(40, -10)).toBe('right');
    expect(padDirection(10, -40)).toBe('up');
    expect(padDirection(-10, 40)).toBe('down');
  });

  it('is neutral in the middle', () => {
    expect(padDirection(5, -5)).toBeNull();
  });
});

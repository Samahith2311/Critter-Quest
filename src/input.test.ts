import { describe, expect, it } from 'vitest';
import { InputState, KEY_MAP } from './input';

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

  it('releaseAll clears held buttons', () => {
    const input = new InputState();
    input.press('ArrowUp', 'up');
    input.releaseAll();
    expect(input.isDown('up')).toBe(false);
  });
});

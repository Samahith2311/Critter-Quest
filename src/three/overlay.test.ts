// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Overlay } from './overlay';

beforeEach(() => {
  document.body.innerHTML = '<div id="dialog" hidden><p></p><i></i></div><div id="toast" hidden></div><div id="fade"></div>';
});

const box = () => document.getElementById('dialog')!;
const choice = () => box().querySelector<HTMLElement>('.choice')!;
const yes = () => choice().querySelectorAll('button')[0];
const no = () => choice().querySelectorAll('button')[1];
const selected = () => choice().querySelector('.sel')?.textContent;
const pointer = (target: Element, pointerType: string) =>
  target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType }));

/** A question, already typed out. */
const asked = () => {
  document.querySelector('.choice')?.remove(); // an earlier overlay in the same test left its buttons behind
  const overlay = new Overlay();
  const answer = vi.fn();
  overlay.onTap = vi.fn();
  overlay.ask('REMATCH?', answer);
  overlay.update(5);
  return { overlay, answer };
};

describe('a Yes or No question', () => {
  it('offers its answers only once the words are all there', () => {
    const overlay = new Overlay();
    overlay.ask('WILL YOU HELP ME FETCH THEM?', vi.fn());
    expect(choice().hidden).toBe(true);
    expect(overlay.press(), 'the first press only finishes the words').toBe(false);
    expect(choice().hidden).toBe(false);
    expect([yes().textContent, no().textContent, selected()]).toEqual(['Yes', 'No', 'Yes']);
  });

  it('is answered with the keys: confirm takes the chosen one, arrows choose, cancel says no', () => {
    let { overlay, answer } = asked();
    expect(overlay.press()).toBe(false);
    expect(answer).toHaveBeenCalledWith(true);
    expect(box().hidden).toBe(true);

    for (const arrow of ['right', 'down'] as const) {
      ({ overlay, answer } = asked());
      overlay.move(arrow);
      expect(selected()).toBe('No');
      overlay.press();
      expect(answer).toHaveBeenCalledWith(false);
    }

    ({ overlay, answer } = asked());
    overlay.move('right');
    overlay.move('left');
    expect(selected()).toBe('Yes');
    overlay.cancel();
    expect(answer).toHaveBeenCalledWith(false);
    expect(overlay.asking).toBe(false);
  });

  it.each(['mouse', 'touch'])('is answered by %s on either button', (kind) => {
    for (const [button, expected] of [[yes, true], [no, false]] as const) {
      const { overlay, answer } = asked();
      pointer(button(), kind);
      expect(answer).toHaveBeenCalledExactlyOnceWith(expected);
      expect(overlay.onTap, 'the press does not also reach the box').not.toHaveBeenCalled();
      expect(overlay.open).toBe(false);
    }
  });

  it('is not answered by a tap on the words', () => {
    const { overlay, answer } = asked();
    pointer(box().querySelector('p')!, 'touch');
    expect(answer).not.toHaveBeenCalled();
    expect(overlay.asking).toBe(true);
  });

  it('can be followed by more talk, which reads as usual', () => {
    const overlay = new Overlay();
    overlay.ask('REMATCH?', () => overlay.say('ANOTHER TIME, THEN.'));
    overlay.update(5);
    overlay.press();
    expect(overlay.open).toBe(true);
    expect(overlay.asking).toBe(false);
    expect(choice().hidden).toBe(true);
    overlay.update(5);
    expect(overlay.press()).toBe(true);
  });

  it('is dropped when the box is hidden', () => {
    const { overlay } = asked();
    overlay.hide();
    expect(overlay.asking).toBe(false);
    overlay.say('HELLO');
    expect(choice().hidden).toBe(true);
  });
});

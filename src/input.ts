export type Button = 'up' | 'down' | 'left' | 'right' | 'confirm' | 'cancel';

export const KEY_MAP: Record<string, Button> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
  KeyZ: 'confirm',
  Enter: 'confirm',
  NumpadEnter: 'confirm',
  KeyX: 'cancel',
  Escape: 'cancel',
};

export class InputState {
  private held = new Map<string, Button>(); // source (key code or touch button) -> button
  private fresh = new Set<Button>();

  press(source: string, button: Button): void {
    if (!this.isDown(button)) this.fresh.add(button);
    this.held.set(source, button);
  }

  release(source: string): void {
    this.held.delete(source);
  }

  releaseAll(): void {
    this.held.clear();
    this.fresh.clear();
  }

  isDown(button: Button): boolean {
    return [...this.held.values()].includes(button);
  }

  /** True once per press. */
  takePressed(button: Button): boolean {
    return this.fresh.delete(button);
  }

  endFrame(): void {
    this.fresh.clear();
  }
}

export const input = new InputState();

/** Feeds keyboard events and on-screen `[data-button]` elements into `input`. */
export function bindInput(): void {
  window.addEventListener('keydown', (e) => {
    const button = KEY_MAP[e.code];
    if (!button || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (!e.repeat) input.press(e.code, button);
  });
  window.addEventListener('keyup', (e) => input.release(e.code));
  window.addEventListener('blur', () => input.releaseAll());

  // shortcut: sliding a thumb across the d-pad does not change direction; track pointer position if play-testing needs it.
  for (const el of document.querySelectorAll<HTMLElement>('[data-button]')) {
    const button = el.dataset.button as Button;
    const source = `touch:${button}`;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      input.press(source, button);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      el.addEventListener(type, () => input.release(source));
    }
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
}

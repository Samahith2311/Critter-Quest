export type Direction = 'up' | 'down' | 'left' | 'right';
export type Button = Direction | 'confirm' | 'cancel';

const PAD_DEAD_ZONE = 12; // CSS pixels from the d-pad centre

/** Direction for a thumb at (dx, dy) from the d-pad centre. */
export function padDirection(dx: number, dy: number): Direction | null {
  if (Math.hypot(dx, dy) < PAD_DEAD_ZONE) return null;
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
  return dy < 0 ? 'up' : 'down';
}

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
    this.held.delete(source); // re-insert so the newest press is last
    this.held.set(source, button);
  }

  heldDirection(): Direction | null {
    const directions = [...this.held.values()].filter((b): b is Direction => b !== 'confirm' && b !== 'cancel');
    return directions.at(-1) ?? null;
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

/** The d-pad is one touch surface, so a sliding thumb changes direction. */
function bindPad(): void {
  const pad = document.getElementById('pad')!;
  let pointer: number | undefined;

  const show = (direction: Direction | null) => {
    for (const el of pad.querySelectorAll<HTMLElement>('[data-button]')) {
      el.classList.toggle('held', el.dataset.button === direction);
    }
  };
  const steer = (e: PointerEvent) => {
    const box = pad.getBoundingClientRect();
    const direction = padDirection(e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height / 2);
    if (direction) input.press('pad', direction);
    else input.release('pad');
    show(direction);
  };
  const lift = (e: PointerEvent) => {
    if (e.pointerId !== pointer) return;
    pointer = undefined;
    input.release('pad');
    show(null);
  };

  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    pointer = e.pointerId;
    pad.setPointerCapture(pointer); // keep getting moves when the thumb leaves the pad
    steer(e);
  });
  pad.addEventListener('pointermove', (e) => {
    if (e.pointerId === pointer) steer(e);
  });
  pad.addEventListener('pointerup', lift);
  pad.addEventListener('pointercancel', lift);
  pad.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('blur', () => show(null));
}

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

  bindPad();
  for (const el of document.querySelectorAll<HTMLElement>('#actions [data-button]')) {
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

export type Speed = 'normal' | 'fast';
const KEY = 'samahith-speed';
let cached: Speed | undefined;

export function getSpeed(): Speed {
  if (cached) return cached;
  try {
    cached = localStorage.getItem(KEY) === 'fast' ? 'fast' : 'normal';
  } catch {
    cached = 'normal';
  }
  return cached;
}

/** Saves the choice in this browser. Fast plays battle and evolution animations at double speed. */
export function setSpeed(speed: Speed): void {
  cached = speed;
  try {
    localStorage.setItem(KEY, speed);
  } catch {
    /* storage blocked: the choice lasts until the page closes */
  }
  window.dispatchEvent(new CustomEvent('speed', { detail: speed }));
}

/** Seconds of animation per real second. Read every frame, so getSpeed caches. */
export const animScale = (): number => (getSpeed() === 'fast' ? 2 : 1);

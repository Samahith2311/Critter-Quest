export type Quality = 'high' | 'low';
const KEY = 'samahith-quality';

export function getQuality(): Quality {
  try {
    return localStorage.getItem(KEY) === 'low' ? 'low' : 'high';
  } catch {
    return 'high';
  }
}

/** Saves the choice and tells the renderer. Low turns off shadows and antialiasing for slower graphics cards. */
export function setQuality(quality: Quality): void {
  try {
    localStorage.setItem(KEY, quality);
  } catch {
    /* storage blocked: the choice lasts until the page closes */
  }
  window.dispatchEvent(new CustomEvent('quality', { detail: quality }));
}

/** The browser's pixel ratio, never above 2: a sharper picture past that costs a lot and shows little. */
export const pixelRatio = (): number => Math.min(window.devicePixelRatio || 1, 2);

/**
 * Counts frames and says when the rate has stayed under `minFps` for `seconds` in a row. Gaps of over 1.5 s (a hidden
 * tab, a stall while a map loads) start the count again instead of counting as slow.
 */
export class SlowFrames {
  private windowStart = -1;
  private last = -1;
  private frames = 0;
  private slowFor = 0;

  constructor(private readonly minFps = 30, private readonly seconds = 5) {}

  reset(): void {
    this.windowStart = this.last = -1;
    this.frames = this.slowFor = 0;
  }

  /** Feed each frame's time in ms. True when the frame rate has been too low for long enough. */
  frame(now: number): boolean {
    if (this.last < 0 || now - this.last > 1500) {
      this.windowStart = now;
      this.frames = 0;
      if (this.last >= 0) this.slowFor = 0;
    }
    this.last = now;
    this.frames++;
    const span = now - this.windowStart;
    if (span < 1000) return false;
    const fps = ((this.frames - 1) * 1000) / span;
    this.slowFor = fps < this.minFps ? this.slowFor + span : 0;
    this.windowStart = now;
    this.frames = 1;
    return this.slowFor >= this.seconds * 1000;
  }
}

/** If the game runs under 30 fps for 5 seconds in high quality, switches to low once and calls `told`. */
export function autoQuality(told: () => void): void {
  const watch = new SlowFrames();
  window.addEventListener('quality', () => watch.reset());
  const tick = (now: number) => {
    if (getQuality() === 'high' && watch.frame(now)) {
      setQuality('low');
      told();
      return; // once: a player who turns high back on keeps it
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

import { describe, expect, it } from 'vitest';
import { SlowFrames } from './quality';

/** Feeds frames at `fps` for `seconds`, starting at `from` ms; returns the first time it said "slow", or -1. */
function run(watch: SlowFrames, fps: number, seconds: number, from = 0): number {
  for (let t = from; t <= from + seconds * 1000; t += 1000 / fps) if (watch.frame(t)) return t;
  return -1;
}

describe('SlowFrames', () => {
  it('stays quiet at 60 fps', () => {
    expect(run(new SlowFrames(), 60, 20)).toBe(-1);
  });

  it('fires after about 5 seconds under 30 fps', () => {
    const at = run(new SlowFrames(), 20, 20);
    expect(at).toBeGreaterThanOrEqual(5000);
    expect(at).toBeLessThan(6100);
  });

  it('starts again when the rate recovers', () => {
    const watch = new SlowFrames();
    expect(run(watch, 20, 4)).toBe(-1);
    expect(run(watch, 60, 2, 4050)).toBe(-1);
    expect(run(watch, 20, 4, 6100)).toBe(-1);
  });

  it('does not count a long gap (hidden tab) as slow', () => {
    const watch = new SlowFrames();
    expect(run(watch, 20, 3)).toBe(-1);
    expect(run(watch, 60, 1, 3000 + 60_000)).toBe(-1);
    expect(run(watch, 20, 3, 64_100)).toBe(-1);
  });

  it('still fires at 3 fps, the software-rendering case', () => {
    expect(run(new SlowFrames(), 3, 10)).toBeGreaterThan(0);
  });
});

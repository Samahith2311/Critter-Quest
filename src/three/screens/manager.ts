import { input } from '../../input';
import './screens.css';
import type { Location } from '../../logic/world';
import type { Gfx } from '../gfx';
import { Showcase, type ShowOptions } from '../showcase';
import type { World3D } from '../world3d';
import type { Screen } from './ui';

/** What the screens ask of the rest of the game. */
export interface Host {
  screens: Screens;
  /** Leave the screens and show the 3D world at a place, with an optional message. */
  enterWorld(where: Partial<Location> & { message?: string }): void;
  /** Leave the screens and carry on in the 3D world where it stopped. */
  resumeWorld(): void;
}

/**
 * Shows one HTML screen at a time over the 3D canvas and runs its keyboard polling.
 * Behind it is either the frozen 3D world (`world()`) or a `Showcase` stage (`stage()`).
 */
export class Screens {
  readonly showcase: Showcase;
  private readonly layer = document.getElementById('screens')!;
  private current?: Screen;
  private running = false;
  private raf = 0;
  private last = 0;

  constructor(gfx: Gfx, private readonly world: World3D) {
    this.showcase = new Showcase(gfx);
  }

  get open(): boolean {
    return this.current !== undefined;
  }

  /** Swaps in a new screen. The old one is destroyed. */
  show(screen: Screen): void {
    this.current?.destroy?.();
    this.current = screen;
    this.layer.replaceChildren(screen.root);
    this.layer.hidden = false;
    if (!this.running) {
      this.running = true;
      this.last = performance.now();
      this.raf = requestAnimationFrame((t) => this.frame(t));
    }
  }

  /** Removes the screen and stops what was behind it. */
  close(): void {
    this.current?.destroy?.();
    this.current = undefined;
    this.layer.replaceChildren();
    this.layer.hidden = true;
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.showcase.stop();
  }

  /** The frozen 3D world behind the screen (the pause menu, the shop). */
  useWorld(): void {
    this.showcase.stop();
    this.world.freeze();
    this.world.start();
  }

  /** A showcase stage behind the screen. */
  stage(options: ShowOptions): void {
    this.world.stop();
    this.showcase.show(options);
    this.showcase.start();
  }

  private frame(now: number): void {
    if (!this.running) return;
    this.raf = requestAnimationFrame((t) => this.frame(t));
    const dt = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    this.current?.update?.(dt);
    input.endFrame();
  }
}

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { getQuality, pixelRatio } from './quality';

/**
 * The one WebGL renderer and canvas, shared by the overworld, the battle and the evolution scene.
 * High quality draws with antialiasing and shadows; low draws without either and at no more than one pixel per CSS
 * pixel. Antialiasing is fixed when a WebGL context is made, so switching it builds a new renderer and canvas.
 * For big moments (a Snare, a catch, a level-up, an evolution) high quality also adds a short glow around bright things.
 */
export class Gfx {
  renderer!: THREE.WebGLRenderer;
  private readonly listeners = new Set<() => void>();
  private bloom?: { composer: EffectComposer; scene: RenderPass; pass: UnrealBloomPass };
  private hidden?: { scene: THREE.Scene; camera: THREE.Camera }; // compiled, and waiting for its one drawing (see warm)
  private glowFrom = 0;
  private glowSeconds = 0;
  private glowPeak = 0;

  constructor(readonly container: HTMLElement) {
    this.build();
    new ResizeObserver(() => this.resize()).observe(container);
    window.addEventListener('quality', () => this.applyQuality());
  }

  get high(): boolean {
    return getQuality() === 'high';
  }

  get width(): number {
    return this.container.clientWidth;
  }

  get height(): number {
    return this.container.clientHeight;
  }

  /** Runs `fn` whenever the window size changes. */
  onResize(fn: () => void): void {
    this.listeners.add(fn);
  }

  /** Glow for `seconds`: it swells quickly, then fades. Things brighter than white (see Effects) glow the most. */
  glow(seconds: number, peak = 1): void {
    this.glowFrom = performance.now();
    this.glowSeconds = seconds;
    this.glowPeak = peak;
  }

  /**
   * Gets a scene ready before it is needed, so its first real frame does not stall. Its shaders compile in the
   * background; then it is drawn once, just before the next picture, which covers it before anyone can see it.
   */
  async warm(scene: THREE.Scene, camera: THREE.Camera): Promise<void> {
    const { renderer } = this;
    await renderer.compileAsync(scene, camera);
    if (renderer === this.renderer) this.hidden = { scene, camera };
  }

  render(scene: THREE.Scene, camera: THREE.Camera): void {
    const { hidden } = this;
    this.hidden = undefined;
    if (hidden && hidden.scene !== scene) this.renderer.render(hidden.scene, hidden.camera);
    const t = (performance.now() - this.glowFrom) / 1000 / this.glowSeconds;
    const level = t >= 0 && t < 1 ? Math.min(1, t * 6) * (1 - t) ** 1.5 : 0;
    if (!this.high || level <= 0) return this.renderer.render(scene, camera);
    this.bloom ??= this.makeBloom();
    this.bloom.scene.scene = scene;
    this.bloom.scene.camera = camera;
    this.bloom.pass.strength = this.glowPeak * level;
    this.bloom.composer.render();
  }

  private makeBloom(): NonNullable<Gfx['bloom']> {
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(this.renderer, target);
    const scene = new RenderPass(new THREE.Scene(), new THREE.Camera());
    const pass = new UnrealBloomPass(new THREE.Vector2(this.width, this.height), 1, 0.55, 0.92);
    composer.addPass(scene);
    composer.addPass(pass);
    composer.addPass(new OutputPass());
    composer.setPixelRatio(this.renderer.getPixelRatio());
    composer.setSize(this.width, this.height);
    return { composer, scene, pass };
  }

  private noticeEl?: HTMLElement;

  /** A small note over the game while the graphics are lost (for example after a graphics driver reset). */
  private notice(on: boolean): void {
    if (!this.noticeEl) {
      this.noticeEl = document.createElement('div');
      this.noticeEl.className = 'gfx-notice';
      this.noticeEl.textContent = 'The graphics were interrupted. Getting them back…';
      (document.getElementById('ui') ?? document.body).append(this.noticeEl);
    }
    this.noticeEl.hidden = !on;
  }

  private dropBloom(): void {
    this.bloom?.composer.dispose();
    this.bloom?.pass.dispose();
    this.bloom = undefined;
  }

  private build(): void {
    const old = this.renderer as THREE.WebGLRenderer | undefined;
    this.dropBloom();
    // Software rendering spends most of its time on antialiasing, so low quality goes without.
    this.renderer = new THREE.WebGLRenderer({ antialias: this.high, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
    // Three.js stops drawing while the context is lost and rebuilds what it needs when the browser gives it back.
    // Only the canvas on screen counts: a replaced one is made to lose its context on purpose, further down.
    const canvas = this.renderer.domElement;
    canvas.addEventListener('webglcontextlost', () => {
      if (canvas === this.renderer.domElement) this.notice(true);
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.dropBloom(); // its render targets belonged to the old context
      this.notice(false);
    });
    if (old) {
      old.domElement.replaceWith(this.renderer.domElement);
      old.dispose();
      old.forceContextLoss();
    } else {
      this.container.append(this.renderer.domElement);
    }
    this.applyQuality();
  }

  private applyQuality(): void {
    if (this.renderer.getContext().getContextAttributes()?.antialias !== this.high) return this.build();
    // Low draws three quarters of the pixels across (about half as many in all); the HTML text stays sharp.
    this.renderer.setPixelRatio(this.high ? pixelRatio() : Math.min(1, pixelRatio()) * 0.75);
    this.renderer.shadowMap.enabled = this.high;
    this.dropBloom(); // made again at the right size the next time it is needed
    this.resize();
  }

  private resize(): void {
    if (!this.width || !this.height) return;
    this.renderer.setSize(this.width, this.height, false);
    this.bloom?.composer.setSize(this.width, this.height);
    this.listeners.forEach((fn) => fn());
  }
}

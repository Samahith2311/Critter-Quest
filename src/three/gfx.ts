import * as THREE from 'three';
import { getQuality, pixelRatio } from './quality';

/**
 * The one WebGL renderer and canvas, shared by the overworld, the battle and the evolution scene.
 * High quality draws with antialiasing and shadows; low draws without either and at no more than one pixel per CSS
 * pixel. Antialiasing is fixed when a WebGL context is made, so switching it builds a new renderer and canvas.
 */
export class Gfx {
  renderer!: THREE.WebGLRenderer;
  private readonly listeners = new Set<() => void>();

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

  render(scene: THREE.Scene, camera: THREE.Camera): void {
    this.renderer.render(scene, camera);
  }

  private build(): void {
    const old = this.renderer as THREE.WebGLRenderer | undefined;
    // Software rendering spends most of its time on antialiasing, so low quality goes without.
    this.renderer = new THREE.WebGLRenderer({ antialias: this.high, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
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
    this.renderer.setPixelRatio(this.high ? pixelRatio() : Math.min(1, pixelRatio()));
    this.renderer.shadowMap.enabled = this.high;
    this.resize();
  }

  private resize(): void {
    if (!this.width || !this.height) return;
    this.renderer.setSize(this.width, this.height, false);
    this.listeners.forEach((fn) => fn());
  }
}

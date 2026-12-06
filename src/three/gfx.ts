import * as THREE from 'three';
import { getQuality, pixelRatio } from './quality';

/** The one WebGL renderer and canvas, shared by the overworld, the battle and the evolution scene. */
export class Gfx {
  readonly renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  private readonly listeners = new Set<() => void>();

  constructor(readonly container: HTMLElement) {
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
    container.append(this.renderer.domElement);
    new ResizeObserver(() => this.resize()).observe(container);
    window.addEventListener('quality', () => this.applyQuality());
    this.applyQuality();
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

  private applyQuality(): void {
    this.renderer.setPixelRatio(pixelRatio());
    this.renderer.shadowMap.enabled = this.high;
    this.resize();
  }

  private resize(): void {
    if (!this.width || !this.height) return;
    this.renderer.setSize(this.width, this.height, false);
    this.listeners.forEach((fn) => fn());
  }
}

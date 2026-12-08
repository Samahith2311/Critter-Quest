import { playBlip } from '../../audio/sound';
import { input, type Direction } from '../../input';
import type { TypeId } from '../../logic/creature';
import { moveCursor } from '../../logic/menu';
import { css, TYPE_COLOR } from '../../palette';

/** One screen: an HTML tree plus the keyboard polling for it. `Screens` (manager.ts) mounts it and runs `update`. */
export interface Screen {
  root: HTMLElement;
  update?(dt: number): void;
  destroy?(): void;
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

/** A button that works with the mouse, a finger and (through `Nav`) the keyboard. */
export function button(label: string, className = 's-btn'): HTMLButtonElement {
  const b = el('button', className, label);
  b.type = 'button';
  return b;
}

/** A screen with a heading panel (`body`) pinned to the right, or a roomier one with `s-roomy`. */
export function panel(title: string, className = 's-right'): { root: HTMLElement; body: HTMLElement } {
  const root = el('div', 's-screen');
  const body = el('div', `s-panel ${className}`);
  body.append(el('h2', 's-heading', title));
  root.append(el('div', 's-scrim'), body);
  return { root, body };
}

/** A small coloured pill with a type's name. */
export function typeChip(type: TypeId): HTMLElement {
  const chip = el('span', 's-chip', type);
  chip.style.background = css(TYPE_COLOR[type].base);
  chip.style.color = type === 'gale' ? '#1f2437' : '#fff';
  return chip;
}

export const hpClass = (ratio: number): 'good' | 'warn' | 'bad' => (ratio > 0.5 ? 'good' : ratio > 0.2 ? 'warn' : 'bad');

/** An HP bar, drawn with the same classes as the battle screen. */
export function hpBar(hp: number, max: number): HTMLElement {
  const bar = el('div', 'bar');
  const ratio = max ? hp / max : 0;
  const fill = el('div', `fill ${hpClass(ratio)}`);
  fill.style.width = `${Math.max(0, Math.min(1, ratio)) * 100}%`;
  bar.append(fill);
  return bar;
}

/** A thin bar for stats and XP. `color` is any CSS background. */
export function meter(ratio: number, color: string): HTMLElement {
  const bar = el('div', 's-meter');
  const fill = el('div', 's-meter-fill');
  fill.style.width = `${Math.max(0, Math.min(1, ratio)) * 100}%`;
  fill.style.background = color;
  bar.append(fill);
  return bar;
}

const DIRECTIONS: Direction[] = ['up', 'down', 'left', 'right'];

export interface NavOptions {
  /** Buttons per row; arrows move by one in a row and by `columns` between rows. */
  columns?: number;
  onPick(index: number): void;
  onBack?(): void;
  onMove?(index: number): void;
  /** Return true to say the arrow was used, so the cursor does not also move (for sliders and side columns). */
  onArrow?(direction: Direction, index: number): boolean;
}

/**
 * A cursor over a set of buttons: arrows/WASD move it, Z/Enter picks, X/Esc goes back. The mouse hovers to move the
 * cursor and clicks to pick, and a finger just taps, so every screen is playable with any of the three.
 */
export class Nav {
  cursor = 0;
  private items: HTMLElement[] = [];

  constructor(private readonly options: NavOptions) {}

  /** Replaces the buttons. The cursor stays where it was when it still points at a button. */
  set(items: HTMLElement[], cursor = this.cursor): void {
    this.items = items;
    items.forEach((item, i) => {
      item.addEventListener('pointerenter', () => this.select(i));
      item.addEventListener('click', () => this.options.onPick(i));
    });
    this.cursor = -1; // so the first select reports a move and the caller's preview is drawn
    this.select(Math.max(0, Math.min(cursor, items.length - 1)), false);
  }

  select(index: number, sound = true): void {
    const changed = index !== this.cursor;
    this.cursor = index;
    this.items.forEach((item, i) => item.classList.toggle('sel', i === index));
    this.items[index]?.scrollIntoView?.({ block: 'nearest' });
    if (changed) {
      if (sound) playBlip();
      this.options.onMove?.(index);
    }
  }

  /** Call once per frame, before `input.endFrame()`. */
  poll(): void {
    if (input.takePressed('cancel')) {
      this.options.onBack?.();
      return;
    }
    if (input.takePressed('confirm')) {
      if (this.items.length) this.options.onPick(this.cursor);
      return;
    }
    const direction = DIRECTIONS.find((d) => input.takePressed(d));
    if (!direction || !this.items.length) return;
    if (this.options.onArrow?.(direction, this.cursor)) return;
    this.select(moveCursor(this.cursor, direction, this.items.length, this.options.columns ?? 1));
  }
}

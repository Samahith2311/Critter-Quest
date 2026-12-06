import * as Phaser from 'phaser';
import { FONT_KEY } from '../art/font';
import { TYPE_COLOR } from '../art/palette';
import { playBlip, playHeal } from '../audio/sound';
import { input } from '../input';
import { SPECIES } from '../logic/creature';
import { critterKey } from './art';
import { colour, drawBox } from './dialog';

export interface EvolveData {
  evolutions: { from: string; into: string }[];
  next: [string, object]; // the scene to start once every evolution has been shown
}

const FLIPS = 22;

/** Shown after a battle in which a creature grew into its next form: it flashes between the two shapes, then bursts into the new one. */
export class EvolveScene extends Phaser.Scene {
  private plan!: EvolveData;
  private index = 0;
  private sprite!: Phaser.GameObjects.Image;
  private waiting = false; // the new form is shown and a button press moves on
  private words!: Phaser.GameObjects.Container; // the message box

  constructor() {
    super('evolve');
  }

  create(data: EvolveData): void {
    this.plan = data;
    this.index = 0;
    this.begin();
  }

  update(): void {
    if (!this.waiting || !(input.takePressed('confirm') || input.takePressed('cancel'))) return;
    playBlip();
    this.waiting = false;
    if (++this.index < this.plan.evolutions.length) this.begin();
    else this.scene.start(...this.plan.next);
  }

  private say(lines: string[]): void {
    this.words.removeAll(true);
    this.words.add(drawBox(this));
    lines.forEach((line, i) => this.words.add(this.add.bitmapText(8, 112 + i * 12, FONT_KEY, line.toUpperCase())));
  }

  private begin(): void {
    this.children.removeAll(true);
    const { from, into } = this.plan.evolutions[this.index];
    const fromName = SPECIES[from].name;
    const accent = TYPE_COLOR[SPECIES[into].type];

    // Dark backdrop with slow rays in the new form's type colour.
    const backdrop = this.add.graphics();
    backdrop.fillStyle(colour(0)).fillRect(0, 0, 160, 144);
    backdrop.fillStyle(accent.dark, 0.35).fillCircle(80, 56, 64);
    const rays = this.add.graphics({ x: 80, y: 56 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      rays.fillStyle(accent.base, 0.18).fillTriangle(0, 0, Math.cos(a) * 110, Math.sin(a) * 110, Math.cos(a + 0.18) * 110, Math.sin(a + 0.18) * 110);
    }
    this.tweens.add({ targets: rays, angle: 360, duration: 9000, repeat: -1 });

    this.sprite = this.add.image(80, 58, critterKey(from)).setDisplaySize(96, 96);
    this.words = this.add.container(0, 0).setDepth(10);
    this.say([`What? ${fromName}`, 'is evolving!']);

    let delay = 300;
    let count = 0;
    const flip = () => {
      const showNew = count % 2 === 1;
      this.sprite.setTexture(critterKey(showNew ? into : from)).setDisplaySize(96, 96);
      this.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      this.time.delayedCall(Math.max(40, delay * 0.55), () => this.sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY));
      playBlip();
      this.rise(accent.light);
      delay = Math.max(70, delay * 0.86);
      if (++count < FLIPS) this.time.delayedCall(delay, flip);
      else this.finish(into, fromName, accent.light);
    };
    this.time.delayedCall(1100, flip);
  }

  /** A few sparkles floating up from the sprite. */
  private rise(color: number): void {
    for (let i = 0; i < 3; i++) {
      const dot = this.add.rectangle(80 + Phaser.Math.Between(-36, 36), 90 + Phaser.Math.Between(-10, 8), 2, 2, color);
      this.tweens.add({ targets: dot, y: dot.y - Phaser.Math.Between(30, 60), alpha: 0, duration: 650, onComplete: () => dot.destroy() });
    }
  }

  private finish(into: string, fromName: string, color: number): void {
    this.sprite.setTexture(critterKey(into)).setDisplaySize(96, 96).clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    const flash = this.add.rectangle(0, 0, 160, 144, 0xffffff).setOrigin(0).setDepth(20);
    this.tweens.add({ targets: flash, alpha: 0, duration: 700, onComplete: () => flash.destroy() });
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const dot = this.add.rectangle(80, 58, 3, 3, i % 2 ? color : 0xffffff);
      this.tweens.add({ targets: dot, x: 80 + Math.cos(a) * 70, y: 58 + Math.sin(a) * 60, alpha: 0, duration: 800, onComplete: () => dot.destroy() });
    }
    this.tweens.add({ targets: this.sprite, scale: { from: this.sprite.scale * 1.25, to: this.sprite.scale }, duration: 300, ease: 'Back.easeOut' });
    playHeal();
    this.say([`${fromName} grew into`, `${SPECIES[into].name}!`]);
    this.time.delayedCall(700, () => (this.waiting = true));
  }
}

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const CHARS_PER_SECOND = 70;

/** The HTML layer over the 3D world: the dialogue box, the area name and the fade used between maps. */
export class Overlay {
  private readonly box = byId('dialog');
  private readonly text = byId('dialog').querySelector('p')!;
  private readonly toastEl = byId('toast');
  private readonly fadeEl = byId('fade');
  private full = '';
  private shown = 0;
  private toastTimer = 0;

  /** Called when the box is clicked or tapped, so the mouse can read on like Z does. */
  onTap: () => void = () => undefined;

  constructor() {
    this.box.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.onTap();
    });
  }

  get open(): boolean {
    return !this.box.hidden;
  }

  say(message: string): void {
    this.full = message;
    this.shown = 0;
    this.text.textContent = '';
    this.box.hidden = false;
    this.box.classList.remove('done');
  }

  /** Types the text out. */
  update(dt: number): void {
    if (!this.open || this.shown >= this.full.length) return;
    this.shown = Math.min(this.full.length, this.shown + dt * CHARS_PER_SECOND);
    this.text.textContent = this.full.slice(0, Math.floor(this.shown));
    if (this.shown >= this.full.length) this.box.classList.add('done');
  }

  /** A press: finishes the typing, or closes the box when the text is all there. Returns true if it closed. */
  press(): boolean {
    if (this.shown < this.full.length) {
      this.shown = this.full.length;
      this.text.textContent = this.full;
      this.box.classList.add('done');
      return false;
    }
    this.box.hidden = true;
    return true;
  }

  hide(): void {
    this.box.hidden = true;
    this.toastEl.hidden = true;
  }

  /** The area name, shown for a moment on arrival. */
  toast(title: string): void {
    this.toastEl.textContent = title;
    this.toastEl.hidden = false;
    this.toastEl.classList.remove('show');
    void this.toastEl.offsetWidth; // restart the animation
    this.toastEl.classList.add('show');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => (this.toastEl.hidden = true), 2400);
  }

  /** Covers the screen (true) or uncovers it (false). `flash` blinks light and dark, for the start of a battle. */
  fade(on: boolean, flash = false): void {
    this.fadeEl.classList.toggle('on', on);
    this.fadeEl.classList.toggle('flash', on && flash);
  }
}

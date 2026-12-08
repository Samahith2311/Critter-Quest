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
  private readonly choice = document.createElement('div'); // the Yes and No buttons under a question
  private readonly buttons: HTMLButtonElement[];
  private answer?: (yes: boolean) => void; // set while a question is on screen
  private picked = 0; // 0 is Yes, 1 is No

  /** Called when the box is clicked or tapped, so the mouse can read on like Z does. */
  onTap: () => void = () => undefined;

  constructor() {
    this.choice.className = 'choice';
    this.choice.hidden = true;
    this.buttons = ['Yes', 'No'].map((label, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('pointerenter', () => this.select(i));
      button.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation(); // the box must not read this press too
        this.reply(i === 0);
      });
      this.choice.append(button);
      return button;
    });
    this.box.append(this.choice);
    this.box.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.answer) this.finish(); // a tap on the words never answers for the player
      else this.onTap();
    });
  }

  get open(): boolean {
    return !this.box.hidden;
  }

  /** A question is waiting for Yes or No. */
  get asking(): boolean {
    return this.open && !!this.answer;
  }

  say(message: string): void {
    this.answer = undefined;
    this.choice.hidden = true;
    this.box.classList.remove('asking');
    this.full = message;
    this.shown = 0;
    this.text.textContent = '';
    this.box.hidden = false;
    this.box.classList.remove('done');
  }

  /** Says something that ends in a question. `answer` is called once, after the box has closed. */
  ask(message: string, answer: (yes: boolean) => void): void {
    this.say(message);
    this.answer = answer;
    this.box.classList.add('asking');
    this.select(0);
  }

  /** Types the text out. */
  update(dt: number): void {
    if (!this.open || this.shown >= this.full.length) return;
    this.shown = Math.min(this.full.length, this.shown + dt * CHARS_PER_SECOND);
    this.text.textContent = this.full.slice(0, Math.floor(this.shown));
    if (this.shown >= this.full.length) this.finish();
  }

  /**
   * A press: finishes the typing; then answers a question with the chosen button, or closes the box. Returns true only
   * when plain talk closed, so that whatever follows it can start.
   */
  press(): boolean {
    if (this.shown < this.full.length) {
      this.finish();
      return false;
    }
    if (this.answer) {
      this.reply(this.picked === 0);
      return false;
    }
    this.box.hidden = true;
    return true;
  }

  /** An arrow key while a question is up: Yes is first, No second. */
  move(direction: 'up' | 'down' | 'left' | 'right'): void {
    if (this.asking) this.select(direction === 'left' || direction === 'up' ? 0 : 1);
  }

  /** Cancel on a question means No, once the words are all there. */
  cancel(): void {
    if (!this.asking) return;
    if (this.shown < this.full.length) this.finish();
    else this.reply(false);
  }

  hide(): void {
    this.answer = undefined;
    this.choice.hidden = true;
    this.box.hidden = true;
    this.toastEl.hidden = true;
  }

  private finish(): void {
    this.shown = this.full.length;
    this.text.textContent = this.full;
    this.box.classList.add('done');
    this.choice.hidden = !this.answer;
  }

  private select(index: number): void {
    this.picked = index;
    this.buttons.forEach((button, i) => button.classList.toggle('sel', i === index));
  }

  private reply(yes: boolean): void {
    const answer = this.answer;
    if (!answer) return;
    this.answer = undefined;
    this.choice.hidden = true;
    this.box.hidden = true;
    answer(yes);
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

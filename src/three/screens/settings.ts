import { playBlip } from '../../audio/sound';
import { sound } from '../../tools';
import { getQuality, setQuality } from '../quality';
import { getSpeed, setSpeed } from '../speed';
import { button, el, Nav, type Screen } from './ui';

/** Volume, sound on/off, graphics quality and animation speed. They are saved in this browser. */
export class SettingsScreen implements Screen {
  readonly root = el('div', 's-screen');
  private readonly nav: Nav;
  private readonly values: HTMLElement[] = [];
  private readonly slider = el('input', 's-slider');

  constructor(back: () => void) {
    const box = el('div', 's-panel s-center');
    box.append(el('h2', 's-heading', 'Settings'));
    this.root.append(el('div', 's-scrim'), box);

    this.slider.type = 'range';
    this.slider.min = '0';
    this.slider.max = '100';
    this.slider.setAttribute('aria-label', 'Volume');
    this.slider.addEventListener('input', () => {
      sound.setVolume(Number(this.slider.value) / 100);
      this.refresh();
    });
    this.slider.addEventListener('change', () => this.slider.blur()); // so the confirm key does not move it again

    const rows: { label: string; run: () => void }[] = [
      { label: 'Volume', run: () => undefined },
      { label: 'Sound', run: () => sound.toggleMute() },
      { label: 'Graphics', run: () => setQuality(getQuality() === 'high' ? 'low' : 'high') },
      { label: 'Animation speed', run: () => setSpeed(getSpeed() === 'fast' ? 'normal' : 'fast') },
    ];
    const list = el('div', 's-list');
    const buttons = rows.map((row, i) => {
      const b = button('', 's-btn s-setting');
      b.append(el('span', 's-label', row.label));
      const value = el('span', 's-value');
      this.values.push(value);
      if (i === 0) b.append(this.slider);
      b.append(value);
      list.append(b);
      return b;
    });
    const done = button('Back', 's-btn s-big');
    list.append(done);
    buttons.push(done);

    box.append(list, el('p', 's-hint', 'Left / right to change · X: back'));
    this.nav = new Nav({
      onPick: (i) => {
        if (i === rows.length) return back();
        rows[i].run();
        playBlip();
        this.refresh();
      },
      onBack: back,
      onArrow: (direction, i) => {
        if (direction !== 'left' && direction !== 'right') return false;
        if (i === 0) sound.setVolume(Math.round(sound.volume * 10) / 10 + (direction === 'left' ? -0.1 : 0.1));
        else if (i < rows.length) rows[i].run();
        else return false;
        playBlip();
        this.refresh();
        return true;
      },
    });
    this.nav.set(buttons, 0);
    this.refresh();
    // The toolbar, M, F and the auto quality switch change these too, while this screen is open.
    for (const name of ['sound', 'quality', 'speed']) window.addEventListener(name, this.refresh);
  }

  destroy(): void {
    for (const name of ['sound', 'quality', 'speed']) window.removeEventListener(name, this.refresh);
  }

  private readonly refresh = (): void => {
    this.slider.value = String(Math.round(sound.volume * 100));
    this.values[0].textContent = `${Math.round(sound.volume * 100)}%`;
    this.values[1].textContent = sound.muted ? 'Off' : 'On';
    this.values[2].textContent = getQuality() === 'high' ? 'High (shadows)' : 'Low (faster)';
    this.values[3].textContent = getSpeed() === 'fast' ? 'Fast' : 'Normal';
  };

  update(): void {
    this.nav.poll();
  }
}

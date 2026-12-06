import { setAudio } from './audio/sound';
import { getQuality, setQuality } from './three/quality';
import { getSpeed, setSpeed } from './three/speed';

const KEY = 'samahith-audio';
const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const saved = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as { volume?: number; muted?: boolean };
  } catch {
    return {};
  }
})();
const state = {
  volume: typeof saved.volume === 'number' ? Math.min(1, Math.max(0, saved.volume)) : 0.8,
  muted: saved.muted === true,
};
let controls: { tools: HTMLElement; mute: HTMLButtonElement; volume: HTMLInputElement } | undefined;

function apply(): void {
  const silent = state.muted || state.volume === 0;
  setAudio(state.volume, state.muted);
  if (controls) {
    controls.volume.value = String(Math.round(state.volume * 100));
    controls.tools.dataset.muted = String(silent);
    controls.mute.setAttribute('aria-label', silent ? 'Unmute sound' : 'Mute sound');
    controls.mute.title = silent ? 'Unmute sound (M)' : 'Mute sound (M)';
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage blocked: the choice just lasts until the page closes */
  }
  window.dispatchEvent(new Event('sound')); // the settings screen shows the same values
}

/** Volume and mute, shared by the tool buttons and the settings screen. */
export const sound = {
  get volume(): number {
    return state.volume;
  },
  get muted(): boolean {
    return state.muted || state.volume === 0;
  },
  setVolume(volume: number): void {
    state.volume = Math.min(1, Math.max(0, volume));
    if (state.volume > 0) state.muted = false;
    apply();
  },
  toggleMute(): void {
    state.muted = !(state.muted || state.volume === 0);
    if (!state.muted && state.volume === 0) state.volume = 0.5;
    apply();
  },
};

/** The volume, mute, quality, speed and fullscreen buttons. The choices are remembered in this browser. */
export function bindTools(): void {
  const tools = byId('tools');
  const mute = byId<HTMLButtonElement>('mute');
  const volume = byId<HTMLInputElement>('volume');
  const fullscreen = byId<HTMLButtonElement>('fullscreen');
  const quality = byId<HTMLButtonElement>('quality');
  const speed = byId<HTMLButtonElement>('speed');
  controls = { tools, mute, volume };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen().catch(() => undefined);
  };

  mute.addEventListener('click', () => {
    sound.toggleMute();
    mute.blur(); // so the game's confirm key does not press it again
  });
  volume.addEventListener('input', () => sound.setVolume(Number(volume.value) / 100));
  volume.addEventListener('change', () => volume.blur());
  fullscreen.hidden = !document.fullscreenEnabled; // iPhone Safari has none
  fullscreen.addEventListener('click', () => {
    toggleFullscreen();
    fullscreen.blur();
  });
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.code === 'KeyM') sound.toggleMute();
    else if (e.code === 'KeyF' && document.fullscreenEnabled) toggleFullscreen();
  });

  const showQuality = () => {
    const high = getQuality() === 'high';
    quality.textContent = high ? 'HQ' : 'LQ';
    quality.title = high ? 'Graphics quality: shadows on (click for faster)' : 'Graphics quality: shadows and smoothing off (click for prettier)';
  };
  const showSpeed = () => {
    const fast = getSpeed() === 'fast';
    speed.textContent = fast ? '2x' : '1x';
    speed.title = fast ? 'Animation speed: fast (click for normal)' : 'Animation speed: normal (click for fast)';
  };
  quality.addEventListener('click', () => {
    setQuality(getQuality() === 'high' ? 'low' : 'high');
    quality.blur();
  });
  speed.addEventListener('click', () => {
    setSpeed(getSpeed() === 'fast' ? 'normal' : 'fast');
    speed.blur();
  });
  // The settings screen changes these too, so the buttons follow the events rather than their own clicks.
  window.addEventListener('quality', showQuality);
  window.addEventListener('speed', showSpeed);
  showQuality();
  showSpeed();
  apply();
}

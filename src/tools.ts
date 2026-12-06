import { setAudio } from './audio/sound';

const KEY = 'samahith-audio';
const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** The volume, mute and fullscreen buttons. The choice is remembered in this browser. */
export function bindTools(): void {
  const tools = byId('tools');
  const mute = byId<HTMLButtonElement>('mute');
  const volume = byId<HTMLInputElement>('volume');
  const fullscreen = byId<HTMLButtonElement>('fullscreen');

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

  const apply = () => {
    const silent = state.muted || state.volume === 0;
    setAudio(state.volume, state.muted);
    volume.value = String(Math.round(state.volume * 100));
    tools.dataset.muted = String(silent);
    mute.setAttribute('aria-label', silent ? 'Unmute sound' : 'Mute sound');
    mute.title = silent ? 'Unmute sound (M)' : 'Mute sound (M)';
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* storage blocked: the choice just lasts until the page closes */
    }
  };
  const toggleMute = () => {
    state.muted = !state.muted;
    if (!state.muted && state.volume === 0) state.volume = 0.5;
    apply();
  };
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen().catch(() => undefined);
  };

  mute.addEventListener('click', () => {
    toggleMute();
    mute.blur(); // so the game's confirm key does not press it again
  });
  volume.addEventListener('input', () => {
    state.volume = Number(volume.value) / 100;
    if (state.volume > 0) state.muted = false;
    apply();
  });
  volume.addEventListener('change', () => volume.blur());
  fullscreen.hidden = !document.fullscreenEnabled; // iPhone Safari has none
  fullscreen.addEventListener('click', () => {
    toggleFullscreen();
    fullscreen.blur();
  });
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.code === 'KeyM') toggleMute();
    else if (e.code === 'KeyF' && document.fullscreenEnabled) toggleFullscreen();
  });
  apply();
}

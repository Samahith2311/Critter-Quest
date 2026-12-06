let context: AudioContext | undefined;
let master: GainNode | undefined; // every sound goes through this, so volume and mute are one setting
const settings = { volume: 0.8, muted: false };

const level = () => (settings.muted ? 0 : settings.volume);

function audio(): AudioContext {
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = level();
    master.connect(context.destination);
  }
  return context;
}

/** Volume is 0..1. Works before the first sound, too. */
export function setAudio(volume: number, muted: boolean): void {
  settings.volume = Math.min(1, Math.max(0, volume));
  settings.muted = muted;
  if (master) master.gain.value = level();
}

export function audioRunning(): boolean {
  return audio().state === 'running';
}

// Silence while the tab is hidden; it picks up again when you come back.
document.addEventListener('visibilitychange', () => void (document.hidden ? context?.suspend() : context?.resume()));

/** Browsers start audio suspended; call this from a key or pointer event. */
export function unlockAudio(): void {
  if (!audioRunning()) void audio().resume();
}

function tone(midi: number, delay: number, length: number, type: OscillatorType, volume: number): void {
  const ctx = audio();
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = 440 * 2 ** ((midi - 69) / 12);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + length);
  osc.connect(gain).connect(master!); // `audio()` above made the master
  osc.start(start);
  osc.stop(start + length);
}

const BEAT = 0.14;

// [midi note, start beat, length in beats]
const LEAD = [[67, 0, 1], [71, 1, 1], [74, 2, 1], [79, 3, 2], [76, 5, 1], [74, 6, 1], [78, 7, 1], [79, 8, 4]];
const BASS = [[43, 0, 3], [48, 3, 3], [50, 6, 2], [43, 8, 4]];

export function playJingle(): void {
  for (const [note, at, len] of LEAD) tone(note, at * BEAT, len * BEAT, 'square', 0.06);
  for (const [note, at, len] of BASS) tone(note, at * BEAT, len * BEAT, 'triangle', 0.12);
}

export function playConfirm(): void {
  tone(76, 0, 0.06, 'square', 0.05);
  tone(83, 0.06, 0.1, 'square', 0.05);
}

export function playBlip(): void {
  tone(88, 0, 0.04, 'square', 0.03);
}

export function playHit(): void {
  tone(45, 0, 0.05, 'sawtooth', 0.1);
  tone(33, 0.04, 0.1, 'square', 0.08);
}

export function playFaint(): void {
  [64, 59, 52, 40].forEach((note, i) => tone(note, i * 0.09, 0.1, 'square', 0.06));
}

export function playHeal(): void {
  [72, 76, 79, 84].forEach((note, i) => tone(note, i * 0.07, 0.09, 'triangle', 0.12));
}

export function playBump(): void {
  tone(40, 0, 0.09, 'square', 0.06);
}

export function playDoor(): void {
  [60, 55, 48].forEach((note, i) => tone(note, i * 0.05, 0.07, 'triangle', 0.12));
}

export function playEncounter(): void {
  [72, 66, 72, 66, 72, 78].forEach((note, i) => tone(note, i * 0.1, 0.09, 'square', 0.06));
}

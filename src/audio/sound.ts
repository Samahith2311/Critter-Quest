import { CRIES, parseLine, SONGS, tokens, type Song, type SongName } from './songs';

export type { SongName };

let context: AudioContext | undefined;
let master: GainNode | undefined; // every sound goes through this, so volume and mute are one setting
let musicBus: GainNode | undefined; // music sits a little under the sound effects
const settings = { volume: 0.8, muted: false };
let wanted: SongName | null = null; // the song the game wants now, played once sound is allowed

const level = () => (settings.muted ? 0 : settings.volume);

function audio(): AudioContext {
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = level();
    master.connect(context.destination);
    musicBus = context.createGain();
    musicBus.gain.value = 0.55;
    musicBus.connect(master);
  }
  return context;
}

/** Volume is 0..1. Works before the first sound, too. */
export function setAudio(volume: number, muted: boolean): void {
  settings.volume = Math.min(1, Math.max(0, volume));
  settings.muted = muted;
  if (master) master.gain.value = level();
}

// Silence while the tab is hidden; it picks up again when you come back, with the song the game moved on to.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) void context?.suspend();
  else void context?.resume().then(() => playMusic(wanted));
});


/**
 * Starts sound; call it from a key or pointer event. Until then no audio context exists at all, so nothing can play
 * before the player has clicked, tapped or pressed a key, and the browser has nothing to warn about.
 */
export function unlockAudio(): void {
  const ctx = audio();
  if (ctx.state === 'running') return;
  void ctx.resume().then(() => playMusic(wanted));
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** One note. `at` is a time on the audio clock; `out` defaults to the master volume. */
function note(midi: number, at: number, length: number, type: OscillatorType, volume: number, out?: AudioNode): void {
  const ctx = audio();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = hz(midi);
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + length);
  osc.connect(gain).connect(out ?? master!); // `audio()` above made the master
  osc.start(at);
  osc.stop(at + length);
}

function tone(midi: number, delay: number, length: number, type: OscillatorType, volume: number): void {
  if (!context) return; // not unlocked yet
  note(midi, audio().currentTime + delay, length, type, volume);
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

// ---------- creature cries ----------

export function playCry(species: string): void {
  const cry = CRIES[species];
  if (!cry || !context) return;
  const ctx = audio();
  const start = ctx.currentTime;
  const end = start + cry.notes.length * cry.step + 0.12;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = cry.wave;
  cry.notes.forEach((n, i) => (i ? osc.frequency.linearRampToValueAtTime(hz(n), start + i * cry.step) : osc.frequency.setValueAtTime(hz(n), start)));
  if (cry.warble) {
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = cry.warble;
    depth.gain.value = hz(cry.notes[0]) * 0.05;
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(start);
    lfo.stop(end);
  }
  const loud = cry.wave === 'sine' || cry.wave === 'triangle' ? 0.16 : 0.07; // soft waves need more level to match
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(loud, start + 0.02);
  gain.gain.setValueAtTime(loud, end - 0.1);
  gain.gain.exponentialRampToValueAtTime(0.001, end);
  osc.connect(gain).connect(master!);
  osc.start(start);
  osc.stop(end);
}

// ---------- music ----------

let noise: AudioBuffer | undefined;
function drum(kind: string, at: number, out: AudioNode): void {
  const ctx = audio();
  if (kind === 'o') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.setValueAtTime(150, at);
    osc.frequency.exponentialRampToValueAtTime(45, at + 0.12);
    gain.gain.setValueAtTime(0.28, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.14);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + 0.15);
    return;
  }
  if (!noise) {
    noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.2), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  const hat = kind === 'x';
  src.buffer = noise;
  filter.type = hat ? 'highpass' : 'bandpass';
  filter.frequency.value = hat ? 7000 : 1800;
  const length = hat ? 0.04 : 0.12;
  gain.gain.setValueAtTime(hat ? 0.05 : 0.11, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + length);
  src.connect(filter).connect(gain).connect(out);
  src.start(at);
  src.stop(at + length);
}

const FADE = 0.9; // seconds for a crossfade
const AHEAD = 0.25; // seconds of music queued in advance

let playing: { name: SongName; gain: GainNode; timer: number } | undefined;

/** Crossfades to a looping song, or fades out with `null`. Asking for the song that is already on does nothing. */
export function playMusic(name: SongName | null): void {
  wanted = name;
  if (playing?.name === name || !context || context.state !== 'running') return; // unlockAudio starts it later
  const ctx = context;
  const now = ctx.currentTime;
  if (playing) {
    const old = playing;
    old.gain.gain.cancelScheduledValues(now);
    old.gain.gain.setValueAtTime(old.gain.gain.value, now);
    old.gain.gain.linearRampToValueAtTime(0, now + FADE);
    window.clearInterval(old.timer); // what is queued plays out under the fade
    window.setTimeout(() => old.gain.disconnect(), (FADE + AHEAD) * 1000 + 200);
    playing = undefined;
  }
  if (!name) return;

  const song: Song = SONGS[name];
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(1, now + FADE);
  gain.connect(musicBus!);
  const lead = parseLine(song.lead);
  const bass = parseLine(song.bass);
  const drums = tokens(song.drums ?? '');
  const length = tokens(song.lead).length;
  const step = 60 / song.bpm / 2; // eighth notes
  let loopStart = now + 0.05;
  let next = 0;
  const queue = () => {
    // Runs every 100 ms and queues each step that starts inside the look-ahead window. A suspended context
    // (hidden tab) stops the audio clock, so nothing piles up while the player is away.
    while (loopStart + next * step < ctx.currentTime + AHEAD) {
      const at = loopStart + next * step;
      for (const [s, midi, len] of lead) if (s === next) note(midi, at, len * step * 0.95, 'square', 0.035, gain);
      for (const [s, midi, len] of bass) if (s === next) note(midi, at, len * step * 0.9, 'triangle', 0.11, gain);
      if (drums[next] && drums[next] !== '.') drum(drums[next], at, gain);
      if (++next >= length) {
        next = 0;
        loopStart += length * step;
      }
    }
  };
  queue();
  playing = { name, gain, timer: window.setInterval(queue, 100) };
}

/** Original music and creature calls, as plain data, plus the note parser. sound.ts plays them. */

/**
 * Each creature's call: a waveform gliding through a few pitches, with an optional warble (vibrato, in Hz).
 * The evolved form keeps the family's waveform but calls lower and longer.
 */
export const CRIES: Record<string, { wave: OscillatorType; notes: number[]; step: number; warble?: number }> = {
  kindlet: { wave: 'sawtooth', notes: [79, 86, 81], step: 0.06 }, // a bright yip
  bonfang: { wave: 'sawtooth', notes: [62, 69, 66, 57], step: 0.1 }, // a rough bark
  brinny: { wave: 'triangle', notes: [76, 83, 88, 84], step: 0.07, warble: 14 }, // a bubbly chirp
  brinemaw: { wave: 'triangle', notes: [55, 60, 52, 48], step: 0.13, warble: 7 }, // a low hum
  mossop: { wave: 'square', notes: [72, 76, 74], step: 0.08 }, // a soft pip
  mosshorn: { wave: 'square', notes: [57, 64, 59, 55], step: 0.12 }, // a woody bellow
  pipwing: { wave: 'sine', notes: [91, 96, 89, 96], step: 0.05, warble: 22 }, // a whistle
  galecrest: { wave: 'sine', notes: [79, 88, 84, 76], step: 0.09, warble: 11 }, // a ringing screech
  lanterlo: { wave: 'triangle', notes: [84, 79, 86, 91, 88], step: 0.07, warble: 5 }, // a chime
  tidecap: { wave: 'square', notes: [67, 62, 69], step: 0.07, warble: 9 }, // a damp plop
  bulwhelk: { wave: 'square', notes: [50, 55, 47, 43], step: 0.14, warble: 6 }, // a deep shell horn
  sedgit: { wave: 'triangle', notes: [81, 86, 79, 88], step: 0.045 }, // a reedy rustle
  rushstilt: { wave: 'triangle', notes: [69, 74, 71, 66, 69], step: 0.09 }, // a hollow pipe call
  whiffet: { wave: 'sine', notes: [74, 86, 93], step: 0.08, warble: 18 }, // a rising puff
  billowyrm: { wave: 'sine', notes: [57, 69, 64, 52, 55], step: 0.12, warble: 9 }, // a long howl
  flintling: { wave: 'sawtooth', notes: [69, 69, 76], step: 0.04 }, // two taps and a squeak
  flintmail: { wave: 'sawtooth', notes: [52, 59, 50, 45], step: 0.11 }, // a grinding growl
  glimbuoy: { wave: 'triangle', notes: [93, 88, 96, 91], step: 0.1, warble: 3 }, // a ringing glass note
  huffkin: { wave: 'sawtooth', notes: [60, 74, 67], step: 0.08, warble: 16 }, // a wheeze in and a toot out
  huffurnace: { wave: 'sawtooth', notes: [43, 57, 50, 38], step: 0.14, warble: 8 }, // a great slow bellows
  beckling: { wave: 'sine', notes: [86, 91, 84, 91, 88], step: 0.05, warble: 12 }, // a babbling yap
  cataroar: { wave: 'sine', notes: [55, 64, 60, 48, 52], step: 0.13, warble: 20 }, // a roar with water in it
  cairnip: { wave: 'square', notes: [65, 65, 60], step: 0.07 }, // two knocks and a grumble
  cairngrove: { wave: 'square', notes: [48, 48, 41, 45, 36], step: 0.12, warble: 4 }, // stones settling
  swivane: { wave: 'sine', notes: [88, 83, 88, 83, 90], step: 0.05, warble: 26 }, // a squeaky hinge
  vanemast: { wave: 'sine', notes: [76, 71, 78, 71, 64], step: 0.11, warble: 15 }, // wind through the rigging
  crooklume: { wave: 'triangle', notes: [79, 83, 86, 81, 74], step: 0.09, warble: 4 }, // a soft evening call
};

/**
 * Songs are written one eighth note per token: a note name (C4, F#5, Bb2), `-` to hold the note before, or `.` for a
 * rest. Bars are split with `|` for reading only. Drums: `o` kick, `x` hat, `s` snare.
 */
export interface Song { bpm: number; lead: string; bass: string; drums?: string }

export const SONGS = {
  title: {
    bpm: 112,
    lead: 'E5 . G5 . C6 . B5 A5 | G5 . E5 . C5 . D5 E5 | F5 . A5 . C6 . A5 F5 | G5 - - . B5 . D6 .',
    bass: 'C3 . C4 . C3 . G3 . | A2 . A3 . A2 . E3 . | F2 . F3 . F2 . C3 . | G2 . G3 . G2 . D3 .',
  },
  town: {
    bpm: 96,
    lead: 'A4 . C5 . F5 - E5 . | D5 . F5 . A5 - G5 . | F5 . D5 . Bb4 - C5 . | E5 - - . G5 - - .',
    bass: 'F2 . . . C3 . . . | D2 . . . A2 . . . | Bb2 . . . F2 . . . | C3 . . . G2 . . .',
    drums: 'o . . . x . . . | o . . . x . . . | o . . . x . . . | o . . . x . x .',
  },
  route: {
    bpm: 128,
    lead: 'B4 D5 G5 . F#5 G5 A5 . | A4 D5 F#5 . E5 F#5 A5 . | G5 . E5 . B4 . E5 G5 | E5 . C5 . G5 - - .',
    bass: 'G2 . G3 G2 . G3 G2 . | D2 . D3 D2 . D3 D2 . | E2 . E3 E2 . E3 E2 . | C2 . C3 C2 . D3 D2 .',
    drums: 'o . x . s . x . | o . x . s . x . | o . x . s . x . | o . x o s . x x',
  },
  hall: {
    bpm: 104,
    lead: 'D5 . A4 . D5 E5 F5 . | F5 . D5 . Bb4 . D5 . | E5 . C5 . G5 - F5 E5 | C#5 - - . E5 - A4 .',
    bass: 'D2 D3 D2 D3 D2 D3 D2 D3 | Bb1 Bb2 Bb1 Bb2 Bb1 Bb2 Bb1 Bb2 | C2 C3 C2 C3 C2 C3 C2 C3 | A1 A2 A1 A2 A1 A2 A1 A2',
    drums: 'o . . . s . . . | o . . . s . . . | o . . . s . . . | o . o . s . s .',
  },
  battle: {
    bpm: 150,
    lead: 'A4 C5 E5 A5 G5 E5 C5 E5 | F5 . A5 . C6 . A5 F5 | G5 B5 D6 . B5 G5 D5 G5 | G#5 - E5 - B4 - G#4 .',
    bass: 'A2 A2 A3 A2 A2 A2 A3 A2 | F2 F2 F3 F2 F2 F2 F3 F2 | G2 G2 G3 G2 G2 G2 G3 G2 | E2 E2 E3 E2 E2 E2 E3 E2',
    drums: 'o x s x o x s x | o x s x o x s x | o x s x o x s x | o x s x o s s s',
  },
  marram: { // the route tune a step higher and looser, with held notes like wind
    bpm: 120,
    lead: 'C#5 - E5 A5 . G#5 A5 . | B4 - E5 G#5 . F#5 G#5 . | A5 . F#5 . C#5 . F#5 A5 | F#5 - D5 - A5 - - .',
    bass: 'A2 . . A3 . . E3 . | E2 . . E3 . . B2 . | F#2 . . F#3 . . C#3 . | D2 . . D3 . . E3 .',
    drums: 'o . x x s . x . | o . x x s . x . | o . x x s . x . | o . x x s . x x',
  },
  driftquay: { // the town tune lower and slower, over a bass that rocks like the tide
    bpm: 88,
    lead: 'E4 - G4 C5 - - B4 . | A4 - C5 E5 - - D5 . | C5 - A4 F4 - - G4 . | B4 - - D5 - - - .',
    bass: 'C3 . G3 C4 . G3 C3 . | A2 . E3 A3 . E3 A2 . | F2 . C3 F3 . C3 F2 . | G2 . D3 G3 . D3 G2 .',
    drums: 'o . . x . . x . | o . . x . . x . | o . . x . . x . | o . . x . . x x',
  },
  quayHall: { // the hall tune a step higher and quicker, with rolling arpeggios underneath
    bpm: 112,
    lead: 'E5 . B4 . E5 F#5 G5 . | G5 . E5 . C5 . E5 . | F#5 . D5 . A5 - G5 F#5 | D#5 - - . F#5 - B4 .',
    bass: 'E2 B2 E3 B2 E2 B2 E3 B2 | C2 G2 C3 G2 C2 G2 C3 G2 | D2 A2 D3 A2 D2 A2 D3 A2 | B1 F#2 B2 F#2 B1 F#2 B2 F#2',
    drums: 'o . x . s . x . | o . x . s . x . | o . x . s . x . | o . o x s . s s',
  },
  climb: { // a lilting pipe tune in D Mixolydian, six eighths to the bar, over open fifths: wind across a wide moor
    bpm: 138,
    lead: 'A4 - D5 F#5 - E5 | D5 - - A4 - - | G4 - C5 E5 - D5 | C5 - - - . . '
      + '| B4 - D5 G5 - F#5 | A5 - F#5 D5 - E5 | C5 - A4 E5 - C5 | D5 - - - - . '
      + '| D5 - G5 B5 - A5 | F#5 - A5 D5 - - | E5 - G5 C6 - B5 | G5 - - B4 - - '
      + '| A4 - D5 F#5 E5 D5 | G5 - E5 C5 - D5 | E5 - C5 A4 - C5 | D5 - - - - .',
    bass: 'D2 - . A2 . D3 | D2 - . A2 . D3 | C2 - . G2 . C3 | C2 - . G2 . C3 '
      + '| G2 - . D3 . G3 | D2 - . A2 . D3 | A2 - . E3 . A3 | D2 - . A2 . D3 '
      + '| G2 - . D3 . G3 | D2 - . A2 . D3 | C2 - . G2 . C3 | G2 - . D3 . G3 '
      + '| D2 - . A2 . D3 | C2 - . G2 . C3 | A2 - . E3 . A3 | D2 - . A2 . D3',
    drums: 'o . . x . . | o . . x . x | o . . x . . | o . . x . x '
      + '| o . . x . . | o . . x . x | o . . x . . | o . . x x x '
      + '| o . . x . . | o . . x . x | o . . x . . | o . . x . x '
      + '| o . . x . . | o . . x . x | o . . x . . | o . . x x x',
  },
  kilnscar: { // a sturdy work song in B flat major: two hammer strokes and a ring, with the anvil answering on the drums
    bpm: 100,
    lead: 'Bb4 Bb4 D5 - F5 . D5 . | G4 G4 Bb4 - D5 . Bb4 . | Eb5 Eb5 G5 - F5 . Eb5 . | C5 - D5 C5 A4 - - . '
      + '| Bb4 Bb4 D5 - F5 . Bb5 . | A5 - F5 - D5 - F5 . | G5 . Eb5 . F5 . C5 . | Bb4 - - - . . F4 .',
    bass: 'Bb1 . F2 . Bb2 . F2 . | G2 . D2 . G2 . Bb2 . | Eb2 . Bb2 . Eb3 . Bb2 . | F2 . C3 . F3 . A2 . '
      + '| Bb1 . F2 . Bb2 . F2 . | D2 . A2 . D3 . A2 . | Eb2 . Bb2 . F2 . C3 . | Bb1 . F2 . Bb2 . A2 .',
    drums: 'o . s s o . x . | o . s s o . x . | o . s s o . x . | o . s . o . s s '
      + '| o . s s o . x . | o . s s o . x . | o . s . o . s . | o . s s o . x x',
  },
  foundry: { // hot and driving, in C minor with a dark D flat: a bass that pumps like pistons under a stabbing tune
    bpm: 126,
    lead: 'C5 . . Eb5 . . G4 . | C5 . . Eb5 . F5 G5 . | Ab5 - F5 . Db5 . F5 . | Eb5 - C5 . G4 - - . '
      + '| C5 . . Eb5 . . Ab5 . | F5 . . D5 . . Bb4 . | Db5 - F5 . Ab5 - F5 . | G5 - - F5 D5 . B4 .',
    bass: 'C2 C2 . C2 C3 . C2 . | C2 C2 . C2 C3 . C2 . | Db2 Db2 . Db2 Db3 . Db2 . | C2 C2 . C2 C3 . C2 . '
      + '| Ab1 Ab1 . Ab1 Ab2 . Ab1 . | Bb1 Bb1 . Bb1 Bb2 . Bb1 . | Db2 Db2 . Db2 Db3 . Db2 . | G2 G2 . G2 G3 . G2 .',
    drums: 'o x . x s x . x | o x . x s x . x | o x . x s x . x | o x . x s . s s '
      + '| o x . x s x . x | o x . x s x . x | o x . x s x . x | o x s x s . s s',
  },
  victory: {
    bpm: 120,
    lead: 'C5 E5 G5 C6 - - G5 . | A5 - F5 . A5 C6 - . | B5 - G5 . D6 - B5 . | C6 - - - . . . .',
    bass: 'C3 . G3 . C3 . G3 . | F2 . C3 . F2 . C3 . | G2 . D3 . G2 . D3 . | C3 . G3 . C3 . . .',
    drums: 'o . x . o . x . | o . x . o . x . | o . x . o . x . | o . s . o . . .',
  },
} satisfies Record<string, Song>;
export type SongName = keyof typeof SONGS;

/** The song each map plays. Rest Houses and shops keep their town's song. */
export const MAP_SONGS: Record<string, SongName> = {
  town: 'town', rest: 'town', shop: 'town', route: 'route', hall: 'hall',
  marram: 'marram', driftquay: 'driftquay', driftquayRest: 'driftquay', driftquayShop: 'driftquay', driftquayHall: 'quayHall',
  climb: 'climb', kilnscar: 'kilnscar', kilnscarRest: 'kilnscar', kilnscarShop: 'kilnscar', kilnscarHall: 'foundry',
};

const NAMES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** The tokens of a written line, without the bar marks. */
export const tokens = (line: string): string[] => line.split(/\s+/).filter((t) => t && t !== '|');

/** Turns a written line into notes: [step, midi, length in steps]. */
export function parseLine(line: string): [number, number, number][] {
  const notes: [number, number, number][] = [];
  tokens(line).forEach((token, step) => {
    if (token === '-') {
      if (notes.length) notes[notes.length - 1][2]++;
      return;
    }
    const m = /^([A-G])(#|b)?(\d)$/.exec(token);
    if (!m) return; // a rest
    notes.push([step, 12 * (Number(m[3]) + 1) + NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0), 1]);
  });
  return notes;
}

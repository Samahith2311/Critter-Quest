import type { TypeId } from '../logic/creature';

/** UI colours, darkest to lightest: ink, mid blue, pale blue, cream. Text is ink on cream. */
export const PALETTE = ['#1f2437', '#4c6a8a', '#a9c7d4', '#f4eed6'] as const;

/** A colour as 0xRRGGBB. The art code works in these; `css` turns one into '#rrggbb'. */
export type Rgb = number;
export const css = (color: Rgb): string => `#${color.toString(16).padStart(6, '0')}`;
export const rgb = (hex: string): Rgb => Number.parseInt(hex.slice(1), 16);

/** Moves a colour toward black (amount < 0) or white (amount > 0); amount is -1..1. */
export function shade(color: Rgb, amount: number): Rgb {
  const target = amount < 0 ? 0 : 255;
  const mix = (channel: number) => Math.round(channel + (target - channel) * Math.abs(amount));
  return (mix((color >> 16) & 255) << 16) | (mix((color >> 8) & 255) << 8) | mix(color & 255);
}

export interface Ramp { dark: Rgb; base: Rgb; light: Rgb }
/** Three tones of one colour for hand-style shading: highlight, body and shadow. */
export const ramp = (base: Rgb): Ramp => ({ dark: shade(base, -0.38), base, light: shade(base, 0.32) });

/** One accent colour per type, used on creatures, attack effects and labels. */
export const TYPE_COLOR: Record<TypeId, Ramp> = {
  ember: ramp(rgb('#f0642c')),
  brine: ramp(rgb('#2f8fe0')),
  moss: ramp(rgb('#52b043')),
  gale: ramp(rgb('#8fdcec')),
};

/** Named colours shared by the art code, so areas and creatures stay in one family. */
export const COLOR = {
  ink: rgb('#1b1f33'),
  outline: rgb('#2a2038'),
  white: rgb('#fbf8ee'),
  cream: rgb('#f4eed6'),
  skin: rgb('#f2c29b'),
  skinShade: rgb('#d99a78'),
  sky: rgb('#8fd0f0'),
  skyLow: rgb('#cdeefa'),
  grass: rgb('#5fbf4a'),
  grassDark: rgb('#3f9a3c'),
  grassLight: rgb('#8fdc66'),
  path: rgb('#dcc08a'),
  pathDark: rgb('#bd9d68'),
  water: rgb('#3f8fdb'),
  waterLight: rgb('#8fd0f4'),
  wood: rgb('#9b6a3c'),
  woodDark: rgb('#6e4527'),
  stone: rgb('#9aa3b5'),
  stoneDark: rgb('#69728a'),
  roofRed: rgb('#d8473c'),
  roofBlue: rgb('#3d6fcf'),
  gold: rgb('#f2c740'),
  hp: { good: rgb('#4cd964'), warn: rgb('#f2c740'), bad: rgb('#e5483a'), back: rgb('#3a3f52') },
} as const;

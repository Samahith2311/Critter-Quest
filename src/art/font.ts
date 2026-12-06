export const FONT_KEY = 'font'; // dark ink, for text on light panels
export const FONT_LIGHT = 'font-light'; // cream, for text on dark or busy backgrounds
export const CHAR_WIDTH = 6;
export const CHAR_HEIGHT = 8;

// 5x7 glyphs: one base-32 digit per row, high bit is the left column.
export const GLYPHS: Record<string, string> = {
  ' ': '0000000',
  A: 'ehhvhhh', B: 'uhhuhhu', C: 'ehggghe', D: 'uhhhhhu', E: 'vgguggv', F: 'vgguggg',
  G: 'ehgnhhf', H: 'hhhvhhh', I: 'e44444e', J: '72222ic', K: 'hikokih', L: 'ggggggv',
  M: 'hrllhhh', N: 'hhpljhh', O: 'ehhhhhe', P: 'uhhuggg', Q: 'ehhhlid', R: 'uhhukih',
  S: 'fgge11u', T: 'v444444', U: 'hhhhhhe', V: 'hhhhha4', W: 'hhhllla', X: 'hha4ahh',
  Y: 'hha4444', Z: 'v1248gv',
  0: 'ehjlphe', 1: '4c4444e', 2: 'eh1248v', 3: 'v2421he', 4: '26aiv22',
  5: 'vgu11he', 6: '68guhhe', 7: 'v124888', 8: 'ehhehhe', 9: 'ehhf12c',
  '.': '00000cc', ',': '0000c48', '!': '4444404', '?': 'eh12404', "'": 'c480000',
  '-': '000v000', ':': '0cc0cc0', '/': '01248g0', '>': '8421248',
};

export const FONT_CHARS = Object.keys(GLYPHS).join('');

export function glyphPixel(ch: string, x: number, y: number): boolean {
  return (parseInt(GLYPHS[ch][y], 32) & (16 >> x)) !== 0;
}

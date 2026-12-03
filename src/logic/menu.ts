import type { Direction } from '../input';

/** Cursor movement in a menu laid out row by row; stays put at the edges. */
export function moveCursor(index: number, direction: Direction, count: number, columns: number): number {
  const column = index % columns;
  if (direction === 'left') return column > 0 ? index - 1 : index;
  if (direction === 'right') return column < columns - 1 && index + 1 < count ? index + 1 : index;
  const next = index + (direction === 'up' ? -columns : columns);
  return next >= 0 && next < count ? next : index;
}

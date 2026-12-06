import { tileAt, type GameMap } from '../logic/world';

export interface Building {
  x: number; // bounding box in tiles
  y: number;
  w: number;
  h: number;
  tiles: { x: number; y: number; tile: string }[]; // every R, H and D tile of the house
  doors: { x: number; y: number }[];
}

const HOUSE = 'RHD';

/** Groups the roof (R), wall (H) and door (D) tiles that touch into houses, so each can be built as one 3D house. */
export function findBuildings(map: GameMap): Building[] {
  const seen = new Set<string>();
  const buildings: Building[] = [];
  map.rows.forEach((row, y) => {
    [...row].forEach((tile, x) => {
      if (!HOUSE.includes(tile) || seen.has(`${x},${y}`)) return;
      const tiles: Building['tiles'] = [];
      const queue = [{ x, y }];
      seen.add(`${x},${y}`);
      for (const at of queue) {
        tiles.push({ ...at, tile: tileAt(map, at.x, at.y) });
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const next = { x: at.x + dx, y: at.y + dy };
          if (seen.has(`${next.x},${next.y}`) || !HOUSE.includes(tileAt(map, next.x, next.y))) continue;
          seen.add(`${next.x},${next.y}`);
          queue.push(next);
        }
      }
      const xs = tiles.map((t) => t.x);
      const ys = tiles.map((t) => t.y);
      buildings.push({
        x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1,
        tiles, doors: tiles.filter((t) => t.tile === 'D'),
      });
    });
  });
  return buildings;
}

/** Every tile of one kind, in map order. */
export function tilesOf(map: GameMap, kinds: string): { x: number; y: number; tile: string }[] {
  const found: { x: number; y: number; tile: string }[] = [];
  map.rows.forEach((row, y) => [...row].forEach((tile, x) => kinds.includes(tile) && found.push({ x, y, tile })));
  return found;
}

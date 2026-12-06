/** Colours and mood for each area. 0xRRGGBB. The same five areas as the 2D game: town, route, hall, Rest House, shop. */
export interface AreaTheme {
  title: string;
  outdoors: boolean;
  skyTop: number;
  skyBottom: number;
  sun: number;
  ground: number; // grass or floor
  groundAlt: number; // the second checker colour
  path: number;
  tallGrass: number;
  water: number;
  wall: number; // house walls, or the room's walls indoors
  roof: number;
  trim: number;
  mat: number; // doormat
  prop: 'pillar' | 'cabinet' | 'shelf'; // what a P tile is
}

export const THEMES: Record<string, AreaTheme> = {
  town: {
    title: 'Mosswick', outdoors: true, skyTop: 0x6ec0f0, skyBottom: 0xeaf7ff, sun: 0xfff1d0,
    ground: 0x66c453, groundAlt: 0x5bb94a, path: 0xe0c58f, tallGrass: 0x3f9a3c, water: 0x3f8fdb,
    wall: 0xf6ecd0, roof: 0xd8473c, trim: 0x8a5a34, mat: 0xd8473c, prop: 'pillar',
  },
  route: {
    title: 'Fernway Route', outdoors: true, skyTop: 0x5fb6ee, skyBottom: 0xdff3ff, sun: 0xfff4d8,
    ground: 0x55b04a, groundAlt: 0x4aa343, path: 0xd6b97f, tallGrass: 0x2f8f3c, water: 0x3a86d4,
    wall: 0xf6ecd0, roof: 0xd8473c, trim: 0x8a5a34, mat: 0xd8473c, prop: 'pillar',
  },
  hall: {
    title: 'Trial Hall', outdoors: false, skyTop: 0x2b3560, skyBottom: 0x4a5a8c, sun: 0xdbe4ff,
    ground: 0x9ba5c4, groundAlt: 0x8791b2, path: 0x9ba5c4, tallGrass: 0x9ba5c4, water: 0x3f8fdb,
    wall: 0x5b6ca6, roof: 0xd8473c, trim: 0x9aa8d6, mat: 0xd8473c, prop: 'pillar',
  },
  rest: {
    title: 'Rest House', outdoors: false, skyTop: 0xf6c9d6, skyBottom: 0xfdeff3, sun: 0xfff0f0,
    ground: 0xfbe9ee, groundAlt: 0xf6cfda, path: 0xfbe9ee, tallGrass: 0xfbe9ee, water: 0x3f8fdb,
    wall: 0xf4a0b8, roof: 0xd8473c, trim: 0xffffff, mat: 0xe5809c, prop: 'cabinet',
  },
  shop: {
    title: 'Shop', outdoors: false, skyTop: 0xf0d58a, skyBottom: 0xfff2cf, sun: 0xfff1d0,
    ground: 0xb98a56, groundAlt: 0xab7d4a, path: 0xb98a56, tallGrass: 0xb98a56, water: 0x3f8fdb,
    wall: 0xe8c867, roof: 0xd8473c, trim: 0x6e4527, mat: 0x4fae5a, prop: 'shelf',
  },
};

export const themeFor = (mapId: string): AreaTheme => THEMES[mapId] ?? THEMES.town;

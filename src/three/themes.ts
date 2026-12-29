/** Colours and mood for each area, keyed by map id. 0xRRGGBB. */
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
  prop: 'pillar' | 'cabinet' | 'shelf' | 'anvil'; // what a P tile is
  glow?: number; // the light within the water, when it is not water but molten metal
  blades?: [number, number]; // the two tall grass colours, when not meadow green
  leaves?: [number, number]; // lower and upper tree crowns, when not taken from tallGrass and ground
  pines?: boolean; // trees are pointed pines rather than round
  flowers?: number[]; // what is scattered over open ground, when not meadow flowers
  skirt?: number; // what lies beyond an outdoor map's edge, when not forest floor
  roofs?: number[]; // house roofs, in turn, when not the usual four colours
  windows?: [number, number]; // the glass and its glow, when not daylight blue
  smoke?: boolean; // smoke rises from the chimneys
  quarry?: boolean; // rock stands in cut blocks, a wall at the back and low in front, rather than as boulders
}

/** Sea air: sand underfoot, dune grass, and water out past the edge. */
const COAST = {
  outdoors: true, skyTop: 0x6fc4e8, skyBottom: 0xeef8f4, sun: 0xfff2dc, tallGrass: 0x8f9e55, water: 0x2f9fc8,
  mat: 0x2f7fa8, prop: 'pillar' as const, blades: [0x8fa85a, 0xb9bd6c] as [number, number],
  leaves: [0x3f7a4a, 0x5a9a5a] as [number, number], skirt: 0x2a86ae,
};

const REST_HOUSE: AreaTheme = {
  title: 'Rest House', outdoors: false, skyTop: 0xf6c9d6, skyBottom: 0xfdeff3, sun: 0xfff0f0,
  ground: 0xfbe9ee, groundAlt: 0xf6cfda, path: 0xfbe9ee, tallGrass: 0xfbe9ee, water: 0x3f8fdb,
  wall: 0xf4a0b8, roof: 0xd8473c, trim: 0xffffff, mat: 0xe5809c, prop: 'cabinet',
};

const SHOP: AreaTheme = {
  title: 'Shop', outdoors: false, skyTop: 0xf0d58a, skyBottom: 0xfff2cf, sun: 0xfff1d0,
  ground: 0xb98a56, groundAlt: 0xab7d4a, path: 0xb98a56, tallGrass: 0xb98a56, water: 0x3f8fdb,
  wall: 0xe8c867, roof: 0xd8473c, trim: 0x6e4527, mat: 0x4fae5a, prop: 'shelf',
};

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
  rest: REST_HOUSE,
  shop: SHOP,
  marram: {
    ...COAST, title: 'Marram Path', ground: 0xdfcf98, groundAlt: 0xd4c28a, path: 0xc2a870,
    wall: 0xf3f0e6, roof: 0x3d6fcf, trim: 0x8a6a48,
  },
  driftquay: {
    ...COAST, title: 'Driftquay', ground: 0xd9d2bc, groundAlt: 0xcdc6ae, path: 0xb9a888,
    wall: 0xf3f0e6, roof: 0x3d6fcf, trim: 0x3f6f8a,
  },
  driftquayRest: REST_HOUSE,
  driftquayShop: SHOP,
  driftquayHall: {
    title: 'Driftquay Trial Hall', outdoors: false, skyTop: 0x123a52, skyBottom: 0x2a6a84, sun: 0xd8f4ff,
    ground: 0xa9c4c8, groundAlt: 0x94b3b9, path: 0xa9c4c8, tallGrass: 0xa9c4c8, water: 0x2f9fc8,
    wall: 0x2f6f8a, roof: 0x3d6fcf, trim: 0xbfe0e4, mat: 0x2f7fa8, prop: 'pillar',
  },
  climb: { // a high moor: purple heather over olive turf, dark pines, grey stones
    title: 'Heather Climb', outdoors: true, skyTop: 0x8aaee0, skyBottom: 0xf1ebf4, sun: 0xffeed6,
    ground: 0x8f9c58, groundAlt: 0x848f50, path: 0xbfa98a, tallGrass: 0x75507e, water: 0x4a9cc4,
    wall: 0x7b7f8a, roof: 0x5c5f69, trim: 0x6e4527, mat: 0x7a58b8, prop: 'pillar',
    blades: [0x9a58ac, 0xc98ad2], leaves: [0x24563e, 0x33704c], pines: true,
    flowers: [0xb678c4, 0xd9b2de, 0xa8a39a, 0x8d8f96], skirt: 0x7a8850,
  },
  kilnscar: { // an old quarry: dark stone houses with warm windows, on pale stone dust, with cinders and a little heather
    title: 'Kilnscar', outdoors: true, skyTop: 0x8f9cc4, skyBottom: 0xf6dfc8, sun: 0xffe2bc,
    ground: 0xa89c92, groundAlt: 0x9c9087, path: 0xcdb698, tallGrass: 0x75507e, water: 0x3f8fae,
    wall: 0x8a8894, roof: 0x5f6f92, trim: 0x8a5a34, mat: 0xc8562e, prop: 'pillar',
    flowers: [0x5a565c, 0x7b767a, 0xe0803a, 0xb678c4], skirt: 0x958c88,
    roofs: [0xb85c3c, 0x5f6f92, 0x7d6496], windows: [0xffd27a, 0xd8701e], smoke: true, quarry: true,
  },
  kilnscarRest: REST_HOUSE,
  kilnscarShop: SHOP,
  kilnscarHall: { // a foundry: soot-dark flagstones and brick, lit by channels of molten metal
    title: 'Kilnscar Trial Hall', outdoors: false, skyTop: 0x3a1c20, skyBottom: 0x7a4030, sun: 0xffdcb8,
    ground: 0x9a8c88, groundAlt: 0x887a78, path: 0x9a8c88, tallGrass: 0x9a8c88, water: 0xff8a00, glow: 0xb83600,
    wall: 0x7a4a44, roof: 0xb85c3c, trim: 0xc99a6a, mat: 0xc8562e, prop: 'anvil',
  },
};

export const themeFor = (mapId: string): AreaTheme => THEMES[mapId] ?? THEMES.town;

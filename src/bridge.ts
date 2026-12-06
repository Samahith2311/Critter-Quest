import type { Location } from './logic/world';

/**
 * Lets the Phaser screens (title, battle, menus) and the 3D world hand over to each other.
 * app.ts fills these in; screens call them without importing the app.
 */
export const bridge = {
  /** Show the 3D world at a place, with an optional message. */
  enterWorld: (_where: Partial<Location> & { message?: string }): void => undefined,
};

import * as Phaser from 'phaser';
import { PALETTE } from './art/palette';
import { input } from './input';
import { player } from './logic/creature';
import { BattleScene } from './scenes/BattleScene';
import { BootScene } from './scenes/BootScene';
import { EndingScene } from './scenes/EndingScene';
import { EvolveScene } from './scenes/EvolveScene';
import { MenuScene } from './scenes/MenuScene';
import { ShopScene } from './scenes/ShopScene';
import { StarterScene } from './scenes/StarterScene';
import { TitleScene } from './scenes/TitleScene';
import { WorldScene } from './scenes/WorldScene';
import { GAME_HEIGHT, GAME_WIDTH, pixelZoom } from './screen';

/** Starts the game inside #screen. Loaded only when Play is pressed, so the landing page stays small and fast. */
export function startGame(): Phaser.Game {
  const parent = document.getElementById('screen')!;
  const zoom = () => pixelZoom(parent.clientWidth, parent.clientHeight, window.devicePixelRatio);

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: PALETTE[3],
    pixelArt: true,
    banner: false,
    audio: { noAudio: true }, // sound is generated in audio/sound.ts
    scale: { mode: Phaser.Scale.NONE, zoom: zoom() },
    scene: [BootScene, TitleScene, StarterScene, WorldScene, BattleScene, EvolveScene, MenuScene, ShopScene, EndingScene],
    callbacks: {
      postBoot: (booted) => {
        new ResizeObserver(() => booted.scale.setZoom(zoom())).observe(parent);
        booted.events.on(Phaser.Core.Events.POST_STEP, () => input.endFrame());
      },
    },
  });

  // Lets play-test scripts read the game state; removed from production builds.
  if (import.meta.env.DEV) Object.assign(window, { game, player });
  return game;
}

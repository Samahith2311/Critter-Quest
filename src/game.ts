import * as Phaser from 'phaser';
import { PALETTE } from './art/palette';
import { bridge } from './bridge';
import { input } from './input';
import { createCreature, player } from './logic/creature';
import { BootScene } from './scenes/BootScene';
import { EndingScene } from './scenes/EndingScene';
import { MenuScene } from './scenes/MenuScene';
import { ShopScene } from './scenes/ShopScene';
import { StarterScene } from './scenes/StarterScene';
import { TitleScene } from './scenes/TitleScene';
import { WorldBridge } from './scenes/WorldBridge';
import { GAME_HEIGHT, GAME_WIDTH, pixelZoom } from './screen';
import { Overlay } from './three/overlay';
import { Battle3D } from './three/battle3d';
import { Evolve3D } from './three/evolve3d';
import { Gfx } from './three/gfx';
import { World3D } from './three/world3d';

/**
 * Starts the game inside #screen. Loaded only when Play is pressed, so the landing page stays small and fast.
 * The overworld is 3D (Three.js); the other screens are still Phaser until they are rebuilt, and the two take turns.
 */
export function startGame(): Phaser.Game {
  const phaserBox = document.getElementById('phaser')!;
  const worldBox = document.getElementById('world3d')!;
  const zoom = () => pixelZoom(phaserBox.clientWidth, phaserBox.clientHeight, window.devicePixelRatio);

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: phaserBox,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: PALETTE[3],
    pixelArt: true,
    banner: false,
    audio: { noAudio: true }, // sound is generated in audio/sound.ts
    scale: { mode: Phaser.Scale.NONE, zoom: zoom() },
    scene: [BootScene, TitleScene, StarterScene, WorldBridge, MenuScene, ShopScene, EndingScene],
    callbacks: {
      postBoot: (booted) => {
        new ResizeObserver(() => booted.scale.setZoom(zoom())).observe(phaserBox);
        booted.events.on(Phaser.Core.Events.POST_STEP, () => input.endFrame());
      },
    },
  });

  const overlay = new Overlay();
  const gfx = new Gfx(worldBox);
  const uiLayer = document.getElementById('ui')!;

  /** Moves on to the scene a battle or evolution named: the 3D world, or one of the Phaser screens. */
  const goTo = ([scene, data]: [string, object]) => {
    if (scene === 'world') bridge.enterWorld(data);
    else openScreen(scene, data);
  };
  const evolve = new Evolve3D(gfx, uiLayer, { finish: goTo });
  const battle = new Battle3D(gfx, uiLayer, {
    finish: (next, evolutions) => (evolutions.length ? evolve.start(evolutions, next) : goTo(next)),
  });

  const openScreen = (scene: string, data: object) => {
    world.stop();
    overlay.hide();
    overlay.fade(false);
    if (scene === 'battle') {
      phaserBox.hidden = true;
      worldBox.hidden = false;
      battle.start(data as Parameters<Battle3D['start']>[0]);
      return;
    }
    worldBox.hidden = true;
    phaserBox.hidden = false;
    game.loop.wake();
    for (const active of game.scene.getScenes(true)) game.scene.stop(active.scene.key);
    game.scene.start(scene, data);
  };
  const world: World3D = new World3D(gfx, overlay, { openScreen });
  worldBox.hidden = true;

  bridge.enterWorld = (where) => {
    phaserBox.hidden = true;
    worldBox.hidden = false;
    queueMicrotask(() => game.loop.sleep()); // Phaser rests while the 3D world is up
    world.enter(where);
  };

  // Lets play-test scripts read the game state; removed from production builds.
  if (import.meta.env.DEV) Object.assign(window, { game, player, world, createCreature, openScreen, evolve, goTo });
  return game;
}

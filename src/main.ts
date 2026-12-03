import * as Phaser from 'phaser';
import { PALETTE } from './art/palette';
import { unlockAudio } from './audio/sound';
import { bindInput, input } from './input';
import { StartScene } from './scenes/StartScene';
import { TitleScene } from './scenes/TitleScene';
import { GAME_HEIGHT, GAME_WIDTH, pixelZoom } from './screen';

const parent = document.getElementById('screen')!;
const zoom = () => pixelZoom(parent.clientWidth, parent.clientHeight, window.devicePixelRatio);

bindInput();
window.addEventListener('keydown', unlockAudio);
window.addEventListener('pointerup', unlockAudio);

new Phaser.Game({
  type: Phaser.AUTO,
  parent,
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: PALETTE[3],
  pixelArt: true,
  banner: false,
  audio: { noAudio: true }, // sound is generated in audio/sound.ts
  scale: { mode: Phaser.Scale.NONE, zoom: zoom() },
  scene: [TitleScene, StartScene],
  callbacks: {
    postBoot: (game) => {
      new ResizeObserver(() => game.scale.setZoom(zoom())).observe(parent);
      game.events.on(Phaser.Core.Events.POST_STEP, () => input.endFrame());
    },
  },
});

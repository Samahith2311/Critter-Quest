import { unlockAudio } from './audio/sound';
import { paintPixels } from './art/canvas';
import { drawCreature } from './art/creatures';
import { bindFps } from './fps';
import { bindInput } from './input';
import { STARTERS } from './logic/collection';
import { bindTools } from './tools';

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

bindInput();
bindTools();
bindFps();
window.addEventListener('keydown', unlockAudio);
window.addEventListener('pointerup', unlockAudio);
document.addEventListener('gesturestart', (e) => e.preventDefault()); // no pinch zoom on iOS Safari

// The three starters on the landing page, drawn by the same code the game uses.
for (const id of STARTERS) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 48;
  paintPixels(canvas.getContext('2d')!, drawCreature(id, 'front'));
  byId('critters').append(canvas);
}

const play = byId<HTMLButtonElement>('play');
play.focus();
play.addEventListener('click', () => {
  byId('landing').hidden = true;
  byId('stage').hidden = false;
  document.body.classList.add('playing');
  void import('./game').then(({ startGame }) => startGame());
});

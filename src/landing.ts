import { unlockAudio } from './audio/sound';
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
// No long-press menu over the game (on the canvas, the creature pictures or the buttons); the landing page keeps it.
byId('stage').addEventListener('contextmenu', (e) => e.preventDefault());

// The three starters on the landing page: pictures of the 3D models (public/starters/), so no 3D code loads yet.
for (const id of STARTERS) {
  const picture = new Image();
  picture.src = `${import.meta.env.BASE_URL}starters/${id}.png`;
  picture.alt = '';
  byId('critters').append(picture);
}

const play = byId<HTMLButtonElement>('play');
play.focus();
play.addEventListener('click', () => {
  byId('landing').hidden = true;
  byId('stage').hidden = false;
  document.body.classList.add('playing');
  void import('./game').then(({ startGame }) => startGame());
}, { once: true }); // a second click must not start a second game

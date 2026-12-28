import { unlockAudio } from './audio/sound';
import { bindFps } from './fps';
import { bindInput, input } from './input';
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

/** The button already says LOADING… (see index.html). The landing page stays up until the game is here. */
const begin = () => {
  unlockAudio(); // the listeners above miss a press that came before them, and Enter on the button
  void import('./game').then(({ startGame }) => {
    byId('landing').hidden = true;
    byId('stage').hidden = false;
    document.body.classList.add('playing');
    input.clear(); // impatient presses while it loaded must not pick something on the title screen
    startGame();
  }, () => {
    play.textContent = 'COULD NOT LOAD. TRY AGAIN';
    play.removeAttribute('aria-busy');
    play.addEventListener('click', () => location.reload(), { once: true });
  });
};

// Enter presses the button, as it would on any page: the game's own keys (bindInput) would swallow it.
play.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') e.stopPropagation();
});
if (play.getAttribute('aria-busy') === 'true') begin();
else play.addEventListener('click', begin, { once: true }); // a second click must not start a second game

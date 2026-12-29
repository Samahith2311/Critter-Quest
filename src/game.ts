import { createCreature, player } from './logic/creature';
import type { Arrival, Location } from './logic/world';
import { Battle3D, type BattleData } from './three/battle3d';
import { Evolve3D } from './three/evolve3d';
import { Gfx } from './three/gfx';
import { Overlay } from './three/overlay';
import { autoQuality } from './three/quality';
import { EndingScreen } from './three/screens/ending';
import { type Host, Screens } from './three/screens/manager';
import { PauseMenu } from './three/screens/menu';
import { ShopScreen } from './three/screens/shop';
import { TitleScreen } from './three/screens/title';
import { World3D } from './three/world3d';

/** True when the browser can give us a WebGL 2 context, which Three.js needs. */
function webglWorks(): boolean {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}

/**
 * Starts the game inside #screen. Loaded only when Play is pressed, so the landing page stays small and fast.
 * One WebGL canvas is shared by the 3D world, the battle, the evolution scene and the showcase stage behind the HTML
 * screens (title, menus, shop, ending). Exactly one of them draws at a time, apart from the frozen world behind a menu.
 */
export function startGame(): void {
  const worldBox = document.getElementById('world3d')!;
  const uiLayer = document.getElementById('ui')!;
  if (!webglWorks()) {
    const box = document.createElement('div');
    box.className = 'no-webgl';
    box.innerHTML = '<h2>3D graphics are not available</h2><p>This game needs WebGL 2, which this browser has turned off or does not support.</p>'
      + '<p>Try turning on hardware acceleration (graphics acceleration) in the browser settings, updating the browser, or opening the game in a recent Chrome, Edge, Firefox or Safari.</p>';
    uiLayer.append(box);
    return;
  }
  const overlay = new Overlay();
  const gfx = new Gfx(worldBox);

  /** Moves on to the scene a battle or evolution named: the 3D world, or the ending screen. */
  const goTo = ([scene, data]: [string, object]) => {
    if (scene === 'world') host.enterWorld(data);
    else openScreen(scene, data);
  };
  const evolve = new Evolve3D(gfx, uiLayer, { finish: goTo });
  const battle = new Battle3D(gfx, uiLayer, {
    finish: (next, evolutions) => (evolutions.length ? evolve.start(evolutions, next) : goTo(next)),
  });

  function openScreen(scene: string, data: object): void {
    overlay.hide();
    overlay.fade(false);
    switch (scene) {
      case 'battle':
        world.stop();
        battle.start(data as BattleData);
        break;
      case 'menu': // the world stays up behind it, frozen
        screens.show(new PauseMenu(host, data as Location));
        break;
      case 'shop':
        screens.show(new ShopScreen(host, (data as { stock: string[] }).stock));
        break;
      case 'ending':
        world.stop();
        screens.show(new EndingScreen(host, data as Arrival));
        break;
    }
  }

  const world: World3D = new World3D(gfx, overlay, { openScreen, mapLoaded: (map) => battle.prepare(map) });
  const screens = new Screens(gfx, world);
  const host: Host = {
    screens,
    enterWorld: (where) => {
      screens.close();
      world.enter(where);
    },
    resumeWorld: () => {
      screens.close();
      world.resume();
    },
  };
  screens.show(new TitleScreen(host));
  autoQuality(() => overlay.toast('Low graphics, for speed'));

  // Lets play-test scripts read the game state; removed from production builds.
  if (import.meta.env.DEV) Object.assign(window, { player, world, screens, createCreature, openScreen, evolve, goTo });
}

import { playConfirm, playMusic } from '../../audio/sound';
import { player, SPECIES } from '../../logic/creature';
import { QUESTS } from '../../logic/quests';
import { BADGES, isOutdoors, MAPS, TOWNS, type Arrival } from '../../logic/world';
import { GAME_TITLE } from '../../title';
import type { Host } from './manager';
import { button, el, Nav, type Screen } from './ui';

/** Shown once, when the Anvil Badge is won: credits over the party and the hero on the meadow. */
export class EndingScreen implements Screen {
  readonly root = el('div', 's-screen s-ending');
  private readonly nav: Nav;

  /** `from`: where the badge was won, with the celebration that waits there. */
  constructor(host: Host, from: Arrival) {
    host.screens.stage({
      backdrop: 'garden', layout: 'ending', slots: player.party.map((c) => ({ species: c.species })), shift: { x: 0, y: 0.12 },
    });
    const credits = el('div', 's-credits');
    const scroll = el('div', 's-scroll');
    const line = (cls: string, text: string) => scroll.append(el('p', cls, text));
    line('s-big-line', 'You did it!');
    line('s-mid-line', 'The Anvil Badge is yours.');
    const towns = TOWNS.map((town) => town.name);
    line('', `${towns.slice(0, -1).join(', ')} and ${towns.at(-1)} cheer for you.`);
    const routes = Object.keys(MAPS).filter(isOutdoors).length - towns.length;
    const halls = Object.keys(BADGES).length; // each has one leader, who gives one badge
    line('', `${towns.length} towns, ${routes} routes, ${halls} Trial Halls and ${halls} badges`);
    line('s-mid-line', `Caught ${player.caught.length} of ${Object.keys(SPECIES).length} creatures`);
    const rematches = Object.values(MAPS).flatMap((map) => map.npcs ?? []).filter((npc) => npc.keeper?.rematch).length;
    line('', `There are ${rematches} rematches and ${Object.keys(QUESTS).length} side quests to finish. The Way Chart will take you there.`);
    line('', 'Thanks for playing');
    line('s-big-line', GAME_TITLE);
    line('s-small-line', 'All creatures, art, music and words are original.');
    line('s-small-line', 'Built with three.js (MIT licence).');
    credits.append(scroll);
    const keep = button('Keep playing', 's-btn s-big');
    this.root.append(credits, keep);
    this.nav = new Nav({
      onPick: () => {
        playConfirm();
        host.enterWorld(from);
      },
    });
    this.nav.set([keep], 0);
    playMusic('victory');
  }

  update(): void {
    this.nav.poll();
  }
}

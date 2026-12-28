import { playBlip, playConfirm } from '../../audio/sound';
import { player } from '../../logic/creature';
import { isOutdoors, TOWNS, townOf, travelSpot, type Location } from '../../logic/world';
import type { Host } from './manager';
import { button, el, Nav, panel, type Screen } from './ui';

/** The road from its far end back to Mosswick, as it is drawn: top to bottom, or right to left on a short wide screen. */
const ROAD = ['climb', 'driftquay', 'marram', 'route', 'town'];
const ROUTE_NAMES: Record<string, string> = { climb: 'Heather Climb', marram: 'Marram Path', route: 'Fernway' };

/** The Way Chart: where you are on the road, and the visited towns you can travel to from outdoors. */
export class WayChartScreen implements Screen {
  readonly root: HTMLElement;
  private readonly nav: Nav;

  constructor(host: Host, from: Location, back: () => void) {
    host.screens.useWorld();
    const { root, body } = panel('Way Chart', 's-right s-chart-panel');
    this.root = root;
    const outdoors = isOutdoors(from.map);
    const here = townOf(from.map) ?? from.map;
    const star = (place: string) => (place === here ? '★ ' : '');
    const chart = el('div', 's-chart');
    const picks: { button: HTMLButtonElement; town: string }[] = [];
    for (const place of ROAD) {
      const town = TOWNS.find((t) => t.id === place);
      if (!town) chart.append(el('span', 's-road', `${star(place)}${ROUTE_NAMES[place]}`));
      else if (!player.visited.includes(town.id)) chart.append(el('span', 's-town s-unknown', '?'));
      else {
        const b = button(`${star(place)}${town.name}`, 's-btn s-town');
        b.dataset.town = town.id;
        b.disabled = !outdoors;
        chart.append(b);
        if (outdoors) picks.push({ button: b, town: town.id });
      }
    }
    const note = el('p', 's-note', outdoors ? 'Pick a town to travel to its Rest House door.' : 'Step outside to travel.');
    const leave = button('Back', 's-btn s-big');
    body.append(chart, note, leave);
    const items = [...picks.map((p) => p.button), leave];
    this.nav = new Nav({
      onPick: (i) => {
        if (i === picks.length) {
          playBlip();
          back();
        } else {
          playConfirm();
          host.enterWorld(travelSpot(picks[i].town));
        }
      },
      onBack: () => {
        playBlip();
        back();
      },
      // Up or right goes north, down or left goes south and on to Back, whichever way the chart is drawn.
      onArrow: (direction, cursor) => {
        const step = direction === 'up' || direction === 'right' ? -1 : 1;
        this.nav.select(Math.max(0, Math.min(items.length - 1, cursor + step)));
        return true;
      },
    });
    this.nav.set(items, 0);
  }

  update(): void {
    this.nav.poll();
  }
}

import { playBlip } from '../../audio/sound';
import { player } from '../../logic/creature';
import { nextStep, progressText, QUESTS, rewardText } from '../../logic/quests';
import type { Host } from './manager';
import { button, el, Nav, panel, type Screen } from './ui';

/** The side quests taken up: who asked, how far along each is, what to do next and what it pays. */
export class TasksScreen implements Screen {
  readonly root: HTMLElement;
  private readonly nav: Nav;

  constructor(host: Host, back: () => void) {
    host.screens.useWorld();
    const { root, body } = panel('Tasks', 's-right s-tasks-panel');
    this.root = root;
    const list = el('div', 's-list');
    const cards = Object.entries(QUESTS).filter(([id]) => player.quests[id]).map(([id, quest]) => {
      const done = player.quests[id] === 'done';
      const card = el('div', done ? 's-task s-unwon' : 's-task');
      const words = el('div', 's-words');
      words.append(
        el('span', 's-label', quest.title),
        el('span', 's-sub', `${quest.giver} · ${progressText(player, id)}`),
        el('span', 's-sub', nextStep(player, id)),
        el('span', 's-sub', `Reward: ${rewardText(quest.reward)}`),
      );
      card.append(words);
      list.append(card);
      return card;
    });
    if (!cards.length) list.append(el('p', 's-empty', 'No tasks yet. People in Driftquay may need a hand.'));
    const leave = button('Back', 's-btn s-big');
    body.append(list, leave);
    this.nav = new Nav({
      // The cards can be chosen so that the arrows scroll them into view; only Back does anything.
      onPick: (i) => {
        if (i < cards.length) return;
        playBlip();
        back();
      },
      onBack: () => {
        playBlip();
        back();
      },
    });
    this.nav.set([...cards, leave], 0); // from the top, so a short screen opens on the first card
  }

  update(): void {
    this.nav.poll();
  }
}

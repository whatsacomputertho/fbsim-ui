import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { FootballTeam, LeagueSeason, Rng } from '@whatsacomputertho/fbsim-core/web';
import type { LeagueSeasonMatchup, LeagueSeasonWeek } from '@whatsacomputertho/fbsim-core/web';
import { WACTMatchupList } from '../../components/wact-matchup-list.js';
import { WACTMatchupCard } from '../../components/wact-matchup-card.js';
import { WACTCard } from '../../components/wact-card.js';
import { WACTIcon } from '../../components/wact-icon.js';
import { WACTSection } from '../../components/wact-section.js';
import { WACTEmptyState } from '../../components/wact-empty-state.js';

// A four-team season scheduled by fbsim-core, with its first week played.
const rng = Rng.fromSeed(3n);
const league = new LeagueSeason();
league.addTeam(0, FootballTeam.fromOveralls('Bears', 'CHI', 62, 70));
league.addTeam(1, FootballTeam.fromOveralls('Vikings', 'MIN', 68, 60));
league.addTeam(2, FootballTeam.fromOveralls('Packers', 'GB', 70, 58));
league.addTeam(3, FootballTeam.fromOveralls('Lions', 'DET', 66, 64));
league.generateSchedule(
  {
    weeks: 3,
    shift: undefined,
    permute: undefined,
    division_games: undefined,
    conference_games: undefined,
    cross_conference_games: undefined,
  },
  rng,
);
league.simWeek(0, rng);
const weeks = league.weeks as LeagueSeasonWeek[];
const teams = league.teams as Map<number, FootballTeam>;
const played = weeks[0].matchups;
const upcoming = weeks[1].matchups;
league.free();
rng.free();

/** Waits for slot changes, which the DOM reports after the current task. */
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

describe('WACTMatchupList', () => {
  let el: WACTMatchupList;
  let host: HTMLElement | null = null;

  /** A card holding a core matchup and its two teams. */
  const cardFor = (matchup: LeagueSeasonMatchup): WACTMatchupCard => {
    const card = document.createElement('wact-matchup-card') as WACTMatchupCard;
    card.matchup = matchup;
    card.awayTeam = teams.get(matchup.away_team) ?? null;
    card.homeTeam = teams.get(matchup.home_team) ?? null;
    return card;
  };

  const create = async (
    attrs: Record<string, string> = {},
    matchups: LeagueSeasonMatchup[] = played,
    parent: HTMLElement = document.body,
  ): Promise<WACTMatchupList> => {
    el = document.createElement('wact-matchup-list') as WACTMatchupList;
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    for (const matchup of matchups) el.append(cardFor(matchup));
    parent.appendChild(el);
    await el.whenReady();
    await flush();
    return el;
  };

  const part = <T extends HTMLElement = HTMLElement>(id: string): T =>
    el.root.getElementById(id) as T;
  const section = (): WACTSection => part<WACTSection>('section');
  const heading = (): HTMLElement => section().root.getElementById('heading') as HTMLElement;

  beforeAll(() => {
    for (const C of [
      WACTIcon,
      WACTCard,
      WACTSection,
      WACTEmptyState,
      WACTMatchupCard,
      WACTMatchupList,
    ]) {
      if (!customElements.get(C.tagName)) customElements.define(C.tagName, C);
    }
  });

  afterEach(() => {
    el?.remove();
    host?.remove();
    host = null;
  });

  describe('registration', () => {
    it('has the tag name wact-matchup-list', () => {
      expect(WACTMatchupList.tagName).toBe('wact-matchup-list');
    });

    it('resolves whenReady after connecting', async () => {
      await create();
      await expect(el.whenReady()).resolves.toBeUndefined();
    });
  });

  describe('section header', () => {
    it('is a wact-section headed by the label', async () => {
      await create({ label: 'Week 8 — In Progress' });
      expect(section().getAttribute('label')).toBe('Week 8 — In Progress');
      expect(heading().localName).toBe('h2');
      expect(heading().textContent).toBe('Week 8 — In Progress');
    });

    it('has no heading without a label', async () => {
      await create();
      expect(section().hasAttribute('label')).toBe(false);
    });

    it('puts the meta in the section meta slot', async () => {
      await create({ label: 'Matchups', meta: '1 of 2 final' });
      const meta = part('meta');
      expect(meta.getAttribute('slot')).toBe('meta');
      expect(meta.hidden).toBe(false);
      expect(meta.textContent).toBe('1 of 2 final');
    });

    it('leaves the meta slot empty without a meta', async () => {
      await create({ label: 'Matchups' });
      expect(part('meta').hasAttribute('slot')).toBe(false);
      expect(part('meta').hidden).toBe(true);
    });

    it('follows label and meta changes', async () => {
      await create({ label: 'Week 8', meta: '0 of 2 final' });
      el.label = 'Week 9';
      el.meta = '2 of 2 final';
      expect(heading().textContent).toBe('Week 9');
      expect(part('meta').textContent).toBe('2 of 2 final');
    });
  });

  describe('heading level', () => {
    it('defaults to 2', async () => {
      await create({ label: 'Matchups' });
      expect(section().getAttribute('heading-level')).toBe('2');
    });

    it('is one level down inside wact-matchup-groups', async () => {
      host = document.createElement('wact-matchup-groups');
      document.body.appendChild(host);
      await create({ label: 'East' }, played, host);
      expect(section().getAttribute('heading-level')).toBe('3');
      expect(heading().localName).toBe('h3');
    });

    it('uses heading-level when set', async () => {
      await create({ label: 'Matchups', 'heading-level': '4' });
      expect(heading().localName).toBe('h4');
    });
  });

  describe('action', () => {
    it('shows a link with the action label in the section action slot', async () => {
      await create({ label: 'Week 8', 'action-label': 'View week →' });
      const action = part<HTMLAnchorElement>('action');
      expect(action.localName).toBe('a');
      expect(action.getAttribute('slot')).toBe('action');
      expect(action.hidden).toBe(false);
      expect(action.textContent).toBe('View week →');
    });

    it('fires section-action on click and stays on the page', async () => {
      await create({ label: 'Week 8', 'action-label': 'View week →' });
      const events: Event[] = [];
      el.addEventListener('section-action', (e) => events.push(e));
      const click = new MouseEvent('click', { bubbles: true, cancelable: true });
      part('action').dispatchEvent(click);
      expect(events).toHaveLength(1);
      expect(events[0].bubbles).toBe(true);
      expect(events[0].composed).toBe(false);
      expect(click.defaultPrevented).toBe(true);
    });

    it('has no action without an action label', async () => {
      await create({ label: 'Week 8' });
      expect(part('action').hidden).toBe(true);
      expect(part('action').hasAttribute('slot')).toBe(false);
    });
  });

  describe('cards', () => {
    it('lists the cards in order', async () => {
      await create();
      expect(el.cards).toHaveLength(played.length);
      expect(el.cards.map((card) => card.matchup?.away_team)).toEqual(
        played.map((matchup) => matchup.away_team),
      );
    });

    it('is a list of list items, so the count is announced', async () => {
      await create();
      expect(part('cards').getAttribute('role')).toBe('list');
      for (const card of el.cards) expect(card.getAttribute('role')).toBe('listitem');
    });

    it('makes an added card a list item', async () => {
      await create({}, [played[0]]);
      const card = cardFor(played[1]);
      el.append(card);
      await flush();
      expect(card.getAttribute('role')).toBe('listitem');
      expect(el.cards).toHaveLength(2);
    });

    it('ignores children that are not matchup cards', async () => {
      await create({}, [played[0]]);
      el.append(document.createElement('div'));
      await flush();
      expect(el.cards).toHaveLength(1);
    });

    it('passes matchup-open up from its cards', async () => {
      await create();
      const events: Event[] = [];
      el.addEventListener('matchup-open', (e) => events.push(e));
      const target = el.cards[0].root.getElementById('card') as WACTCard;
      (target.root.getElementById('card') as HTMLElement).click();
      expect(events).toHaveLength(1);
      expect(events[0].target).toBe(el.cards[0]);
    });
  });

  describe('stacked', () => {
    it('lays the cards out in columns by default', async () => {
      await create();
      expect(el.stacked).toBe(false);
      expect(part('cards').classList.contains('stacked')).toBe(false);
    });

    it('keeps one card per row with stacked', async () => {
      await create({ stacked: '' });
      expect(el.stacked).toBe(true);
      expect(part('cards').classList.contains('stacked')).toBe(true);
    });

    it('reflects the property and follows changes', async () => {
      await create();
      el.stacked = true;
      expect(el.hasAttribute('stacked')).toBe(true);
      expect(part('cards').classList.contains('stacked')).toBe(true);
      el.stacked = false;
      expect(el.hasAttribute('stacked')).toBe(false);
      expect(part('cards').classList.contains('stacked')).toBe(false);
    });
  });

  describe('preview', () => {
    it('makes every card a preview', async () => {
      await create({ preview: '' }, upcoming);
      for (const card of el.cards) expect(card.preview).toBe(true);
    });

    it('makes a card added later a preview', async () => {
      await create({ preview: '' }, [upcoming[0]]);
      const card = cardFor(upcoming[1]);
      el.append(card);
      await flush();
      expect(card.preview).toBe(true);
    });

    it('restores the cards it made previews when preview is removed', async () => {
      await create({ preview: '' }, upcoming);
      el.preview = false;
      for (const card of el.cards) expect(card.preview).toBe(false);
    });

    it('leaves a card that was a preview on its own alone', async () => {
      await create({}, upcoming);
      el.cards[0].preview = true;
      el.preview = true;
      el.preview = false;
      expect(el.cards[0].preview).toBe(true);
      expect(el.cards[1].preview).toBe(false);
    });
  });

  describe('no games', () => {
    it('shows the empty state instead of the list', async () => {
      await create({ label: 'Week 9' }, []);
      expect(part('cards').hidden).toBe(true);
      expect(part('empty').hidden).toBe(false);
      expect(part('empty').getAttribute('message')).toBe('No games');
    });

    it('uses empty-message', async () => {
      await create({ label: 'Week 9', 'empty-message': 'No games this week' }, []);
      expect(part('empty').getAttribute('message')).toBe('No games this week');
    });

    it('swaps back to the list when a card arrives', async () => {
      await create({}, []);
      el.append(cardFor(played[0]));
      await flush();
      expect(part('cards').hidden).toBe(false);
      expect(part('empty').hidden).toBe(true);
    });
  });

  describe('note', () => {
    it('shows a slotted note under the cards', async () => {
      await create({ label: 'Semifinals', preview: '' }, upcoming);
      const note = document.createElement('span');
      note.slot = 'note';
      note.textContent = 'Winners meet in the Championship.';
      el.append(note);
      await flush();
      expect(part('note').hidden).toBe(false);
      expect(el.cards).toHaveLength(upcoming.length);
    });

    it('takes no space without a note', async () => {
      await create();
      expect(part('note').hidden).toBe(true);
    });
  });
});

import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import {
  FootballTeam,
  LeagueConference,
  LeagueDivision,
  LeagueSeason,
  Rng,
} from '@whatsacomputertho/fbsim-core/web';
import type { LeagueSeasonMatchup, LeagueSeasonWeek } from '@whatsacomputertho/fbsim-core/web';
import { WACTMatchupGroups } from '../../components/wact-matchup-groups.js';
import { WACTMatchupList } from '../../components/wact-matchup-list.js';
import { WACTMatchupCard } from '../../components/wact-matchup-card.js';
import { WACTCard } from '../../components/wact-card.js';
import { WACTIcon } from '../../components/wact-icon.js';
import { WACTSection } from '../../components/wact-section.js';
import { WACTEmptyState } from '../../components/wact-empty-state.js';

// An eight-team season in two conferences, played by fbsim-core, with a conference-bracket
// playoff drawn: each conference's first round is its own list.
const rng = Rng.fromSeed(11n);
const league = new LeagueSeason();
['Bears', 'Lions', 'Packers', 'Vikings', 'Rams', 'Saints', 'Falcons', 'Seahawks'].forEach(
  (name, id) => league.addTeam(id, FootballTeam.fromOveralls(name, name.slice(0, 3), 60 + id, 62)),
);
['East', 'West'].forEach((name, index) => {
  const conference = LeagueConference.withName(name);
  const division = LeagueDivision.withName(name);
  for (let id = index * 4; id < index * 4 + 4; id++) division.addTeam(id);
  conference.addDivision(division);
  league.addConference(conference);
});
league.generateSchedule(
  {
    weeks: 7,
    shift: undefined,
    permute: undefined,
    division_games: undefined,
    conference_games: undefined,
    cross_conference_games: undefined,
  },
  rng,
);
league.simRegularSeason(rng);
league.generatePlayoffs(
  {
    num_playoff_teams: 4,
    use_conference_brackets: true,
    playoff_teams_per_conference: 2,
    division_winners_guaranteed: false,
  },
  rng,
);
const teams = league.teams as Map<number, FootballTeam>;
const conferences = (league.conferences as { name: string }[]).map(({ name }) => name);
const brackets = league.playoffs.conference_brackets as Map<number, LeagueSeasonWeek[]>;
const firstRounds = conferences.map((_, index) => brackets.get(index)?.[0].matchups ?? []);
league.free();
rng.free();

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

describe('WACTMatchupGroups', () => {
  let el: WACTMatchupGroups;

  const cardFor = (matchup: LeagueSeasonMatchup): WACTMatchupCard => {
    const card = document.createElement('wact-matchup-card') as WACTMatchupCard;
    card.matchup = matchup;
    card.awayTeam = teams.get(matchup.away_team) ?? null;
    card.homeTeam = teams.get(matchup.home_team) ?? null;
    return card;
  };

  /** One list per conference, labelled with its name and holding its first-round games. */
  const listFor = (index: number, attrs: Record<string, string> = {}): WACTMatchupList => {
    const list = document.createElement('wact-matchup-list') as WACTMatchupList;
    list.label = `${conferences[index]} Conference`;
    for (const [name, value] of Object.entries(attrs)) list.setAttribute(name, value);
    for (const matchup of firstRounds[index]) list.append(cardFor(matchup));
    return list;
  };

  const create = async (
    attrs: Record<string, string> = {},
    lists: WACTMatchupList[] = conferences.map((_, index) => listFor(index)),
  ): Promise<WACTMatchupGroups> => {
    el = document.createElement('wact-matchup-groups') as WACTMatchupGroups;
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    el.append(...lists);
    document.body.appendChild(el);
    await el.whenReady();
    await flush();
    return el;
  };

  const part = <T extends HTMLElement = HTMLElement>(id: string): T =>
    el.root.getElementById(id) as T;
  const section = (): WACTSection => part<WACTSection>('section');
  const headingOf = (host: WACTSection): HTMLElement =>
    host.root.getElementById('heading') as HTMLElement;
  const listHeading = (list: WACTMatchupList): HTMLElement =>
    headingOf(list.root.getElementById('section') as WACTSection);

  beforeAll(() => {
    for (const C of [
      WACTIcon,
      WACTCard,
      WACTSection,
      WACTEmptyState,
      WACTMatchupCard,
      WACTMatchupList,
      WACTMatchupGroups,
    ]) {
      if (!customElements.get(C.tagName)) customElements.define(C.tagName, C);
    }
  });

  afterEach(() => {
    el?.remove();
  });

  describe('registration', () => {
    it('has the tag name wact-matchup-groups', () => {
      expect(WACTMatchupGroups.tagName).toBe('wact-matchup-groups');
    });

    it('resolves whenReady after connecting', async () => {
      await create();
      await expect(el.whenReady()).resolves.toBeUndefined();
    });
  });

  describe('section header', () => {
    it('is a wact-section headed by the label, with the meta', async () => {
      await create({ label: 'Conference Finals', meta: '1 of 2 final' });
      expect(headingOf(section()).localName).toBe('h2');
      expect(headingOf(section()).textContent).toBe('Conference Finals');
      expect(part('meta').getAttribute('slot')).toBe('meta');
      expect(part('meta').textContent).toBe('1 of 2 final');
    });

    it('leaves the meta and action slots empty when not set', async () => {
      await create({ label: 'Conference Finals' });
      expect(part('meta').hasAttribute('slot')).toBe(false);
      expect(part('action').hasAttribute('slot')).toBe(false);
    });

    it('follows label and meta changes', async () => {
      await create({ label: 'First Round', meta: '0 of 2 final' });
      el.label = 'Conference Finals';
      el.meta = '2 of 2 final';
      expect(headingOf(section()).textContent).toBe('Conference Finals');
      expect(part('meta').textContent).toBe('2 of 2 final');
    });
  });

  describe('action', () => {
    it('shows a link on the outer heading and fires section-action', async () => {
      await create({ label: 'Conference Finals', 'action-label': 'View full bracket →' });
      const action = part<HTMLAnchorElement>('action');
      expect(action.getAttribute('slot')).toBe('action');
      expect(action.textContent).toBe('View full bracket →');
      const events: Event[] = [];
      el.addEventListener('section-action', (e) => events.push(e));
      const click = new MouseEvent('click', { bubbles: true, cancelable: true });
      action.dispatchEvent(click);
      expect(events).toHaveLength(1);
      expect(events[0].target).toBe(el);
      expect(events[0].composed).toBe(false);
      expect(click.defaultPrevented).toBe(true);
    });

    it('leaves the lists without an action', async () => {
      await create({ label: 'Conference Finals', 'action-label': 'View full bracket →' });
      for (const list of el.lists) expect(list.actionLabel).toBe('');
    });
  });

  describe('lists', () => {
    it('holds one list per conference, in order', async () => {
      await create();
      expect(el.lists.map((list) => list.label)).toEqual(
        conferences.map((name) => `${name} Conference`),
      );
    });

    it('ignores children that are not matchup lists', async () => {
      await create();
      el.append(document.createElement('div'));
      await flush();
      expect(el.lists).toHaveLength(conferences.length);
    });

    it('lets each list keep its own list of cards', async () => {
      await create();
      for (const [index, list] of el.lists.entries()) {
        expect(list.cards).toHaveLength(firstRounds[index].length);
        expect(list.root.getElementById('cards')?.getAttribute('role')).toBe('list');
      }
    });

    it('keeps a conference with no game this round listed, with its empty state', async () => {
      const west = document.createElement('wact-matchup-list') as WACTMatchupList;
      west.label = 'West Conference';
      west.emptyMessage = 'No game this round: both teams have byes';
      await create({ label: 'Conference Semifinals' }, [listFor(0), west]);
      expect(el.lists).toHaveLength(2);
      const empty = west.root.getElementById('empty') as HTMLElement;
      expect(empty.hidden).toBe(false);
      expect(empty.getAttribute('message')).toBe('No game this round: both teams have byes');
    });

    it('passes matchup-open up from the cards', async () => {
      await create();
      const events: Event[] = [];
      el.addEventListener('matchup-open', (e) => events.push(e));
      const card = el.lists[1].cards[0];
      const inner = card.root.getElementById('card') as WACTCard;
      (inner.root.getElementById('card') as HTMLElement).click();
      expect(events).toHaveLength(1);
      expect(events[0].target).toBe(card);
    });

    it('leaves each list in charge of its previews', async () => {
      await create({ label: 'First Round' }, [
        listFor(0, { preview: '' }),
        listFor(1, { preview: '' }),
      ]);
      for (const list of el.lists) {
        for (const card of list.cards) expect(card.preview).toBe(true);
      }
    });
  });

  describe('stacked', () => {
    it('lays the lists out in columns by default', async () => {
      await create();
      expect(el.stacked).toBe(false);
      expect(part('groups').classList.contains('stacked')).toBe(false);
    });

    it('keeps one list per row with stacked, and follows changes', async () => {
      await create({ stacked: '' });
      expect(part('groups').classList.contains('stacked')).toBe(true);
      el.stacked = false;
      expect(el.hasAttribute('stacked')).toBe(false);
      expect(part('groups').classList.contains('stacked')).toBe(false);
    });
  });

  describe('heading levels', () => {
    it('puts each list heading one level below its own', async () => {
      await create({ label: 'Conference Finals' });
      for (const list of el.lists) {
        expect(list.getAttribute('heading-level')).toBe('3');
        expect(listHeading(list).localName).toBe('h3');
      }
    });

    it('follows its own heading level', async () => {
      await create({ label: 'Conference Finals', 'heading-level': '3' });
      expect(headingOf(section()).localName).toBe('h3');
      for (const list of el.lists) expect(listHeading(list).localName).toBe('h4');
      el.headingLevel = 2;
      for (const list of el.lists) expect(listHeading(list).localName).toBe('h3');
    });

    it('sets the level of a list added later', async () => {
      await create({ label: 'Conference Finals', 'heading-level': '4' });
      const list = listFor(0);
      el.append(list);
      await flush();
      expect(list.getAttribute('heading-level')).toBe('5');
    });

    it('stops at h5 so its lists can still go one level down', async () => {
      await create({ label: 'Conference Finals', 'heading-level': '9' });
      expect(el.headingLevel).toBe(5);
      for (const list of el.lists) expect(listHeading(list).localName).toBe('h6');
    });

    it('falls back to 2 for a level that is not a number', async () => {
      await create({ label: 'Conference Finals', 'heading-level': 'top' });
      expect(el.headingLevel).toBe(2);
    });
  });
});

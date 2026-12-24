import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import '../../register.js';
import type { WACTSeasonDashboardView } from '../../views/wact-season-dashboard-view.js';
import type { WACTTeamList } from '../../components/wact-team-list.js';
import type { WACTStandingsTable } from '../../components/wact-standings-table.js';
import type { WACTMatchupCard } from '../../components/wact-matchup-card.js';
import { conferencesFixture, playoffsFixture, teamsFixture } from '../fixtures/league.js';

// The season dashboard as the page drives it, in each phase, on seasons made by fbsim-core.
const conferences = conferencesFixture();
const teams = teamsFixture();
const playoffs = playoffsFixture();
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('WACTSeasonDashboardView', () => {
  let el: WACTSeasonDashboardView;

  const part = <T extends Element = HTMLElement>(id: string): T =>
    el.root.getElementById(`season-dashboard-view__${id}`) as unknown as T;
  const routes: string[] = [];
  const onNavigate = (e: Event): void => {
    routes.push((e as CustomEvent<{ route: string }>).detail.route);
  };
  const shown = (): string[] =>
    ['pre-season', 'regular-season', 'playoffs', 'complete'].filter((name) => !part(name).hidden);

  beforeEach(async () => {
    routes.length = 0;
    document.addEventListener('breadcrumb-navigate', onNavigate);
    el = document.createElement('wact-season-dashboard-view') as WACTSeasonDashboardView;
    el.setAttribute('year', '2025');
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    document.removeEventListener('breadcrumb-navigate', onNavigate);
    el.remove();
  });

  describe('pre-season', () => {
    beforeEach(() => el.setAttribute('phase', 'pre-season'));

    const showTeams = async (): Promise<void> => {
      el.weeks = teams.preSeason.weeks;
      el.teams = teams.teams;
      el.conferences = teams.conferences;
      el.standings = teams.preSeason.standings;
      await flush();
    };

    it('shows placeholders, busy, until the standings are set too', async () => {
      el.weeks = teams.preSeason.weeks;
      el.teams = teams.teams;
      el.conferences = teams.conferences;
      await flush();
      expect(part('body').getAttribute('aria-busy')).toBe('true');
      expect(shown()).toEqual([]);
    });

    it('shows the teams with where they sit, and the schedule to generate', async () => {
      await showTeams();
      expect(shown()).toEqual(['pre-season']);
      const header = part('header');
      expect(header.getAttribute('heading')).toBe('2025 Season');
      expect(header.getAttribute('subheading')).toBe('Pre-Season · No schedule generated');
      expect(part('actions').hidden).toBe(true);
      const list = part<WACTTeamList>('teams');
      expect(list.getAttribute('layout')).toBe('grid');
      expect(list.getAttribute('limit')).toBe('4');
      expect(list.teams?.map((team) => [team.team?.name, team.supporting])).toEqual([
        ['Packers', 'East Conference'],
        ['Vikings', 'West Conference'],
        ['Lions', 'West Conference'],
        ['Bears', 'East Conference'],
      ]);
      expect(part('teams-meta').textContent).toBe('2 Conferences');
      expect(part('schedule').getAttribute('message')).toBe('No schedule yet');
      expect(part('generate').hasAttribute('disabled')).toBe(false);
    });

    it('says a copied season was copied', async () => {
      el.copiedFrom = 2024;
      await showTeams();
      expect(part('header').getAttribute('subheading')).toBe('Pre-Season · Copied from 2024');
      expect(part('schedule').getAttribute('message')).toBe(
        'Schedule and playoff settings copied from 2024',
      );
    });

    it('blocks the schedule while a team is in no division', async () => {
      el.weeks = conferences.preSeason.weeks;
      el.teams = conferences.teams;
      el.conferences = conferences.preSeason.conferences;
      el.standings = conferences.preSeason.standings;
      await flush();
      expect(part('teams-meta').textContent).toBe('1 Unassigned');
      const generate = part('generate');
      expect(generate.hasAttribute('disabled')).toBe(true);
      expect(generate.getAttribute('description')).toBe('Falcons needs a conference first.');
      expect(part('schedule').getAttribute('message')).toBe('Falcons needs a conference first.');
    });

    it('opens the teams, a new team and the schedule form', async () => {
      await showTeams();
      part('all-teams').click();
      part('add-team').click();
      part('generate').click();
      part('teams').dispatchEvent(
        new CustomEvent('team-open', { bubbles: true, detail: { id: 3 } }),
      );
      expect(routes).toEqual([
        '/league/seasons/2025/teams',
        '/league/seasons/2025/teams/new',
        '/league/seasons/2025/schedule/new',
        '/league/seasons/2025/teams/3',
      ]);
    });

    it('offers to add teams when the season has none', async () => {
      el.weeks = [];
      el.teams = new Map();
      el.conferences = [];
      el.standings = [];
      await flush();
      expect(part<WACTTeamList>('teams').teams).toEqual([]);
      expect(part('all-teams').hidden).toBe(true);
      expect(part('generate').getAttribute('description')).toBe(
        'A schedule needs at least 4 teams; the season has 0.',
      );
    });
  });

  describe('regular season', () => {
    it("shows the current week's games beside the top of each conference", async () => {
      el.weeks = teams.regularSeason.weeks;
      el.teams = teams.teams;
      el.conferences = teams.conferences;
      el.standings = teams.regularSeason.standings;
      await flush();
      expect(shown()).toEqual(['regular-season']);
      expect(part('header').getAttribute('subheading')).toBe(
        'Regular Season · Week 4 of 5 — In Progress',
      );
      expect(part('actions').hidden).toBe(false);
      const week = part('week');
      expect(week.getAttribute('label')).toBe('Week 4');
      expect(week.getAttribute('meta')).toBe('In Progress · 1 of 2 final');
      const table = part<WACTStandingsTable>('standings');
      expect(table.getAttribute('columns')).toBe('compact');
      expect(table.getAttribute('grouping')).toBe('conference');
      expect(table.getAttribute('limit')).toBe('2');

      const card = week.querySelector('wact-matchup-card') as WACTMatchupCard;
      card.dispatchEvent(new CustomEvent('matchup-open', { bubbles: true }));
      part('schedule-link').click();
      expect(routes).toEqual([
        '/league/seasons/2025/weeks/4/matchups/0',
        '/league/seasons/2025/schedule',
      ]);
    });
  });

  describe('playoffs', () => {
    const showPlayoffs = async (season: typeof playoffs.combined): Promise<void> => {
      el.setAttribute('phase', 'playoffs');
      el.weeks = season.weeks;
      el.teams = season.teams;
      el.conferences = season.conferences;
      el.standings = [];
      el.playoffs = season.started;
      el.picture = season.picture;
      await flush();
    };

    it('waits for the playoffs and their picture', async () => {
      el.setAttribute('phase', 'playoffs');
      el.weeks = playoffs.combined.weeks;
      el.teams = playoffs.combined.teams;
      el.conferences = [];
      el.standings = [];
      el.playoffs = playoffs.combined.started;
      await flush();
      expect(part('body').getAttribute('aria-busy')).toBe('true');
    });

    it("shows the round's games beside the seeding", async () => {
      await showPlayoffs(playoffs.combined);
      expect(shown()).toEqual(['playoffs']);
      expect(part('header').getAttribute('subheading')).toBe('Playoffs · Semifinals — In Progress');
      const list = part('round').firstElementChild as HTMLElement;
      expect(list.localName).toBe('wact-matchup-list');
      expect(list.getAttribute('label')).toBe('Semifinals');
      expect(list.getAttribute('meta')).toBe('1 of 2 final');
      expect(part('picture').getAttribute('columns')).toBe('playoffs');
      const card = list.querySelector('wact-matchup-card') as WACTMatchupCard;
      card.dispatchEvent(new CustomEvent('matchup-open', { bubbles: true }));
      part('bracket-link').click();
      expect(routes).toEqual([
        '/league/seasons/2025/playoffs/rounds/1/matchups/0',
        '/league/seasons/2025/playoffs/bracket',
      ]);
    });

    it('shows one list per conference with conference brackets', async () => {
      await showPlayoffs(playoffs.conferences);
      const groups = part('round').firstElementChild as HTMLElement;
      expect(groups.localName).toBe('wact-matchup-groups');
      expect(groups.getAttribute('label')).toBe('Conference Finals');
      expect(
        Array.from(groups.querySelectorAll('wact-matchup-list')).map((list) =>
          list.getAttribute('label'),
        ),
      ).toEqual(['East Conference', 'West Conference']);
    });
  });

  describe('complete', () => {
    const showComplete = async (season: typeof playoffs.combined): Promise<void> => {
      el.setAttribute('phase', 'complete');
      el.weeks = season.weeks;
      el.teams = season.teams;
      el.conferences = season.conferences;
      el.standings = [];
      el.playoffs = season.complete;
      await flush();
    };

    it("shows fbsim-core's champion, the final standings and each round's results", async () => {
      await showComplete(playoffs.combined);
      expect(shown()).toEqual(['complete']);
      expect(part('header').getAttribute('subheading')).toBe('Season Complete');
      const champion = part('champion');
      expect(champion.getAttribute('name')).toBe(
        playoffs.combined.teams.get(playoffs.combined.champion)?.name,
      );
      expect(champion.getAttribute('meta')).toBe('2025 Champion');
      expect(part('final-standings').hasAttribute('limit')).toBe(false);
      const groups = Array.from(part('results').querySelectorAll('wact-list-group'));
      expect(groups.map((group) => group.getAttribute('label'))).toEqual([
        'Semifinals',
        'Championship',
      ]);
      const final = groups[1].querySelector('wact-list-item') as HTMLElement;
      expect(final.textContent).toMatch(
        new RegExp(`^${playoffs.combined.teams.get(playoffs.combined.champion)?.name} def\\. `),
      );
      final.dispatchEvent(new CustomEvent('item-activate', { bubbles: true }));
      expect(routes).toEqual(['/league/seasons/2025/playoffs/rounds/2/matchups/0']);
    });

    it('lists each conference round, then the winners bracket', async () => {
      await showComplete(playoffs.conferences);
      const labels = Array.from(part('results').querySelectorAll('wact-list-group')).map((group) =>
        group.getAttribute('label'),
      );
      // Two teams from each conference: one round in each, then the winners bracket.
      expect(labels).toEqual([
        'East · Conference Final',
        'West · Conference Final',
        'Winners Bracket',
      ]);
      expect(part('actions').hidden).toBe(false);
    });
  });
});

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import '../../register.js';
import type { WACTStandingsView } from '../../views/wact-standings-view.js';
import type { WACTStandingsTable } from '../../components/wact-standings-table.js';
import type { WACTTabs } from '../../components/wact-tabs.js';
import type { ConferenceData } from '../../components/core-stand-ins.js';
import type { Standings } from '../../views/season-teams.js';
import type { SeasonTeam } from '../../views/season-view.js';
import type { LeagueSeasonWeek } from '@whatsacomputertho/fbsim-core/web';
import { conferencesFixture, teamsFixture } from '../fixtures/league.js';

// The standings view as the page drives it, on seasons made by fbsim-core: one with a
// conference of two divisions, one with two conferences of one division each.
const divisions = conferencesFixture();
const plain = teamsFixture();
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('WACTStandingsView', () => {
  let el: WACTStandingsView;

  const part = <T extends Element = HTMLElement>(id: string): T =>
    el.root.getElementById(`standings-view__${id}`) as unknown as T;
  const routes: string[] = [];
  const onNavigate = (e: Event): void => {
    routes.push((e as CustomEvent<{ route: string }>).detail.route);
  };

  const show = async (season: {
    weeks: LeagueSeasonWeek[];
    teams: Map<number, SeasonTeam>;
    conferences: ConferenceData[];
    standings: Standings;
  }): Promise<void> => {
    el.weeks = season.weeks;
    el.teams = season.teams;
    el.conferences = season.conferences;
    el.standings = season.standings;
    await flush();
  };
  const withDivisions = (): Promise<void> =>
    show({ ...divisions.regularSeason, teams: new Map([...divisions.teams].slice(0, 6)) });

  beforeEach(async () => {
    routes.length = 0;
    document.addEventListener('breadcrumb-navigate', onNavigate);
    el = document.createElement('wact-standings-view') as WACTStandingsView;
    el.setAttribute('year', '2025');
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    document.removeEventListener('breadcrumb-navigate', onNavigate);
    el.remove();
  });

  it('shows placeholders, busy, until the standings are set too', async () => {
    el.weeks = plain.regularSeason.weeks;
    el.teams = plain.teams;
    el.conferences = plain.conferences;
    await flush();
    expect(part('body').getAttribute('aria-busy')).toBe('true');
    expect(part('content').hidden).toBe(true);
  });

  it('shows one league table for a season without conferences', async () => {
    await show({ ...plain.regularSeason, teams: plain.teams, conferences: [] });
    expect(part('header').getAttribute('subheading')).toBe(
      '2025 Season · Regular Season · Week 4 of 5',
    );
    expect(part('league').hidden).toBe(false);
    expect(part('table').hidden).toBe(true);
    expect(part('grouping').hidden).toBe(true);
    const table = part<WACTStandingsTable>('league-table');
    expect(table.getAttribute('columns')).toBe('full');
    expect(el.grouping).toBe('league');
  });

  it('shows a table per conference, without tabs when no conference has divisions', async () => {
    await show({ ...plain.regularSeason, teams: plain.teams, conferences: plain.conferences });
    expect(part('header').getAttribute('subheading')).toContain('2 Conferences · 2025 Season');
    expect(part('league').hidden).toBe(true);
    const table = part<WACTStandingsTable>('table');
    expect(table.hidden).toBe(false);
    expect(table.getAttribute('grouping')).toBe('conference');
    expect(part('grouping').hidden).toBe(true);
  });

  it('regroups by division from the tabs when a conference shows divisions', async () => {
    await withDivisions();
    const tabs = part<WACTTabs>('grouping');
    expect(tabs.hidden).toBe(false);
    expect(tabs.selected).toBe('conference');
    tabs.dispatchEvent(
      new CustomEvent('tab-change', { bubbles: true, detail: { value: 'division' } }),
    );
    await flush();
    expect(el.getAttribute('grouping')).toBe('division');
    expect(part('table').getAttribute('grouping')).toBe('division');
    expect(tabs.selected).toBe('division');
  });

  it('opens a team and the playoff picture', async () => {
    await withDivisions();
    part('table').dispatchEvent(new CustomEvent('team-open', { bubbles: true, detail: { id: 2 } }));
    part('picture').click();
    expect(routes).toEqual([
      '/league/seasons/2025/teams/2',
      '/league/seasons/2025/playoffs/picture',
    ]);
  });

  it('has the season actions menu', async () => {
    await withDivisions();
    expect(part('actions').hidden).toBe(false);
  });
});

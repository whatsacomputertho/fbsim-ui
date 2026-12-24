import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import '../../register.js';
import type { WACTSeasonTeamsView } from '../../components/league/wact-season-teams-view.js';
import type { WACTTeamList } from '../../components/wact-team-list.js';
import type { ConferenceData } from '../../components/core-stand-ins.js';
import { teamsFixture } from '../fixtures/league.js';

// The season teams view as the page drives it, on a season of two conferences made by fbsim-core.
const fixture = teamsFixture();
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('WACTSeasonTeamsView', () => {
  let el: WACTSeasonTeamsView;

  const part = <T extends Element = HTMLElement>(id: string): T =>
    el.root.getElementById(`season-teams-view__${id}`) as unknown as T;
  const list = (): WACTTeamList => part<WACTTeamList>('list');
  const routes: string[] = [];
  const onNavigate = (e: Event): void => {
    routes.push((e as CustomEvent<{ route: string }>).detail.route);
  };

  const show = async (
    season: 'pre' | 'regular',
    conferences: ConferenceData[] = fixture.conferences,
  ): Promise<void> => {
    const data = season === 'pre' ? fixture.preSeason : fixture.regularSeason;
    el.weeks = data.weeks;
    el.teams = fixture.teams;
    el.conferences = conferences;
    el.standings = data.standings;
    await flush();
  };

  const fire = (type: string, detail?: unknown): void => {
    list().dispatchEvent(new CustomEvent(type, { bubbles: true, detail }));
  };

  beforeEach(async () => {
    routes.length = 0;
    document.addEventListener('breadcrumb-navigate', onNavigate);
    el = document.createElement('wact-season-teams-view') as WACTSeasonTeamsView;
    el.setAttribute('year', String(fixture.year));
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    document.removeEventListener('breadcrumb-navigate', onNavigate);
    el.remove();
  });

  it('shows placeholders, busy, until the conferences and standings are set too', async () => {
    el.weeks = fixture.preSeason.weeks;
    el.teams = fixture.teams;
    await flush();
    expect(part('body').getAttribute('aria-busy')).toBe('true');
    expect(part('skeleton').hidden).toBe(false);
    expect(part('section').hidden).toBe(true);
    el.conferences = fixture.conferences;
    el.standings = fixture.preSeason.standings;
    await flush();
    expect(part('body').getAttribute('aria-busy')).toBe('false');
    expect(part('section').hidden).toBe(false);
  });

  it('lists the pre-season teams by conference, with the editing buttons', async () => {
    await show('pre');
    const header = part('header');
    expect(header.getAttribute('heading')).toBe('2025 Season');
    expect(header.getAttribute('subheading')).toBe('Pre-Season');
    const groups = list().groups ?? [];
    expect(groups.map((g) => g.label)).toEqual(['East Conference', 'West Conference']);
    expect(groups[0].teams.map((t) => t.team?.name)).toEqual(['Packers', 'Bears']);
    expect(groups[1].teams.map((t) => t.team?.name)).toEqual(['Vikings', 'Lions']);
    expect(groups[0].teams[0].record).toEqual({ wins: 0, losses: 0, ties: 0 });
    expect(groups[0].teams[0].mark?.color).toBe('#203731');
    expect(list().groupEditable).toBe(true);
    expect(list().ranked).toBe(false);
    expect(list().getAttribute('group-action-label')).toBe('+ Add Team');
    expect(list().getAttribute('footer-action-label')).toBe('+ Add Conference');
    expect(part('standings').hidden).toBe(true);
  });

  it('puts every team in the Default Conference before there are conferences', async () => {
    await show('pre', []);
    const groups = list().groups ?? [];
    expect(groups).toHaveLength(1);
    expect(groups[0].label).toBe('Default Conference');
    expect(groups[0].teams).toHaveLength(4);
    expect(list().getAttribute('group-empty-message')).toBe('No teams added yet');
  });

  it('lists teams outside every division last, under Unassigned, without buttons', async () => {
    const conferences: ConferenceData[] = [
      { name: 'East', divisions: [{ name: 'North', teams: [0, 3] }] },
    ];
    await show('pre', conferences);
    const groups = list().groups ?? [];
    expect(groups.map((g) => g.label)).toEqual(['East Conference', 'Unassigned']);
    expect(groups[1].actions).toBe(false);
    expect(groups[1].teams.map((t) => t.id)).toEqual([1, 2]);
    expect(list().getAttribute('group-empty-message')).toMatch(/^No teams yet/);
  });

  it('ranks the teams in the standings order during the season', async () => {
    await show('regular');
    expect(part('header').getAttribute('subheading')).toBe('Regular Season · Week 4 of 5');
    const groups = list().groups ?? [];
    expect(groups[0].teams.map((t) => t.team?.name)).toEqual(['Packers', 'Bears']);
    expect(groups[1].teams.map((t) => t.team?.name)).toEqual(['Lions', 'Vikings']);
    expect(groups[0].teams[0].record).toEqual({ wins: 3, losses: 1, ties: 0 });
    expect(list().ranked).toBe(true);
    expect(list().groupEditable).toBe(false);
    expect(list().hasAttribute('group-action-label')).toBe(false);
    expect(list().hasAttribute('footer-action-label')).toBe(false);
    expect(part('standings').hidden).toBe(false);
  });

  it('routes a team, View standings, and the pre-season buttons', async () => {
    await show('regular');
    fire('team-open', { id: 3 });
    part('standings').click();
    await show('pre');
    fire('group-action', { groupId: '1' });
    fire('group-edit', { groupId: '0' });
    fire('footer-action');
    await show('pre', []);
    fire('group-action', { groupId: 'default' });
    expect(routes).toEqual([
      '/league/seasons/2025/teams/3',
      '/league/seasons/2025/standings',
      '/league/seasons/2025/teams/new?conference=1',
      '/league/seasons/2025/conferences/0/edit',
      '/league/seasons/2025/conferences/new',
      '/league/seasons/2025/teams/new',
    ]);
  });

  it('keeps the season actions menu, with the regular season items', async () => {
    await show('regular');
    const menu = part('actions');
    expect(menu.hidden).toBe(false);
    const labels = [...menu.querySelectorAll('wact-menu-item')].map((i) => i.textContent);
    expect(labels).toContain('Simulate Week 4…');
  });
});

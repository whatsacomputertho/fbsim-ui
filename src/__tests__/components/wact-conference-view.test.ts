import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import '../../register.js';
import type { WACTConferenceView } from '../../views/wact-conference-view.js';
import type { WACTTeamList } from '../../components/wact-team-list.js';
import { conferencesFixture } from '../fixtures/league.js';

// The conference view as the page drives it, on seasons made by fbsim-core: East has a North
// and a South division, West one division.
const fixture = conferencesFixture();
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('WACTConferenceView', () => {
  let el: WACTConferenceView;

  const part = <T extends Element = HTMLElement>(id: string): T =>
    el.root.getElementById(`conference-view__${id}`) as unknown as T;
  const list = (): WACTTeamList => part<WACTTeamList>('list');
  const routes: string[] = [];
  const onNavigate = (e: Event): void => {
    routes.push((e as CustomEvent<{ route: string }>).detail.route);
  };

  const show = async (season = fixture.preSeason, conference = 0): Promise<void> => {
    el.conference = conference;
    el.weeks = season.weeks;
    el.teams = fixture.teams;
    el.conferences = season.conferences;
    el.standings = season.standings;
    await flush();
  };

  beforeEach(async () => {
    routes.length = 0;
    document.addEventListener('breadcrumb-navigate', onNavigate);
    el = document.createElement('wact-conference-view') as WACTConferenceView;
    el.setAttribute('year', String(fixture.year));
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    document.removeEventListener('breadcrumb-navigate', onNavigate);
    el.remove();
  });

  it('shows placeholders, busy, until the standings are set too', async () => {
    el.weeks = fixture.preSeason.weeks;
    el.teams = fixture.teams;
    el.conferences = fixture.preSeason.conferences;
    await flush();
    expect(part('body').getAttribute('aria-busy')).toBe('true');
    expect(list().hidden).toBe(true);
  });

  describe('pre-season', () => {
    beforeEach(() => el.setAttribute('phase', 'pre-season'));

    it('groups the teams by division, with the conference in the header', async () => {
      await show();
      const header = part('header');
      expect(header.getAttribute('heading')).toBe('East Conference');
      expect(header.getAttribute('subheading')).toBe(
        '2 Divisions · 4 Teams · 2025 Season · Pre-Season',
      );
      expect(part('crumb-conferences').getAttribute('href')).toBe('/league/seasons/2025/teams');
      expect(part('crumb-conference').textContent).toBe('East');
      expect(
        (list().groups ?? []).map((group) => [
          group.label,
          group.teams.map((team) => team.team?.name),
        ]),
      ).toEqual([
        ['North Division', ['Bears', 'Vikings']],
        ['South Division', ['Lions', 'Packers']],
      ]);
      expect(list().ranked).toBe(false);
      expect(list().getAttribute('group-action-label')).toBe('+ Assign Team');
      expect(list().getAttribute('footer-action-label')).toBe('+ Add Division');
      expect(part('standings').hidden).toBe(true);
    });

    it('shows a conference of one division as one group of teams', async () => {
      await show(fixture.preSeason, 1);
      expect(part('header').getAttribute('subheading')).toBe('2 Teams · 2025 Season · Pre-Season');
      expect((list().groups ?? []).map((group) => group.label)).toEqual(['Teams']);
    });

    it('opens the form, a division to assign to and a team', async () => {
      await show();
      const edit = part('edit');
      expect(edit.hidden).toBe(false);
      expect(edit.getAttribute('tooltip')).toBe('Edit East Conference');
      edit.click();
      list().dispatchEvent(
        new CustomEvent('group-action', { bubbles: true, detail: { groupId: '1' } }),
      );
      list().dispatchEvent(new CustomEvent('footer-action', { bubbles: true }));
      list().dispatchEvent(new CustomEvent('team-open', { bubbles: true, detail: { id: 2 } }));
      expect(routes).toEqual([
        '/league/seasons/2025/conferences/0/edit',
        '/league/seasons/2025/conferences/0/divisions/1/assign',
        '/league/seasons/2025/conferences/0/edit?add-division',
        '/league/seasons/2025/teams/2',
      ]);
    });
  });

  describe('regular season', () => {
    it('ranks each division in the standings, with the full standings link', async () => {
      await show(fixture.regularSeason);
      expect(part('header').getAttribute('subheading')).toBe(
        '2 Divisions · 4 Teams · 2025 Season · Regular Season · Week 4 of 4',
      );
      expect(list().ranked).toBe(true);
      expect(list().hasAttribute('group-action-label')).toBe(false);
      expect(list().hasAttribute('footer-action-label')).toBe(false);
      expect(part('edit').hidden).toBe(true);
      expect((list().groups ?? [])[0].teams.map((team) => team.record?.wins)).toEqual([2, 1]);
      const standings = part('standings');
      expect(standings.hidden).toBe(false);
      standings.click();
      expect(routes).toEqual(['/league/seasons/2025/standings']);
    });
  });

  it('says so for a conference the season does not have', async () => {
    await show(fixture.preSeason, 5);
    expect(part('missing').hidden).toBe(false);
    expect(list().hidden).toBe(true);
    expect(part('header').getAttribute('heading')).toBe('Conference');
  });
});

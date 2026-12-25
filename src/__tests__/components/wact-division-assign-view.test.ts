import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import '../../register.js';
import type { WACTDivisionAssignView } from '../../views/wact-division-assign-view.js';
import type { WACTTeamList } from '../../components/wact-team-list.js';
import type { SeasonTeamIntent } from '../../views/season-teams.js';
import type { ConferenceData } from '../../components/core-stand-ins.js';
import { conferencesFixture } from '../fixtures/league.js';

// The division assign view as the page drives it, on a pre-season made by fbsim-core: East has
// North (Bears, Vikings) and South (Lions, Packers), West one division (Saints, Rams), and
// Falcons are in no division.
const fixture = conferencesFixture();
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('WACTDivisionAssignView', () => {
  let el: WACTDivisionAssignView;

  const part = <T extends Element = HTMLElement>(id: string): T =>
    el.root.getElementById(`division-assign-view__${id}`) as unknown as T;
  const list = (): WACTTeamList => part<WACTTeamList>('list');
  const routes: string[] = [];
  const intents: SeasonTeamIntent[] = [];
  const onNavigate = (e: Event): void => {
    routes.push((e as CustomEvent<{ route: string }>).detail.route);
  };
  const onIntent = (e: Event): void => {
    intents.push((e as CustomEvent<SeasonTeamIntent>).detail);
  };

  const show = async (
    conferences: ConferenceData[] = fixture.preSeason.conferences,
    conference = 0,
    division = 0,
  ): Promise<void> => {
    el.conference = conference;
    el.division = division;
    el.weeks = fixture.preSeason.weeks;
    el.teams = fixture.teams;
    el.conferences = conferences;
    el.standings = fixture.preSeason.standings;
    await flush();
  };
  const groups = (): [string, (string | undefined)[], string | null | undefined][] =>
    (list().groups ?? []).map((group) => [
      group.label,
      group.teams.map((team) => team.team?.name),
      group.hint,
    ]);

  beforeEach(async () => {
    routes.length = 0;
    intents.length = 0;
    document.addEventListener('breadcrumb-navigate', onNavigate);
    document.addEventListener('wact-league-intent', onIntent);
    el = document.createElement('wact-division-assign-view') as WACTDivisionAssignView;
    el.setAttribute('year', String(fixture.year));
    el.setAttribute('phase', 'pre-season');
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    document.removeEventListener('breadcrumb-navigate', onNavigate);
    document.removeEventListener('wact-league-intent', onIntent);
    el.remove();
  });

  it('lists the unassigned teams first, then the others by division', async () => {
    await show();
    const header = part('header');
    expect(header.getAttribute('heading')).toBe('Assign Team');
    expect(header.getAttribute('subheading')).toBe(
      'North Division · East Conference · 2025 Season · Pre-Season',
    );
    expect(part('crumb-conference').getAttribute('href')).toBe(
      '/league/seasons/2025/conferences/0',
    );
    expect(groups()).toEqual([
      ['Unassigned', ['Falcons'], '1 team'],
      ['East Conference · South Division', ['Lions', 'Packers'], undefined],
      ['West Conference', ['Saints', 'Rams'], undefined],
    ]);
    expect((list().groups ?? []).every((group) => group.actions === false)).toBe(true);
    expect(part('hint').textContent).toBe(
      'Choose a team to move it into North Division. Teams not yet in any division are listed first.',
    );
    expect(part('empty').hidden).toBe(true);
  });

  it('says which teams are left out when every other team is placed', async () => {
    const placed = fixture.preSeason.conferences.map((c, i) =>
      i === 1 ? { ...c, divisions: [{ ...c.divisions[0], teams: [4, 5, 6] }] } : c,
    );
    await show(placed);
    expect(groups().map(([label]) => label)).toEqual([
      'East Conference · South Division',
      'West Conference',
    ]);
    expect(part('hint').textContent).toBe(
      'Choose a team to move it into North Division. Teams already in North Division are not listed.',
    );
  });

  it('puts every team in one group before any is placed', async () => {
    const fresh = fixture.preSeason.conferences.map((c) => ({
      ...c,
      divisions: c.divisions.map((d) => ({ ...d, teams: [] })),
    }));
    await show(fresh);
    expect(groups()).toEqual([
      [
        'Unassigned',
        ['Bears', 'Vikings', 'Lions', 'Packers', 'Saints', 'Rams', 'Falcons'],
        '7 teams',
      ],
    ]);
    expect(part('hint').textContent).toBe(
      'No team has a division yet. Choose a team to put it in North Division.',
    );
  });

  it('names a conference of one division by the conference', async () => {
    await show(fixture.preSeason.conferences, 1, 0);
    expect(part('header').getAttribute('subheading')).toBe(
      'West Conference · 2025 Season · Pre-Season',
    );
    expect(part('hint').textContent).toContain('move it into West Conference.');
  });

  it('assigns the chosen team, once, until the page settles it', async () => {
    await show();
    list().dispatchEvent(new CustomEvent('team-open', { bubbles: true, detail: { id: 6 } }));
    list().dispatchEvent(new CustomEvent('team-open', { bubbles: true, detail: { id: 2 } }));
    expect(intents).toEqual([
      { type: 'season-team-assign', year: 2025, teamId: 6, conference: 0, division: 0 },
    ]);
    expect(part('body').getAttribute('aria-busy')).toBe('true');
    el.settleAction('The league could not save that.');
    expect(part('error').hidden).toBe(false);
    expect(part('error').textContent).toBe('The league could not save that.');
    expect(part('body').getAttribute('aria-busy')).toBe('false');
    list().dispatchEvent(new CustomEvent('team-open', { bubbles: true, detail: { id: 2 } }));
    expect(intents).toHaveLength(2);
  });

  it('offers to add a team when every team is in the division', async () => {
    const all = fixture.preSeason.conferences.map((c, i) =>
      i === 0
        ? {
            ...c,
            divisions: [{ ...c.divisions[0], teams: [0, 1, 2, 3, 4, 5, 6] }, c.divisions[1]],
          }
        : c,
    );
    await show(all.map((c, i) => (i === 0 ? c : { ...c, divisions: [] })));
    expect(list().hidden).toBe(true);
    expect(part('hint').hidden).toBe(true);
    const empty = part('empty');
    expect(empty.hidden).toBe(false);
    expect(empty.getAttribute('message')).toBe(
      'Every team in this season is already in North Division.',
    );
    part('add').click();
    expect(routes).toEqual(['/league/seasons/2025/teams/new?conference=0']);
  });

  it('returns to the conference on Cancel', async () => {
    await show();
    part('cancel').click();
    expect(routes).toEqual(['/league/seasons/2025/conferences/0']);
  });
});

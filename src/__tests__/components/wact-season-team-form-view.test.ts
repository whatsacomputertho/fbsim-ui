import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import '../../register.js';
import type { WACTSeasonTeamFormView } from '../../components/league/wact-season-team-form-view.js';
import type { WACTSelect } from '../../components/wact-select.js';
import type { WACTTeamConfig } from '../../components/wact-team-config.js';
import type { SeasonTeam } from '../../components/league/season-view.js';
import type { SeasonTeamIntent } from '../../components/league/season-teams.js';
import { teamsFixture } from '../fixtures/league.js';

// The add team form as the page drives it: the season holds Packers and Vikings, and the league
// also has Lions, Bears and a team that has played no season.
const fixture = teamsFixture();
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const until = async (check: () => boolean): Promise<void> => {
  for (let i = 0; i < 100 && !check(); i++) await flush();
};

const seasonTeams = new Map([...fixture.teams].filter(([id]) => id === 0 || id === 1));
const leagueTeams = new Map<number, SeasonTeam | null>([...fixture.teams, [4, null]]);

describe('WACTSeasonTeamFormView', () => {
  let el: WACTSeasonTeamFormView;

  const part = <T extends Element = HTMLElement>(id: string): T =>
    el.root.getElementById(`season-team-form-view__${id}`) as unknown as T;
  const select = (): WACTSelect => part<WACTSelect>('league-team');
  const config = (): WACTTeamConfig => part<WACTTeamConfig>('config');
  const options = (): Element[] => [...select().querySelectorAll('wact-option')];
  const routes: string[] = [];
  const intents: SeasonTeamIntent[] = [];
  const onNavigate = (e: Event): void => {
    routes.push((e as CustomEvent<{ route: string }>).detail.route);
  };
  const onIntent = (e: Event): void => {
    intents.push((e as CustomEvent<SeasonTeamIntent>).detail);
  };

  const show = async (league = leagueTeams): Promise<void> => {
    el.weeks = fixture.preSeason.weeks;
    el.teams = seasonTeams;
    el.conferences = fixture.conferences;
    el.leagueTeams = league;
    await flush();
  };

  beforeEach(async () => {
    routes.length = 0;
    intents.length = 0;
    document.addEventListener('breadcrumb-navigate', onNavigate);
    document.addEventListener('wact-league-intent', onIntent);
    el = document.createElement('wact-season-team-form-view') as WACTSeasonTeamFormView;
    el.setAttribute('year', String(fixture.year));
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    document.removeEventListener('breadcrumb-navigate', onNavigate);
    document.removeEventListener('wact-league-intent', onIntent);
    el.remove();
  });

  it('shows placeholders, busy, until the league teams and conferences are set', async () => {
    el.weeks = fixture.preSeason.weeks;
    el.teams = seasonTeams;
    await flush();
    expect(part('body').getAttribute('aria-busy')).toBe('true');
    expect(part('form').hidden).toBe(true);
  });

  it('names the conference the team joins in the subtitle', async () => {
    await show();
    const header = part('header');
    expect(header.getAttribute('heading')).toBe('Add Team');
    expect(header.getAttribute('subheading')).toBe('Default Conference · 2025 Season · Pre-Season');
    el.setAttribute('conference', '1');
    await flush();
    expect(header.getAttribute('subheading')).toBe('West Conference · 2025 Season · Pre-Season');
  });

  it('lists the league teams not yet in the season, then "+ New League Team"', async () => {
    await show();
    expect(options().map((o) => o.textContent)).toEqual([
      'Lions',
      'Bears',
      'Team 4',
      '+ New League Team',
    ]);
    expect(options()[3].hasAttribute('action')).toBe(true);
  });

  it("prefills Team Info and the skills from the first team's most recent season", async () => {
    await show();
    expect(select().value).toBe('2');
    await until(() => config().team.name === 'Lions');
    expect(config().team.short_name).toBe('DET');
    expect(config().team.color).toBe('#0076b6');
    select().value = '3';
    select().dispatchEvent(new Event('change', { bubbles: true }));
    await until(() => config().team.name === 'Bears');
    expect(config().team.name).toBe('Bears');
  });

  it('starts a new league team as the default team named "Team N"', async () => {
    await show();
    select().dispatchEvent(
      new CustomEvent('select-action', { bubbles: true, detail: { value: 'add-new' } }),
    );
    await until(() => config().team.name === 'Team 6');
    expect(select().value).toBe('new');
    expect(options().map((o) => o.textContent)).toContain('New League Team');
    expect(config().team.name).toBe('Team 6');
  });

  it('sends the team on submit, busy until settled; a failure shows on the form', async () => {
    el.setAttribute('conference', '0');
    await show();
    await until(() => config().team.name === 'Lions');
    part('form').dispatchEvent(
      new CustomEvent('form-submit', { bubbles: true, detail: { values: {} } }),
    );
    expect(intents).toHaveLength(1);
    const intent = intents[0];
    expect(intent.type).toBe('season-team-add');
    if (intent.type !== 'season-team-add') return;
    expect(intent).toMatchObject({ year: 2025, teamId: 2, newLeagueTeam: false, conference: 0 });
    expect(intent.team.name).toBe('Lions');
    expect(part('form').hasAttribute('busy')).toBe(true);
    el.settleAction('That team is already in the season');
    expect(part('form').hasAttribute('busy')).toBe(false);
    expect(part('form').getAttribute('error')).toBe('That team is already in the season');
  });

  it('sends a new league team without an id', async () => {
    await show();
    select().dispatchEvent(
      new CustomEvent('select-action', { bubbles: true, detail: { value: 'add-new' } }),
    );
    await until(() => config().team.name === 'Team 6');
    part('form').dispatchEvent(
      new CustomEvent('form-submit', { bubbles: true, detail: { values: {} } }),
    );
    expect(intents[0]).toMatchObject({ teamId: null, newLeagueTeam: true, conference: null });
  });

  it('goes back to the teams on Cancel', async () => {
    await show();
    part('form').dispatchEvent(new CustomEvent('form-cancel', { bubbles: true }));
    expect(routes).toEqual(['/league/seasons/2025/teams']);
  });

  it('offers only "+ New League Team" in a new league', async () => {
    await show(new Map());
    expect(options().map((o) => o.textContent)).toEqual(['+ New League Team']);
    expect(select().value).toBe('');
  });
});

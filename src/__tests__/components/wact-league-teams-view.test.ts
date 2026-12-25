import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import '../../register.js';
import type {
  LeagueTeamCreateIntent,
  WACTLeagueTeamsView,
} from '../../views/wact-league-teams-view.js';
import type { WACTTeamList } from '../../components/wact-team-list.js';
import type { SeasonTeam } from '../../views/season-view.js';
import { leagueFixture } from '../fixtures/league.js';

// The league's teams as the page drives the view, on seasons fbsim-core played.
const league = leagueFixture();
const seasons = [...league.seasons, league.current];
const latest = new Map<number, SeasonTeam | null>(
  [0, 1, 2, 3].map((id) => [id, league.current.teams.get(id) as SeasonTeam]),
);
const championships = new Map([...league.history].map(([id, h]) => [id, h.championshipWins]));
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('WACTLeagueTeamsView', () => {
  let el: WACTLeagueTeamsView;

  const part = <T extends Element = HTMLElement>(id: string): T =>
    el.root.getElementById(`league-teams-view__${id}`) as unknown as T;
  const routes: string[] = [];
  const intents: LeagueTeamCreateIntent[] = [];
  const onNavigate = (e: Event): void => {
    routes.push((e as CustomEvent<{ route: string }>).detail.route);
  };
  const onIntent = (e: Event): void => {
    intents.push((e as CustomEvent<LeagueTeamCreateIntent>).detail);
  };
  const fill = async (): Promise<void> => {
    el.teams = latest;
    el.seasons = seasons;
    el.championships = championships;
    await flush();
  };

  beforeEach(async () => {
    routes.length = 0;
    intents.length = 0;
    document.addEventListener('breadcrumb-navigate', onNavigate);
    document.addEventListener('wact-league-intent', onIntent);
    el = document.createElement('wact-league-teams-view') as WACTLeagueTeamsView;
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    document.removeEventListener('breadcrumb-navigate', onNavigate);
    document.removeEventListener('wact-league-intent', onIntent);
    el.remove();
  });

  it('shows placeholders, busy, until every property is set', async () => {
    el.teams = latest;
    el.seasons = seasons;
    await flush();
    expect(part('body').getAttribute('aria-busy')).toBe('true');
    expect(part('skeleton').hidden).toBe(false);
    expect(part('list').hidden).toBe(true);
  });

  it("lists each team with its championships and its latest season's record", async () => {
    await fill();
    expect(part('body').getAttribute('aria-busy')).toBe('false');
    const teams = part<WACTTeamList>('list').teams;
    expect(teams.map((t) => t.id)).toEqual([0, 1, 2, 3]);
    const standings = new Map(league.core.get(2025)!.standings);
    for (const entry of teams) {
      expect(entry.record).toEqual(standings.get(entry.id));
      const wins = championships.get(entry.id)!;
      expect(entry.supporting).toBe(`${wins} ${wins === 1 ? 'championship' : 'championships'}`);
    }
    expect(championships.size).toBe(4);
  });

  it('names a team that has played no season generically and gives it no record', async () => {
    el.teams = new Map([...latest, [4, null]]);
    el.seasons = seasons;
    el.championships = championships;
    await flush();
    const added = part<WACTTeamList>('list').teams.find((t) => t.id === 4)!;
    expect(added.team).toBeNull();
    expect(added.record).toBeNull();
    expect(added.supporting).toBe('0 championships');
  });

  it('hides All-time stats until there is a season, and shows the empty state', async () => {
    el.teams = new Map();
    el.seasons = [];
    el.championships = new Map();
    await flush();
    expect(part('stats').hidden).toBe(true);
    expect(part<WACTTeamList>('list').getAttribute('empty-message')).toBe(
      'No teams yet. Add a team to get started.',
    );
    await fill();
    expect(part('stats').hidden).toBe(false);
  });

  it('opens a team, the all-time stats and the dashboard', async () => {
    await fill();
    part('list').dispatchEvent(
      new CustomEvent('team-open', { detail: { id: 2 }, bubbles: true, composed: true }),
    );
    part('stats').click();
    expect(routes).toEqual(['/league/teams/2', '/league/teams/stats']);
  });

  it('asks for a league team once until the page settles it, then shows its error', async () => {
    await fill();
    part('add').click();
    part('add').click();
    expect(intents).toEqual([{ type: 'league-team-create' }]);
    const spinner = (): boolean =>
      !part('add').shadowRoot!.getElementById('btn-spinner')!.classList.contains('hidden');
    expect(spinner()).toBe(true);
    el.settleAction('The league could not add a team');
    expect(spinner()).toBe(false);
    part('add').click();
    expect(intents).toHaveLength(2);
    el.settleAction('The league could not add a team');
    expect(part('error').hidden).toBe(false);
    expect(part('error').textContent).toBe('The league could not add a team');
    el.settleAction();
    expect(part('error').hidden).toBe(true);
  });
});

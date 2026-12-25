import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { FootballTeam } from '@whatsacomputertho/fbsim-core/web';
import type {
  LeagueSeasonMatchup,
  LeagueSeasonPlayoffOptions,
  LeagueSeasonPlayoffs,
} from '@whatsacomputertho/fbsim-core/web';
import '../../register.js';
import type { LeagueIntent, WACTLeagueSim } from '../../apps/wact-league-sim.js';
import { WasmLeagueService } from '../../services/wasm-league-service.js';
import type { RecentLeagueStore } from '../../services/recent-leagues.js';
import type { RecentLeague } from '../../views/wact-league-home-view.js';
import type { SeasonTeam } from '../../views/season-view.js';
import type { GameFile } from '../../services/game-file.js';

// The league sim driven through the workflows (doc/workflows), every rule answered by fbsim-core.
const team = (name: string, short: string, offense: number, defense: number): SeasonTeam => {
  const core = FootballTeam.fromOveralls(name, short, offense, defense);
  const json = core.toJSON() as object;
  core.free();
  return { ...json, color: '#345678' } as SeasonTeam;
};
const TEAMS: SeasonTeam[] = [
  team('Bears', 'CHI', 62, 72),
  team('Lions', 'DET', 68, 64),
  team('Packers', 'GB', 64, 60),
  team('Vikings', 'MIN', 56, 58),
];
const FOUR: LeagueSeasonPlayoffOptions = {
  num_playoff_teams: 4,
  use_conference_brackets: false,
  playoff_teams_per_conference: 2,
  division_winners_guaranteed: false,
};
const SCHEDULE = {
  weeks: 6,
  shift: undefined,
  permute: undefined,
  division_games: undefined,
  conference_games: undefined,
  cross_conference_games: undefined,
};

type View = HTMLElement & Record<string, unknown>;

class MemoryRecents implements RecentLeagueStore {
  entries: RecentLeague[] = [];
  list(): RecentLeague[] {
    return this.entries;
  }
  remember(entry: { name: string; fileName: string; source: string }): void {
    this.entries = [
      { ...entry, id: entry.fileName, openedAt: new Date(), reopenable: false },
      ...this.entries,
    ];
  }
}

describe('WACTLeagueSim', () => {
  let el: WACTLeagueSim;
  let service: WasmLeagueService;
  let recents: MemoryRecents;
  let routes: string[];
  let seed: bigint;

  const view = (): View => el.activeView as View;
  /** Waits for the view the route names to have its values. */
  const shown = async (tag: string, ready: (v: View) => boolean = () => true): Promise<View> => {
    await vi.waitFor(() => {
      const v = view();
      expect(v?.localName).toBe(tag);
      expect(ready(v)).toBe(true);
    });
    return view();
  };
  const go = async (route: string): Promise<void> => {
    el.route = route;
    await Promise.resolve();
  };
  /** Sends an intent from the view shown, as the view would. */
  const send = (intent: LeagueIntent): void => {
    view().dispatchEvent(
      new CustomEvent('wact-league-intent', { detail: intent, bubbles: true, composed: true }),
    );
  };
  /** A league with a scheduled season of the four teams, made through the service. */
  const scheduledLeague = async (): Promise<number> => {
    await service.createLeague();
    const year = await service.createSeason();
    for (const t of TEAMS) await service.addSeasonTeam(year, null, t, null);
    await service.generateSchedule(year, SCHEDULE, FOUR, 3);
    return year;
  };

  beforeEach(() => {
    seed = 0n;
    service = new WasmLeagueService({
      nextSeed: (): bigint => ++seed,
      writeFile: async (): Promise<void> => undefined,
    });
    recents = new MemoryRecents();
    routes = [];
    el = document.createElement('wact-league-sim') as WACTLeagueSim;
    el.setLeagueService(service);
    el.setRecentLeagues(recents);
    // The host: answers navigation by setting the route.
    el.addEventListener('breadcrumb-navigate', (event) => {
      const { route } = (event as CustomEvent<{ route: string }>).detail;
      routes.push(route);
      el.route = route;
    });
    el.route = '/leagues';
    document.body.appendChild(el);
  });

  afterEach(() => el.remove());

  describe('routing', () => {
    it('shows the league home with the recent leagues', async () => {
      recents.remember({ name: 'office', fileName: 'office.json', source: 'Local file' });
      await go('/league');
      await go('/leagues');
      const home = await shown('wact-league-home-view', (v) => (v.recent as unknown[]).length > 0);
      expect(home.hasAttribute('importable')).toBe(true);
    });

    it('sends a league route to the home while no league is open', async () => {
      await go('/league/seasons');
      await vi.waitFor(() => expect(routes).toContain('/leagues'));
      await shown('wact-league-home-view');
    });

    it('says why for a route that names nothing, with a way back', async () => {
      await service.createLeague();
      await go('/league/nowhere');
      const problem = el.root.getElementById('league-sim__problem')!;
      await vi.waitFor(() => expect(problem.hidden).toBe(false));
      expect(el.activeView).toBeNull();
      el.root.getElementById('league-sim__problem-action')!.click();
      expect(routes.at(-1)).toBe('/league');
    });

    it('says why for a season the league does not have', async () => {
      await service.createLeague();
      await go('/league/seasons/1999');
      const message = el.root.getElementById('league-sim__problem-message')!;
      await vi.waitFor(() =>
        expect(message.getAttribute('message')).toBe('The league has no 1999 season.'),
      );
    });

    it('drops values for a route the user has left', async () => {
      const year = await scheduledLeague();
      await go(`/league/seasons/${year}`);
      await go(`/league/seasons/${year}/schedule`);
      const schedule = await shown('wact-schedule-view', (v) => v.weeks !== null);
      expect(schedule.getAttribute('year')).toBe(String(year));
    });
  });

  describe('workflow 01: create a league and its first season', () => {
    it('creates the league, its season, its teams and its schedule', async () => {
      await shown('wact-league-home-view');
      send({ type: 'league-create' });
      const dashboard = await shown('wact-league-dashboard-view', (v) => v.current === null);
      expect(dashboard.hasAttribute('saveable')).toBe(true);

      send({ type: 'season-create' });
      await vi.waitFor(() => expect(routes.at(-1)).toMatch(/^\/league\/seasons\/\d+$/));
      const year = Number(routes.at(-1)!.split('/').pop());
      await shown('wact-season-dashboard-view', (v) => v.getAttribute('phase') === 'pre-season');

      // Add Team from the teams page returns there.
      await go(`/league/seasons/${year}/teams`);
      await shown('wact-season-teams-view');
      await go(`/league/seasons/${year}/teams/new`);
      for (const t of TEAMS) {
        await shown('wact-season-team-form-view', (v) => v.leagueTeams !== null);
        const before = routes.length;
        send({
          type: 'season-team-add',
          year,
          teamId: null,
          newLeagueTeam: true,
          team: t,
          conference: null,
        });
        await vi.waitFor(() =>
          expect(routes.slice(before)).toEqual([`/league/seasons/${year}/teams`]),
        );
        if (t !== TEAMS.at(-1)) await go(`/league/seasons/${year}/teams/new`);
      }
      const teams = await shown('wact-season-teams-view', (v) => v.teams !== null);
      expect((teams.teams as Map<number, SeasonTeam>).size).toBe(4);

      await go(`/league/seasons/${year}/schedule/new`);
      await shown('wact-schedule-form-view', (v) => v.conferences !== null);
      send({ type: 'schedule-generate', year, options: SCHEDULE, playoffs: FOUR, seed: 11 });
      await vi.waitFor(() => expect(routes.at(-1)).toBe(`/league/seasons/${year}`));
      const season = await shown(
        'wact-season-dashboard-view',
        (v) => v.getAttribute('phase') === 'regular-season',
      );
      expect((season.weeks as unknown[]).length).toBe(6);
    });

    it('starts a season after adding league teams, then adds them to it', async () => {
      await service.createLeague();
      await go('/league/teams');
      await shown('wact-league-teams-view', (v) => v.teams !== null);
      for (let i = 0; i < 4; i++) {
        send({ type: 'league-team-create' });
        await vi.waitFor(async () => expect((await service.league()).teams.size).toBe(i + 1));
      }
      await go('/league');
      await shown('wact-league-dashboard-view', (v) => v.teams !== null);
      send({ type: 'season-create' });
      await vi.waitFor(() => expect(routes.at(-1)).toMatch(/^\/league\/seasons\/\d+$/));
      const year = Number(routes.at(-1)!.split('/').pop());
      await shown('wact-season-dashboard-view', (v) => v.getAttribute('phase') === 'pre-season');
      expect(el.root.getElementById('league-sim__problem')!.hidden).toBe(true);

      await go('/league');
      await shown('wact-league-dashboard-view', (v) => v.current !== null);
      await go(`/league/seasons/${year}/teams/new`);
      const form = await shown('wact-season-team-form-view', (v) => v.leagueTeams !== null);
      expect((form.leagueTeams as Map<number, unknown>).size).toBe(4);
      send({
        type: 'season-team-add',
        year,
        teamId: 0,
        newLeagueTeam: false,
        team: TEAMS[0],
        conference: null,
      });
      // The form returns to where it was opened from: the league dashboard.
      await vi.waitFor(() => expect(routes.at(-1)).toBe('/league'));
      await shown('wact-league-dashboard-view', (v) => v.current !== null);
      await go(`/league/seasons/${year}/teams`);
      const teams = await shown(
        'wact-season-teams-view',
        (v) => (v.teams as Map<number, unknown> | null)?.size === 1,
      );
      expect((teams.teams as Map<number, SeasonTeam>).get(0)?.name).toBe('Bears');
    });

    it('creates a conference and returns to where the form was opened from', async () => {
      await service.createLeague();
      const year = await service.createSeason();
      await go(`/league/seasons/${year}/teams`);
      await shown('wact-season-teams-view');
      await go(`/league/seasons/${year}/conferences/new`);
      const form = await shown('wact-conference-form-view', (v) => v.conferences !== null);
      expect(form.getAttribute('mode')).toBe('create');
      send({
        type: 'conference-create',
        year,
        name: 'East',
        divisions: [{ index: null, name: 'East' }],
      });
      await vi.waitFor(() => expect(routes.at(-1)).toBe(`/league/seasons/${year}/teams`));
      const teams = await shown(
        'wact-season-teams-view',
        (v) => (v.conferences as unknown[] | null)?.length === 1,
      );
      expect(teams.localName).toBe('wact-season-teams-view');
    });

    it('assigns a team from the division page and opens its conference', async () => {
      await service.createLeague();
      const year = await service.createSeason();
      await service.addSeasonTeam(year, null, TEAMS[0], null);
      await service.createConference(year, 'East', [{ index: null, name: 'North' }]);
      await go(`/league/seasons/${year}/conferences/0/divisions/0/assign`);
      const assign = await shown('wact-division-assign-view', (v) => v.conferences !== null);
      expect(assign.getAttribute('division')).toBe('0');
      send({ type: 'season-team-assign', year, teamId: 0, conference: 0, division: 0 });
      await vi.waitFor(() => expect(routes.at(-1)).toBe(`/league/seasons/${year}/conferences/0`));
    });
  });

  describe('workflow 02: play a matchup', () => {
    it('plays the game the route names and keeps its replay', async () => {
      const year = await scheduledLeague();
      await go(`/league/seasons/${year}/weeks/1/matchups/0`);
      const matchup = await shown('wact-matchup-view', (v) => v.matchup !== null);
      expect(matchup.getAttribute('week')).toBe('1');
      expect(matchup.replay).toBeNull();
      send({ type: 'matchup-play', year, week: 1, matchup: 0, colors: { home: '', away: '' } });
      await vi.waitFor(() => expect(matchup.replay).not.toBeNull());
      expect((matchup.matchup as LeagueSeasonMatchup).context.game_over).toBe(true);
      expect((matchup.replay as GameFile).drives.length).toBeGreaterThan(0);

      // Reviewing it later (workflow 16) shows the same replay.
      await go(`/league/seasons/${year}/weeks/1`);
      await shown('wact-week-view');
      await go(`/league/seasons/${year}/weeks/1/matchups/0`);
      const again = await shown('wact-matchup-view', (v) => v.replay !== null);
      expect(again.replay).toEqual(matchup.replay);
    });

    it('shows why a game could not be played under Start Game', async () => {
      const year = await scheduledLeague();
      await go(`/league/seasons/${year}/weeks/1/matchups/0`);
      const matchup = await shown('wact-matchup-view', (v) => v.matchup !== null);
      const startFailed = vi.fn();
      matchup.startFailed = startFailed;
      await service.simulate({ type: 'season-sim-regular-season', year });
      send({ type: 'matchup-play', year, week: 1, matchup: 0, colors: { home: '', away: '' } });
      await vi.waitFor(() => expect(startFailed).toHaveBeenCalledOnce());
      expect(startFailed.mock.calls[0][0]).not.toMatch(/^Error: /);
    });
  });

  describe('workflows 03, 04, 12 and 13: simulate the season and run the playoffs', () => {
    it('simulates a week, the season, then the playoffs round by round', async () => {
      const year = await scheduledLeague();
      await go(`/league/seasons/${year}`);
      const dashboard = await shown('wact-season-dashboard-view', (v) => v.weeks !== null);
      const settle = vi.spyOn(dashboard as unknown as { settleAction: () => void }, 'settleAction');
      send({ type: 'season-sim-week', year, week: 1 });
      await vi.waitFor(() => expect(settle).toHaveBeenCalledWith());
      await vi.waitFor(() =>
        expect(
          (dashboard.weeks as { matchups: LeagueSeasonMatchup[] }[])[0].matchups[0].context
            .game_over,
        ).toBe(true),
      );

      send({ type: 'season-sim-regular-season', year });
      await shown(
        'wact-season-dashboard-view',
        (v) => v.getAttribute('phase') === 'regular-season-complete',
      );

      await go(`/league/seasons/${year}/playoffs/new`);
      const start = await shown('wact-playoffs-start-view', (v) => v.conferences !== null);
      expect(start.playoffOptions).toEqual(FOUR);
      send({ type: 'playoffs-preview', year, playoffs: FOUR });
      await vi.waitFor(() => expect(start.preview).not.toBeNull());
      send({ type: 'playoffs-start', year, playoffs: FOUR });
      await vi.waitFor(() => expect(routes.at(-1)).toBe(`/league/seasons/${year}/playoffs`));
      const bracket = await shown('wact-playoff-bracket-view', (v) => v.playoffs !== null);
      expect(bracket.getAttribute('phase')).toBe('playoffs');

      send({ type: 'season-sim-playoff-round', year });
      await vi.waitFor(() =>
        expect((bracket.playoffs as LeagueSeasonPlayoffs).conference_brackets.get(0)?.length).toBe(
          2,
        ),
      );

      // The final, played from its playoff route.
      await go(`/league/seasons/${year}/playoffs/rounds/2/matchups/0`);
      const final = await shown('wact-matchup-view', (v) => v.matchup !== null);
      expect(final.hasAttribute('week')).toBe(false);
      send({ type: 'matchup-play', year, week: 0, matchup: 0, colors: { home: '', away: '' } });
      await vi.waitFor(() => expect(final.replay).not.toBeNull());

      await go(`/league/seasons/${year}`);
      await shown('wact-season-dashboard-view', (v) => v.getAttribute('phase') === 'complete');
    });

    it('shows a refusal on the view, and stays', async () => {
      const year = await scheduledLeague();
      await go(`/league/seasons/${year}/playoffs/new`);
      const start = await shown('wact-playoffs-start-view', (v) => v.conferences !== null);
      const settle = vi.fn();
      start.settleAction = settle;
      send({ type: 'playoffs-start', year, playoffs: FOUR });
      await vi.waitFor(() => expect(settle).toHaveBeenCalledOnce());
      expect(settle.mock.calls[0][0]).toEqual(expect.any(String));
      expect(routes.at(-1)).not.toBe(`/league/seasons/${year}/playoffs`);
    });
  });

  describe('workflow 06: change playoff settings', () => {
    it('saves the playoff options and shows them again', async () => {
      const year = await scheduledLeague();
      await go(`/league/seasons/${year}/settings`);
      const settings = await shown('wact-season-settings-view', (v) => v.seed !== null);
      expect(settings.scheduleOptions).toEqual(SCHEDULE);
      const two = { ...FOUR, num_playoff_teams: 2 };
      send({ type: 'season-settings-save', year, playoffs: two });
      await vi.waitFor(() => expect(settings.playoffOptions).toEqual(two));
    });
  });

  describe('workflow 08: start the next season', () => {
    it('copies the finished season and opens the new one', async () => {
      const year = await scheduledLeague();
      await service.simulate({ type: 'season-sim-regular-season', year });
      await service.startPlayoffs(year, FOUR);
      await service.simulate({ type: 'season-sim-playoffs', year });
      await go('/league/seasons');
      await shown('wact-season-list-view', (v) => v.current !== null);
      send({ type: 'season-create', copyFrom: year });
      await vi.waitFor(() => expect(routes.at(-1)).toBe(`/league/seasons/${year + 1}`));
      const next = await shown('wact-season-dashboard-view', (v) => v.teams !== null);
      expect(next.getAttribute('copied-from')).toBe(String(year));
      expect((next.teams as Map<number, SeasonTeam>).size).toBe(4);
    });
  });

  describe('workflows 10, 11 and 15: the league’s history', () => {
    it('gives the team and stats pages every season', async () => {
      const year = await scheduledLeague();
      await service.simulate({ type: 'season-sim-regular-season', year });
      await go('/league/teams/0');
      const history = await shown('wact-league-team-view', (v) => v.seasons !== null);
      expect(history.getAttribute('team')).toBe('0');
      expect(history.championshipWins).toBe(0);
      await go('/league/teams/stats');
      const stats = await shown('wact-team-stats-view', (v) => v.weeks !== null);
      expect(stats.getAttribute('scope')).toBe('all-time');
      expect(stats.years).toEqual([year]);
    });
  });

  describe('workflow 09 and save', () => {
    it('saves the league and remembers it', async () => {
      await service.createLeague();
      await go('/league');
      await shown('wact-league-dashboard-view', (v) => v.teams !== null);
      send({ type: 'league-save' });
      await vi.waitFor(() => expect(recents.entries[0]?.fileName).toBe('league.json'));
    });

    it('shows on the home page why a league file did not open', async () => {
      const home = await shown('wact-league-home-view');
      const settle = vi.fn();
      home.settleAction = settle;
      const file = new File(['{"teams":{}}'], 'office.json');
      send({ type: 'league-import', file });
      await vi.waitFor(() => expect(settle).toHaveBeenCalledOnce());
      expect(settle.mock.calls[0][0]).toMatch(/^office\.json /);
      expect(recents.entries).toEqual([]);
    });
  });
});

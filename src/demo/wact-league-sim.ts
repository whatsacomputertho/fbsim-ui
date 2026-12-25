import '../register.js';
import { FootballTeam } from '@whatsacomputertho/fbsim-core/web';
import type { LeagueSeasonPlayoffOptions } from '@whatsacomputertho/fbsim-core/web';
import { WACTLeagueSim } from '../apps/wact-league-sim.js';
import { initFbsimCore } from '../services/fbsim-core.js';
import { LocalRecentLeagues } from '../services/recent-leagues.js';
import { WasmLeagueService } from '../services/wasm-league-service.js';
import type { SeasonTeam } from '../views/season-view.js';
import { markOf } from './shared.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTLeagueSim.tagName)]);

/*
 * The league sim as a page: the route is the URL's hash (`#/league/seasons/2025`), the league is
 * fbsim-core's, kept in the page by `WasmLeagueService`, and the recent leagues are kept in
 * `localStorage`. `?sample` starts with a league already under way (six teams in two
 * conferences, two weeks played); `?sample=history` with one season finished and the next under
 * way. Without it the page starts at the league home, where New League starts from nothing.
 */
const sim = document.getElementById('league-sim') as WACTLeagueSim;
const log = document.getElementById('event-log') as HTMLElement;
const service = new WasmLeagueService();
sim.setLeagueService(service);
sim.setRecentLeagues(new LocalRecentLeagues());

const TEAMS: readonly [string, string, number, number][] = [
  ['Bears', 'CHI', 62, 72],
  ['Lions', 'DET', 68, 64],
  ['Packers', 'GB', 64, 60],
  ['Vikings', 'MIN', 56, 58],
  ['Falcons', 'ATL', 66, 61],
  ['Saints', 'NO', 59, 66],
];
const PLAYOFFS: LeagueSeasonPlayoffOptions = {
  num_playoff_teams: 4,
  use_conference_brackets: false,
  playoff_teams_per_conference: 2,
  division_winners_guaranteed: false,
};

/** The sample league, built with the service's own calls, as the pages would build it. */
async function sample(history: boolean): Promise<void> {
  await service.createLeague();
  let year = await service.createSeason();
  await service.createConference(year, 'North', [{ index: null, name: 'North' }]);
  await service.createConference(year, 'South', [{ index: null, name: 'South' }]);
  for (const [i, [name, short, offense, defense]] of TEAMS.entries()) {
    const core = FootballTeam.fromOveralls(name, short, offense, defense);
    const team = { ...(core.toJSON() as object), ...markOf(i) } as SeasonTeam;
    core.free();
    await service.addSeasonTeam(year, null, team, i < 4 ? 0 : 1);
  }
  const schedule = {
    weeks: 10,
    shift: undefined,
    permute: undefined,
    division_games: undefined,
    conference_games: undefined,
    cross_conference_games: undefined,
  };
  await service.generateSchedule(year, schedule, PLAYOFFS, 7);
  if (history) {
    await service.simulate({ type: 'season-sim-regular-season', year });
    await service.startPlayoffs(year, PLAYOFFS);
    await service.simulate({ type: 'season-sim-playoffs', year });
    year = await service.createSeason(year);
    await service.generateSchedule(year, schedule, PLAYOFFS, 8);
  }
  await service.simulate({ type: 'season-sim-week', year, week: 1 });
  await service.simulate({ type: 'season-sim-week', year, week: 2 });
}

const params = new URLSearchParams(location.search);
if (params.has('sample')) await sample(params.get('sample') === 'history');

const routeOf = (): string => location.hash.slice(1) || (service.isOpen ? '/league' : '/leagues');
sim.route = routeOf();
window.addEventListener('hashchange', () => (sim.route = routeOf()));
sim.addEventListener('breadcrumb-navigate', (event) => {
  const { route } = (event as CustomEvent<{ route: string }>).detail;
  log.textContent = `breadcrumb-navigate ${route}`;
  // Show the route at once, and keep the hash in step for Back, Forward and bookmarks. (The
  // hash may be empty while the route is a default, so it is not compared with the route.)
  sim.route = route;
  if (location.hash.slice(1) !== route) location.hash = route;
});

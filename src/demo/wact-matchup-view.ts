import '../register.js';
import { FootballTeam, LeagueSeason, Rng } from '@whatsacomputertho/fbsim-core/web';
import type {
  LeagueSeasonMatchup,
  LeagueSeasonWeek,
  LeagueTeamRecord,
} from '@whatsacomputertho/fbsim-core/web';
import type { MatchupPlayIntent } from '../components/league/wact-matchup-view.js';
import type { GameFile } from '../services/game-file.js';
import type { Drive, MatchupConfig } from '../services/types.js';
import type { TeamMark } from '../components/wact-team-mark.js';
import { WACTMatchupView } from '../components/league/wact-matchup-view.js';
import { WasmSimService } from '../services/wasm-sim-service.js';
import { initFbsimCore } from '../services/fbsim-core.js';
import { markOf } from './shared.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTMatchupView.tagName)]);

/*
 * This page stands in for the league page (layer 5): it holds a season made by fbsim-core,
 * sets the view's properties, and answers its intents. Until the league service exists, a
 * played game is simulated here with the WASM sim service and kept as the matchup's replay.
 */
const YEAR = 2025;
const rng = Rng.fromSeed(11n);
const league = new LeagueSeason();
league.addTeam(0, FootballTeam.fromOveralls('Packers', 'GB', 70, 58));
league.addTeam(1, FootballTeam.fromOveralls('Vikings', 'MIN', 68, 60));
league.addTeam(2, FootballTeam.fromOveralls('Lions', 'DET', 66, 64));
league.addTeam(3, FootballTeam.fromOveralls('Bears', 'CHI', 62, 70));
league.generateSchedule(
  {
    weeks: 8,
    shift: undefined,
    permute: undefined,
    division_games: undefined,
    conference_games: undefined,
    cross_conference_games: undefined,
  },
  rng,
);
for (let week = 0; week < 7; week++) league.simWeek(week, rng);
const weeks = league.weeks as LeagueSeasonWeek[];
const teams = new Map<number, FootballTeam & TeamMark>();
for (const [id, team] of league.teams as Map<number, FootballTeam>) {
  teams.set(id, { ...team, ...markOf(id) } as FootballTeam & TeamMark);
}
const records = new Map(league.standings as [number, LeagueTeamRecord][]);
league.free();
rng.free();

interface Case {
  week: number;
  index: number;
  matchup: LeagueSeasonMatchup;
  replay: GameFile | null;
}

/** Plays a whole game between the matchup's teams, in these colors, as a game file. */
async function playGame(
  matchup: LeagueSeasonMatchup,
  colors: MatchupPlayIntent['colors'],
): Promise<GameFile> {
  const service = new WasmSimService();
  await service.initialize();
  const side = (id: number, color: string): MatchupConfig['home'] =>
    ({ logo: '', ...teams.get(id), color }) as unknown as MatchupConfig['home'];
  const matchupConfig: MatchupConfig = {
    home: side(matchup.home_team, colors.home),
    away: side(matchup.away_team, colors.away),
  };
  service.createGame(matchupConfig);
  const final = service.simRemainder();
  const drives: Drive[] = [];
  for (let i = 0; i < final.driveCount; i++) drives.push(service.getDrive(i));
  const file: GameFile = {
    version: 1,
    matchupConfig,
    drives,
    finalContext: final.context,
    homeStats: service.getHomeStats(),
    awayStats: service.getAwayStats(),
  };
  service.destroyGame();
  return file;
}

const teamColors = (matchup: LeagueSeasonMatchup): MatchupPlayIntent['colors'] => ({
  home: teams.get(matchup.home_team)?.color ?? '#1a5276',
  away: teams.get(matchup.away_team)?.color ?? '#922b21',
});

// Week 8 is still to play; week 7's first game has a replay (as if played this session);
// its second has none (simulated in bulk, so only the final stats are kept).
const withReplay = weeks[6].matchups[0];
const cases: Record<string, Case> = {
  pending: { week: 8, index: 0, matchup: weeks[7].matchups[0], replay: null },
  replay: {
    week: 7,
    index: 0,
    matchup: withReplay,
    replay: await playGame(withReplay, teamColors(withReplay)),
  },
  final: { week: 7, index: 1, matchup: weeks[6].matchups[1], replay: null },
};
// The replay is the game as played, so the matchup shows its result.
cases.replay.matchup = {
  ...withReplay,
  context: cases.replay.replay!.finalContext,
  home_stats: cases.replay.replay!.homeStats,
  away_stats: cases.replay.replay!.awayStats,
};

const view = document.getElementById('matchup-view') as WACTMatchupView;
const log = document.getElementById('event-log') as HTMLElement;
let current = 'pending';

function show(name: string): void {
  current = name;
  const { week, index, matchup, replay } = cases[name];
  view.setAttribute('year', String(YEAR));
  view.setAttribute('week', String(week));
  view.setAttribute('matchup-index', String(index));
  view.homeTeam = teams.get(matchup.home_team) ?? null;
  view.awayTeam = teams.get(matchup.away_team) ?? null;
  view.homeRecord = records.get(matchup.home_team) ?? null;
  view.awayRecord = records.get(matchup.away_team) ?? null;
  view.replay = replay;
  view.matchup = matchup;
  for (const button of document.querySelectorAll<HTMLElement>('[data-case]')) {
    button.setAttribute('aria-pressed', String(button.dataset.case === name));
  }
}

for (const button of document.querySelectorAll<HTMLElement>('[data-case]')) {
  button.addEventListener('click', () => show(button.dataset.case!));
}

view.addEventListener('wact-league-intent', (event) => {
  const intent = (event as CustomEvent<MatchupPlayIntent>).detail;
  log.textContent = `wact-league-intent ${JSON.stringify(intent)}`;
  const entry = cases[current];
  const fail = (document.getElementById('fail-next') as HTMLInputElement).checked;
  // A short wait, as a league backend would take, so the Start Game spinner shows.
  setTimeout(() => {
    if (fail) {
      view.startFailed('The league could not play this game. Try again.');
      return;
    }
    void playGame(entry.matchup, intent.colors).then((replay) => {
      entry.replay = replay;
      entry.matchup = {
        ...entry.matchup,
        context: replay.finalContext,
        home_stats: replay.homeStats,
        away_stats: replay.awayStats,
      };
      view.matchup = entry.matchup;
      view.replay = replay;
    });
  }, 600);
});

view.addEventListener('breadcrumb-navigate', (event) => {
  const { route } = (event as CustomEvent<{ route: string }>).detail;
  log.textContent = `breadcrumb-navigate ${route}`;
});

// ?case=replay or ?case=final opens that matchup, so each state has its own link.
const requested = new URLSearchParams(location.search).get('case');
show(requested && requested in cases ? requested : 'pending');

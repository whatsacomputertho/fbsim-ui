/*
 * Test data for the season matchup components, made by fbsim-core at run time: a seeded season,
 * scheduled and partly simulated, and real game files played through the WASM sim service.
 * Nothing here is written by hand.
 */
import {
  FootballTeam,
  LeagueConference,
  LeagueDivision,
  LeagueSeason,
  Rng,
} from '@whatsacomputertho/fbsim-core/web';
import type {
  LeagueSeasonMatchup,
  LeagueSeasonWeek,
  LeagueTeamRecord,
  PlayoffPicture,
} from '@whatsacomputertho/fbsim-core/web';
import type { GameFile } from '../../services/game-file.js';
import type { Drive, MatchupConfig } from '../../services/types.js';
import type { TeamMark } from '../../components/wact-team-mark.js';
import type { ConferenceData } from '../../components/core-stand-ins.js';
import { WasmSimService } from '../../services/wasm-sim-service.js';

/** A season team as the views take it. */
export type SeasonTeam = FootballTeam & TeamMark;

export interface SeasonFixture {
  year: number;
  teams: Map<number, SeasonTeam>;
  records: Map<number, LeagueTeamRecord>;
  /** Week 1 (index 0), every game played. */
  finals: LeagueSeasonMatchup[];
  /** Week 3 (index 2), no game started. */
  pending: LeagueSeasonMatchup[];
}

const COLORS = ['#203731', '#4f2683', '#0076b6', '#0b162a'];

/** Four teams, three weeks scheduled, weeks 1 and 2 played; seeded, so always the same. */
export function seasonFixture(): SeasonFixture {
  const rng = Rng.fromSeed(11n);
  const season = new LeagueSeason();
  season.addTeam(0, FootballTeam.fromOveralls('Packers', 'GB', 70, 58));
  season.addTeam(1, FootballTeam.fromOveralls('Vikings', 'MIN', 68, 60));
  season.addTeam(2, FootballTeam.fromOveralls('Lions', 'DET', 66, 64));
  season.addTeam(3, FootballTeam.fromOveralls('Bears', 'CHI', 62, 70));
  season.generateSchedule(
    {
      weeks: 3,
      shift: undefined,
      permute: undefined,
      division_games: undefined,
      conference_games: undefined,
      cross_conference_games: undefined,
    },
    rng,
  );
  for (const week of [0, 1]) season.simWeek(week, rng);

  const weeks = season.weeks as LeagueSeasonWeek[];
  const teams = new Map<number, SeasonTeam>();
  for (const [id, team] of season.teams as Map<number, FootballTeam>) {
    teams.set(id, { ...team, color: COLORS[id] } as SeasonTeam);
  }
  const fixture: SeasonFixture = {
    year: 2025,
    teams,
    records: new Map(season.standings as [number, LeagueTeamRecord][]),
    finals: weeks[0].matchups,
    pending: weeks[2].matchups,
  };
  season.free();
  rng.free();
  return fixture;
}

/** The matchup's two teams, as the game services take them. */
export function matchupConfigOf(
  fixture: SeasonFixture,
  matchup: LeagueSeasonMatchup,
): MatchupConfig {
  const side = (id: number): MatchupConfig['home'] => {
    const team = fixture.teams.get(id);
    if (!team) throw new Error(`No team with id ${id}`);
    return { logo: '', color: '#000000', ...team } as unknown as MatchupConfig['home'];
  };
  return { home: side(matchup.home_team), away: side(matchup.away_team) };
}

/** A whole game between the matchup's teams, played by fbsim-core, as a game file. */
export async function gameFileOf(
  fixture: SeasonFixture,
  matchup: LeagueSeasonMatchup,
): Promise<GameFile> {
  const service = new WasmSimService();
  await service.initialize();
  const matchupConfig = matchupConfigOf(fixture, matchup);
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

export interface ScheduleFixture {
  year: number;
  teams: Map<number, SeasonTeam>;
  /** Five weeks: 1-3 final, 4 in progress (its first game final), 5 not started. */
  weeks: LeagueSeasonWeek[];
  /** The same season with every week played. */
  completeWeeks: LeagueSeasonWeek[];
}

/** A seeded five-week season part-way through, and the same season finished. */
export function scheduleFixture(): ScheduleFixture {
  const build = (
    finish: boolean,
  ): { weeks: LeagueSeasonWeek[]; teams: Map<number, SeasonTeam> } => {
    const rng = Rng.fromSeed(23n);
    const season = new LeagueSeason();
    season.addTeam(0, FootballTeam.fromOveralls('Packers', 'GB', 70, 58));
    season.addTeam(1, FootballTeam.fromOveralls('Vikings', 'MIN', 68, 60));
    season.addTeam(2, FootballTeam.fromOveralls('Lions', 'DET', 66, 64));
    season.addTeam(3, FootballTeam.fromOveralls('Bears', 'CHI', 62, 70));
    season.generateSchedule(
      {
        weeks: 5,
        shift: undefined,
        permute: undefined,
        division_games: undefined,
        conference_games: undefined,
        cross_conference_games: undefined,
      },
      rng,
    );
    for (const week of [0, 1, 2]) season.simWeek(week, rng);
    season.simMatchup(3, 0, rng);
    if (finish) season.simRegularSeason(rng);
    const weeks = season.weeks as LeagueSeasonWeek[];
    const teams = new Map<number, SeasonTeam>();
    for (const [id, team] of season.teams as Map<number, FootballTeam>) {
      teams.set(id, { ...team, color: COLORS[id] } as SeasonTeam);
    }
    season.free();
    rng.free();
    return { weeks, teams };
  };
  const partial = build(false);
  return {
    year: 2025,
    teams: partial.teams,
    weeks: partial.weeks,
    completeWeeks: build(true).weeks,
  };
}

export interface TeamsFixture {
  year: number;
  teams: Map<number, SeasonTeam>;
  /** East (North: Packers, Bears) and West (South: Vikings, Lions). */
  conferences: ConferenceData[];
  preSeason: { weeks: LeagueSeasonWeek[]; standings: [number, LeagueTeamRecord][] };
  /** Five weeks: 1-3 final, 4 in progress (its first game final), 5 not started. */
  regularSeason: {
    weeks: LeagueSeasonWeek[];
    standings: [number, LeagueTeamRecord][];
    picture: PlayoffPicture;
  };
}

/** A seeded season of two conferences: before its schedule, and part-way through. */
export function teamsFixture(): TeamsFixture {
  const build = (schedule: boolean): LeagueSeason => {
    const season = new LeagueSeason();
    season.addTeam(0, FootballTeam.fromOveralls('Packers', 'GB', 70, 58));
    season.addTeam(1, FootballTeam.fromOveralls('Vikings', 'MIN', 68, 60));
    season.addTeam(2, FootballTeam.fromOveralls('Lions', 'DET', 66, 64));
    season.addTeam(3, FootballTeam.fromOveralls('Bears', 'CHI', 62, 70));
    const conference = (name: string, division: string, teams: number[]): LeagueConference => {
      const c = LeagueConference.withName(name);
      const d = LeagueDivision.withName(division);
      for (const id of teams) d.addTeam(id);
      c.addDivision(d);
      return c;
    };
    season.addConference(conference('East', 'North', [0, 3]));
    season.addConference(conference('West', 'South', [1, 2]));
    if (schedule) {
      const rng = Rng.fromSeed(23n);
      season.generateSchedule(
        {
          weeks: 5,
          shift: undefined,
          permute: undefined,
          division_games: 3,
          conference_games: undefined,
          cross_conference_games: 2,
        },
        rng,
      );
      for (const week of [0, 1, 2]) season.simWeek(week, rng);
      season.simMatchup(3, 0, rng);
      rng.free();
    }
    return season;
  };
  const pre = build(false);
  const regular = build(true);
  const teams = new Map<number, SeasonTeam>();
  for (const [id, team] of pre.teams as Map<number, FootballTeam>) {
    teams.set(id, { ...team, color: COLORS[id] } as SeasonTeam);
  }
  const fixture: TeamsFixture = {
    year: 2025,
    teams,
    conferences: pre.conferences as ConferenceData[],
    preSeason: {
      weeks: pre.weeks as LeagueSeasonWeek[],
      standings: pre.standings as [number, LeagueTeamRecord][],
    },
    regularSeason: {
      weeks: regular.weeks as LeagueSeasonWeek[],
      standings: regular.standings as [number, LeagueTeamRecord][],
      picture: regular.playoffPicture(2) as PlayoffPicture,
    },
  };
  pre.free();
  regular.free();
  return fixture;
}

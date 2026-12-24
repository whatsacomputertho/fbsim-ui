/*
 * Test data for the season matchup components, made by fbsim-core at run time: a seeded season,
 * scheduled and partly simulated, and real game files played through the WASM sim service.
 * Nothing here is written by hand.
 */
import {
  FootballTeam,
  League,
  LeagueConference,
  LeagueDivision,
  LeagueSeason,
  Rng,
} from '@whatsacomputertho/fbsim-core/web';
import type {
  LeagueSeasonMatchup,
  LeagueSeasonPlayoffOptions,
  LeagueSeasonPlayoffs,
  LeagueSeasonWeek,
  LeagueTeamRecord,
  PlayoffPicture,
} from '@whatsacomputertho/fbsim-core/web';
import type { GameFile } from '../../services/game-file.js';
import type { Drive, MatchupConfig } from '../../services/types.js';
import type { TeamMark } from '../../components/wact-team-mark.js';
import type { ConferenceData, SeasonData } from '../../components/core-stand-ins.js';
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

/** One season's values for the playoff views, each as fbsim-core gives it. */
export interface PlayoffSeason {
  teams: Map<number, SeasonTeam>;
  conferences: ConferenceData[];
  /** The regular season with two weeks left, and its picture for `options`. */
  race: { weeks: LeagueSeasonWeek[]; picture: PlayoffPicture };
  /** The regular season played. */
  weeks: LeagueSeasonWeek[];
  options: LeagueSeasonPlayoffOptions;
  /** The picture of the played season for `options`, for the seeds. */
  picture: PlayoffPicture;
  /** Just generated with `options`: no game played. */
  pending: LeagueSeasonPlayoffs;
  /** The first game of the first round played. */
  started: LeagueSeasonPlayoffs;
  /** Every round played. */
  complete: LeagueSeasonPlayoffs;
  /** The champion of `complete`, as fbsim-core's `teamWonChampionship` says. */
  champion: number;
}

export interface PlayoffsFixture {
  year: number;
  /** Bears, Lions, Packers, Vikings without conferences; four make the playoffs. */
  combined: PlayoffSeason;
  /** East (Bears, Lions, Packers, Vikings) and West (Steelers, Ravens, Patriots, Browns), one
   *  division each; conference brackets of two. */
  conferences: PlayoffSeason;
  /** The same two conferences in one bracket of four. */
  crossConference: PlayoffSeason;
}

const PLAYOFF_TEAMS: readonly [string, string, number, number][] = [
  ['Bears', 'CHI', 62, 72],
  ['Lions', 'DET', 68, 64],
  ['Packers', 'GB', 64, 60],
  ['Vikings', 'MIN', 56, 58],
  ['Steelers', 'PIT', 70, 68],
  ['Ravens', 'BAL', 66, 62],
  ['Patriots', 'NE', 60, 61],
  ['Browns', 'CLE', 55, 57],
];

/** Seeded seasons with their playoffs, built and played by fbsim-core. */
export function playoffsFixture(): PlayoffsFixture {
  const build = (conferences: boolean): { season: LeagueSeason; rng: Rng } => {
    const rng = Rng.fromSeed(conferences ? 21n : 7n);
    const season = new LeagueSeason();
    PLAYOFF_TEAMS.slice(0, conferences ? 8 : 4).forEach(([name, short, offense, defense], id) => {
      season.addTeam(id, FootballTeam.fromOveralls(name, short, offense, defense));
    });
    if (conferences) {
      ['East', 'West'].forEach((name, index) => {
        const conference = LeagueConference.withName(name);
        const division = LeagueDivision.withName(name);
        for (let id = index * 4; id < index * 4 + 4; id++) division.addTeam(id);
        conference.addDivision(division);
        season.addConference(conference);
      });
    }
    season.generateSchedule(
      {
        weeks: conferences ? undefined : 9,
        shift: undefined,
        permute: undefined,
        division_games: undefined,
        conference_games: undefined,
        cross_conference_games: undefined,
      },
      rng,
    );
    return { season, rng };
  };

  const seasonOf = (conferences: boolean, options: LeagueSeasonPlayoffOptions): PlayoffSeason => {
    const pictureCount =
      conferences && options.use_conference_brackets
        ? options.playoff_teams_per_conference
        : options.num_playoff_teams;
    const { season, rng } = build(conferences);
    const total = (season.weeks as LeagueSeasonWeek[]).length;
    for (let week = 0; week < total - 2; week++) season.simWeek(week, rng);
    const race = {
      weeks: season.weeks as LeagueSeasonWeek[],
      picture: season.playoffPicture(pictureCount) as PlayoffPicture,
    };
    season.simRegularSeason(rng);
    const weeks = season.weeks as LeagueSeasonWeek[];
    const picture = season.playoffPicture(pictureCount) as PlayoffPicture;
    season.generatePlayoffs(options, rng);
    const pending = season.playoffs as LeagueSeasonPlayoffs;
    season.simPlayoffMatchup(0, 0, 0, rng);
    const started = season.playoffs as LeagueSeasonPlayoffs;
    season.simPlayoffs(rng);
    const complete = season.playoffs as LeagueSeasonPlayoffs;
    const champion = [...(season.teams as Map<number, unknown>).keys()].find((id) =>
      season.teamWonChampionship(id),
    );
    if (champion === undefined) throw new Error('The fixture playoffs have no champion.');
    const teams = new Map<number, SeasonTeam>();
    for (const [id, team] of season.teams as Map<number, FootballTeam>) {
      teams.set(id, { ...team, color: COLORS[id % COLORS.length] } as SeasonTeam);
    }
    const value: PlayoffSeason = {
      teams,
      conferences: season.conferences as ConferenceData[],
      race,
      weeks,
      options,
      picture,
      pending,
      started,
      complete,
      champion,
    };
    season.free();
    rng.free();
    return value;
  };

  const options = (brackets: boolean): LeagueSeasonPlayoffOptions => ({
    num_playoff_teams: 4,
    use_conference_brackets: brackets,
    playoff_teams_per_conference: 2,
    division_winners_guaranteed: false,
  });
  return {
    year: 2025,
    combined: seasonOf(false, options(false)),
    conferences: seasonOf(true, options(true)),
    crossConference: seasonOf(true, options(false)),
  };
}

export interface ConferencesFixture {
  year: number;
  teams: Map<number, SeasonTeam>;
  /**
   * East (North: Bears, Vikings; South: Lions, Packers) and West (one division: Saints, Rams);
   * Falcons in no division.
   */
  preSeason: {
    weeks: LeagueSeasonWeek[];
    conferences: ConferenceData[];
    standings: [number, LeagueTeamRecord][];
  };
  /** The same conferences without Falcons, scheduled and three weeks played. */
  regularSeason: {
    weeks: LeagueSeasonWeek[];
    conferences: ConferenceData[];
    standings: [number, LeagueTeamRecord][];
  };
}

/** A seeded season with a conference of two divisions, one of one, and an unplaced team. */
export function conferencesFixture(): ConferencesFixture {
  const names: [string, string, number, number][] = [
    ['Bears', 'CHI', 62, 70],
    ['Vikings', 'MIN', 68, 60],
    ['Lions', 'DET', 66, 64],
    ['Packers', 'GB', 70, 58],
    ['Saints', 'NO', 64, 61],
    ['Rams', 'LAR', 58, 66],
    ['Falcons', 'ATL', 59, 63],
  ];
  const build = (schedule: boolean): LeagueSeason => {
    const season = new LeagueSeason();
    names.slice(0, schedule ? 6 : 7).forEach(([name, short, offense, defense], id) => {
      season.addTeam(id, FootballTeam.fromOveralls(name, short, offense, defense));
    });
    const conference = (name: string, divisions: [string, number[]][]): LeagueConference => {
      const c = LeagueConference.withName(name);
      for (const [division, teams] of divisions) {
        const d = LeagueDivision.withName(division);
        for (const id of teams) d.addTeam(id);
        c.addDivision(d);
      }
      return c;
    };
    season.addConference(
      conference('East', [
        ['North', [0, 1]],
        ['South', [2, 3]],
      ]),
    );
    season.addConference(conference('West', [['West', [4, 5]]]));
    if (schedule) {
      const rng = Rng.fromSeed(31n);
      season.generateSchedule(
        {
          weeks: undefined,
          shift: undefined,
          permute: undefined,
          division_games: undefined,
          conference_games: undefined,
          cross_conference_games: undefined,
        },
        rng,
      );
      for (const week of [0, 1, 2]) season.simWeek(week, rng);
      rng.free();
    }
    return season;
  };
  const pre = build(false);
  const regular = build(true);
  const teams = new Map<number, SeasonTeam>();
  for (const [id, team] of pre.teams as Map<number, FootballTeam>) {
    teams.set(id, { ...team, color: COLORS[id % COLORS.length] } as SeasonTeam);
  }
  const values = (season: LeagueSeason): ConferencesFixture['preSeason'] => ({
    weeks: season.weeks as LeagueSeasonWeek[],
    conferences: season.conferences as ConferenceData[],
    standings: season.standings as [number, LeagueTeamRecord][],
  });
  const fixture: ConferencesFixture = {
    year: 2025,
    teams,
    preSeason: values(pre),
    regularSeason: values(regular),
  };
  pre.free();
  regular.free();
  return fixture;
}

export interface LeagueFixture {
  /**
   * 2023 (two playoff teams, so two miss) and 2024 (all four), played through the playoffs, as
   * `League.seasons` gives them.
   */
  seasons: SeasonData[];
  /** Their champions, as fbsim-core's `teamWonChampionship` says, by year. */
  champions: Map<number, string>;
  /** 2025 as `League.currentSeason` gives it: scheduled, with three of six weeks played. */
  current: SeasonData;
  /** 2025 complete, through the playoffs. */
  currentComplete: SeasonData;
  /** What fbsim-core's `LeagueSeason` says of each season of the first league, by year. */
  core: Map<number, { standings: [number, LeagueTeamRecord][]; inPlayoffs: number[] }>;
  /** What fbsim-core's `League` says of each team of the first league, by id. */
  history: Map<
    number,
    { playoffRecord: LeagueTeamRecord; championshipWins: number; championshipAppearances: number }
  >;
}

/**
 * A league's seasons as fbsim-core gives them: each season is played by fbsim-core, and the
 * league is read back with `League.fromJSON`, which checks every season.
 */
export function leagueFixture(): LeagueFixture {
  const names: [string, string, number, number][] = [
    ['Bears', 'CHI', 62, 72],
    ['Lions', 'DET', 68, 64],
    ['Packers', 'GB', 64, 60],
    ['Vikings', 'MIN', 56, 58],
  ];
  const champions = new Map<number, string>();
  const core: LeagueFixture['core'] = new Map();
  type Played = {
    value: object;
    champion?: string;
    standings: [number, LeagueTeamRecord][];
    inPlayoffs: number[];
  };
  const play = (seed: bigint, weeks: number | 'all', playoffTeams = 4): Played => {
    const rng = Rng.fromSeed(seed);
    const season = new LeagueSeason();
    names.forEach(([name, short, offense, defense], id) =>
      season.addTeam(id, FootballTeam.fromOveralls(name, short, offense, defense)),
    );
    season.generateSchedule(
      {
        weeks: 6,
        shift: undefined,
        permute: undefined,
        division_games: undefined,
        conference_games: undefined,
        cross_conference_games: undefined,
      },
      rng,
    );
    if (weeks === 'all') {
      season.simRegularSeason(rng);
      season.generatePlayoffs(
        {
          num_playoff_teams: playoffTeams,
          use_conference_brackets: false,
          playoff_teams_per_conference: 2,
          division_winners_guaranteed: false,
        },
        rng,
      );
      season.simPlayoffs(rng);
    } else {
      for (let week = 0; week < weeks; week++) season.simWeek(week, rng);
    }
    const champion = [0, 1, 2, 3].find((id) => season.teamWonChampionship(id));
    const value = season.toJSON() as object;
    const standings = season.standings as [number, LeagueTeamRecord][];
    const inPlayoffs = [0, 1, 2, 3].filter((id) => season.teamInPlayoffs(id));
    season.free();
    rng.free();
    return {
      value,
      champion: champion === undefined ? undefined : names[champion][0],
      standings,
      inPlayoffs,
    };
  };
  const leagueOf = (current: object, ...past: [number, Played][]): League =>
    League.fromJSON({
      teams: new Map(names.map((_, id) => [id, {}])),
      current_season: { ...current, year: 2025 },
      seasons: past.map(([year, { value, champion }]) => {
        if (champion) champions.set(year, champion);
        return { ...value, year };
      }),
    });
  const current = play(11n, 3);
  const past: [number, Played][] = [
    [2023, play(5n, 'all', 2)],
    [2024, play(9n, 'all')],
  ];
  for (const [year, { standings, inPlayoffs }] of [...past, [2025, current] as [number, Played]]) {
    core.set(year, { standings, inPlayoffs });
  }
  const league = leagueOf(current.value, ...past);
  const history: LeagueFixture['history'] = new Map(
    names.map((_, id) => [
      id,
      {
        playoffRecord: league.teamPlayoffRecord(id) as LeagueTeamRecord,
        championshipWins: league.teamChampionshipWins(id),
        championshipAppearances: league.teamChampionshipAppearances(id),
      },
    ]),
  );
  const complete = leagueOf(play(13n, 'all').value);
  const fixture: LeagueFixture = {
    seasons: league.seasons as SeasonData[],
    champions,
    current: league.currentSeason as SeasonData,
    currentComplete: complete.currentSeason as SeasonData,
    core,
    history,
  };
  league.free();
  complete.free();
  return fixture;
}

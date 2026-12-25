import type {
  LeagueSeasonPlayoffOptions,
  LeagueSeasonPlayoffs,
  LeagueSeasonScheduleOptions,
  LeagueTeamRecord,
  PlayoffPicture,
} from '@whatsacomputertho/fbsim-core/web';
import type { SeasonData } from '../components/core-stand-ins.js';
import type { SeasonPhase, SeasonSimIntent } from '../views/season-actions.js';
import type { SeasonTeam } from '../views/season-view.js';
import type { ConferenceFormDivision } from '../views/wact-conference-form-view.js';
import type { GameFile } from './game-file.js';

/*
 * The league backend `wact-league-sim` (layer 5) talks to. Every value it returns is
 * fbsim-core's, as the views take them; every call is asynchronous, so a server backend
 * (`ApiLeagueService`, later) fits the same interface. A call that fbsim-core refuses rejects
 * with an `Error` whose message is fbsim-core's.
 */

/** The open league, as the league-level views take it. */
export interface LeagueSnapshot {
  /** Each league team by id as it was in its most recent season, or null before its first. */
  teams: ReadonlyMap<number, SeasonTeam | null>;
  /** The current season, or null when the league has none. */
  current: SeasonData | null;
  /** The archived seasons, oldest first. */
  seasons: SeasonData[];
  /** Each league team's championship wins, by id. */
  championships: ReadonlyMap<number, number>;
}

/** One league team's history, as fbsim-core's `League` gives it. */
export interface LeagueTeamHistory {
  playoffRecord: LeagueTeamRecord;
  championshipWins: number;
  championshipAppearances: number;
}

/** One season, as the season views take it. */
export interface SeasonSnapshot {
  data: SeasonData;
  phase: SeasonPhase;
  standings: [number, LeagueTeamRecord][];
  /**
   * The playoff picture for the season's playoff options, once it has a schedule and options and
   * until it is complete; null otherwise, or when fbsim-core cannot give one for the options.
   */
  picture: PlayoffPicture | null;
  /** What the season was set up with; fbsim-core keeps none of it (request 19). */
  playoffOptions: LeagueSeasonPlayoffOptions | null;
  scheduleOptions: LeagueSeasonScheduleOptions | null;
  seed: number | null;
  /** The season it was copied from, or null. */
  copiedFrom: number | null;
}

/** Which matchup: a regular-season week's, or a playoff bracket's. Indexes count from 0. */
export type MatchupRef =
  | { kind: 'week'; week: number; matchup: number }
  | { kind: 'playoff'; bracket: number | 'winners'; round: number; matchup: number };

export interface LeagueService {
  /** Whether a league is open. */
  readonly isOpen: boolean;
  /** The open league's file name, or null for a league not yet saved. */
  readonly fileName: string | null;

  /** Starts a new, empty league. */
  createLeague(): Promise<void>;
  /** Opens a league file (the CLI's JSON). */
  openLeague(file: File): Promise<void>;
  /** Writes the open league to its file (or downloads it); resolves with the file name. */
  saveLeague(): Promise<string>;

  league(): Promise<LeagueSnapshot>;
  season(year: number): Promise<SeasonSnapshot>;
  teamHistory(id: number): Promise<LeagueTeamHistory>;
  /** A matchup's play-by-play when it was played this session, else null. */
  replay(year: number, ref: MatchupRef): Promise<GameFile | null>;

  addLeagueTeam(): Promise<number>;
  /** Starts the next season, copied from `copyFrom` when given; resolves with its year. */
  createSeason(copyFrom?: number): Promise<number>;
  addSeasonTeam(
    year: number,
    teamId: number | null,
    team: SeasonTeam,
    conference: number | null,
  ): Promise<number>;
  assignTeam(year: number, teamId: number, conference: number, division: number): Promise<void>;
  createConference(year: number, name: string, divisions: ConferenceFormDivision[]): Promise<void>;
  updateConference(
    year: number,
    conference: number,
    name: string,
    divisions: ConferenceFormDivision[],
  ): Promise<void>;
  generateSchedule(
    year: number,
    options: LeagueSeasonScheduleOptions,
    playoffs: LeagueSeasonPlayoffOptions,
    seed: number | null,
  ): Promise<void>;
  savePlayoffOptions(year: number, playoffs: LeagueSeasonPlayoffOptions): Promise<void>;
  previewPlayoffs(
    year: number,
    playoffs: LeagueSeasonPlayoffOptions,
  ): Promise<{ picture: PlayoffPicture | null; preview: LeagueSeasonPlayoffs }>;
  startPlayoffs(year: number, playoffs: LeagueSeasonPlayoffOptions): Promise<void>;
  simulate(intent: SeasonSimIntent): Promise<void>;
  /**
   * Plays a matchup play by play in its season, in these colors; resolves with its replay, or
   * null when the game was played but its play-by-play is not available (it shows its final).
   */
  playMatchup(
    year: number,
    ref: MatchupRef,
    colors: { home: string; away: string },
  ): Promise<GameFile | null>;
}

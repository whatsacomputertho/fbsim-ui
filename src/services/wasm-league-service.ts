import {
  FootballTeam,
  Game,
  GameSimulator,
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
  LeagueSeasonScheduleOptions,
  LeagueSeasonWeek,
  LeagueTeamRecord,
  PlayoffPicture,
  Drive,
} from '@whatsacomputertho/fbsim-core/web';
import type { ConferenceData, SeasonData } from '../components/core-stand-ins.js';
import { playoffsChampion, weekComplete } from '../components/core-stand-ins.js';
import type { TeamMark } from '../components/wact-team-mark.js';
import type { SeasonSimIntent } from '../views/season-actions.js';
import { seasonPhase } from '../views/season-view.js';
import type { SeasonTeam } from '../views/season-view.js';
import type { ConferenceFormDivision } from '../views/wact-conference-form-view.js';
import type { GameFile } from './game-file.js';
import type {
  LeagueService,
  LeagueSnapshot,
  LeagueTeamHistory,
  MatchupRef,
  SeasonSnapshot,
} from './league-service.js';
import type { MatchupConfig } from './types.js';

/*
 * The league in the browser, on fbsim-core's WASM build.
 *
 * TEMPORARY shape, until fbsim-core can carry a season through `League` from JS
 * (doc/fbsim-core-requests.md, requests 11, 17, 19 and 21): `League` cannot generate or play the
 * playoffs, and a `LeagueSeason` can neither be read back from JSON nor copied. So each season
 * is kept here as a live `LeagueSeason`, together with what it was built from (its teams and
 * conferences) and a log of every operation since, each run with its own random seed. Replaying
 * the log on a fresh season gives the same season again, which is how a season is copied (the
 * playoff preview) and rebuilt after a pre-season edit fbsim-core has no call for (placing a
 * team, editing a conference: requests 15 and 18). League-wide answers (championships, the
 * playoff record, the next season's year) come from a `League` assembled from the seasons'
 * JSON, so the rules stay fbsim-core's. Delete the log once the requests land.
 */

/** One operation on a season after its structure, with the seed it ran with. */
type SeasonOp =
  | { op: 'schedule'; options: LeagueSeasonScheduleOptions; seed: bigint }
  | { op: 'sim-week'; week: number; seed: bigint }
  | { op: 'sim-regular-season'; seed: bigint }
  | { op: 'play'; ref: MatchupRef; seed: bigint }
  | { op: 'playoffs'; options: LeagueSeasonPlayoffOptions; seed: bigint }
  | { op: 'sim-playoff-round'; seed: bigint }
  | { op: 'sim-playoffs'; seed: bigint };

interface SeasonState {
  year: number;
  /** The teams as added (fbsim-core's team JSON) and the conferences. */
  teams: Map<number, object>;
  conferences: ConferenceData[];
  ops: SeasonOp[];
  season: LeagueSeason;
  /** What fbsim-core does not keep in the season (request 19). */
  scheduleOptions: LeagueSeasonScheduleOptions | null;
  seed: number | null;
  playoffOptions: LeagueSeasonPlayoffOptions | null;
  copiedFrom: number | null;
  /** Play-by-play of the matchups played this session, by `refKey`. */
  replays: Map<string, GameFile>;
  /** The seed the playoffs will be generated with, once a preview has chosen it. */
  previewSeed?: bigint;
}

export interface WasmLeagueServiceOptions {
  /** Writes a saved league; by default the browser downloads it. */
  writeFile?: (name: string, text: string) => Promise<void>;
  /** The random seed for each operation; by default a random one. */
  nextSeed?: () => bigint;
}

const DEFAULT_COLORS = { home: '#1a5276', away: '#922b21' };

const refKey = (ref: MatchupRef): string =>
  ref.kind === 'week'
    ? `week/${ref.week}/${ref.matchup}`
    : `playoff/${ref.bracket}/${ref.round}/${ref.matchup}`;

const errorOf = (err: unknown): Error =>
  err instanceof Error ? err : new Error(String(err).replace(/^Error: /, ''));

/** `JSON.stringify` for fbsim-core values, whose maps reach JS as `Map`s. */
const fileText = (value: unknown): string =>
  JSON.stringify(value, (_key, v: unknown) => (v instanceof Map ? Object.fromEntries(v) : v), 2);

function randomSeed(): bigint {
  const words = new Uint32Array(2);
  crypto.getRandomValues(words);
  return (BigInt(words[0]) << 32n) | BigInt(words[1]);
}

async function download(name: string, text: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * The playoff picture for the options, or null when fbsim-core cannot give one for them.
 * TEMPORARY (doc/fbsim-core-requests.md, request 8): the binding takes only a team count, and
 * with two or more conferences it always gives a picture by conference, so the count is then
 * the teams per conference, even for playoffs in one combined bracket.
 */
function pictureOf(
  season: LeagueSeason,
  options: LeagueSeasonPlayoffOptions,
): PlayoffPicture | null {
  const byConference = (season.conferences as ConferenceData[]).length > 1;
  try {
    return season.playoffPicture(
      byConference ? options.playoff_teams_per_conference : options.num_playoff_teams,
    ) as PlayoffPicture;
  } catch {
    return null;
  }
}

/**
 * The play-by-play of a game a season just played, as the game sim shows it.
 *
 * TEMPORARY (doc/fbsim-core-requests.md, request 22): `LeagueSeason.simPlay` returns the game as
 * plain JSON, whose plays have no descriptions and whose drives have no totals or display text;
 * only a WASM `Game` gives those (`getDrive`), and a `Game` cannot be made from JSON. The season
 * plays each matchup with `GameSimulator.simPlay` from the matchup's context into a new `Game`,
 * so the same simulator on the same seed plays the same game into a `Game` the page can read.
 * The result is checked against the season's: when the final contexts differ, there is no
 * play-by-play (null) and the matchup shows its final, as for a simulated game.
 */
function mirrorGame(
  home: object,
  away: object,
  start: object,
  seed: bigint,
  final: object,
): Drive[] | null {
  const homeTeam = FootballTeam.fromJSON(home);
  const awayTeam = FootballTeam.fromJSON(away);
  const simulator = new GameSimulator();
  const game = new Game();
  const rng = Rng.fromSeed(seed);
  try {
    let context = start as { game_over: boolean };
    for (let plays = 0; plays < 10_000 && !context.game_over; plays++) {
      context = simulator.simPlay(homeTeam, awayTeam, context as never, game, rng) as never;
    }
    if (JSON.stringify(context) !== JSON.stringify(final)) return null;
    return Array.from({ length: game.driveCount }, (_, i) => game.getDrive(i) as Drive);
  } catch {
    return null;
  } finally {
    for (const value of [homeTeam, awayTeam, simulator, game, rng]) value.free();
  }
}

export class WasmLeagueService implements LeagueService {
  private ids: number[] | null = null;
  private marks = new Map<number, TeamMark>();
  private states: SeasonState[] = [];
  private currentYear: number | null = null;
  private _fileName: string | null = null;
  private readonly writeFile: (name: string, text: string) => Promise<void>;
  private readonly nextSeed: () => bigint;

  constructor(options: WasmLeagueServiceOptions = {}) {
    this.writeFile = options.writeFile ?? download;
    this.nextSeed = options.nextSeed ?? randomSeed;
  }

  get isOpen(): boolean {
    return this.ids !== null;
  }

  get fileName(): string | null {
    return this._fileName;
  }

  // ---- League ---------------------------------------------------------------------------

  async createLeague(): Promise<void> {
    this.close();
    this.ids = [];
  }

  async openLeague(file: File): Promise<void> {
    let league: League;
    try {
      league = League.fromJSON(JSON.parse(await file.text()));
    } catch (err) {
      throw new Error(
        `${file.name} could not be opened as a league: ${errorOf(err).message.replace(/^(Error: )+/, '')}`,
      );
    }
    league.free();
    // The seasons in a file cannot become live `LeagueSeason`s again (requests 11 and 21).
    throw new Error(
      `${file.name} is a league, but fbsim-core cannot yet continue a saved league in the browser.`,
    );
  }

  async saveLeague(): Promise<string> {
    const name = this._fileName ?? 'league.json';
    const text = this.withLeague((league) => fileText(league.toJSON()));
    await this.writeFile(name, text);
    this._fileName = name;
    return name;
  }

  async league(): Promise<LeagueSnapshot> {
    const ids = this.requireOpen();
    const data = this.states.map((state) => this.dataOf(state));
    const current = data.find((season) => season.year === this.currentYear) ?? null;
    const newestFirst = [...data].sort((a, b) => b.year - a.year);
    const teams = new Map<number, SeasonTeam | null>(
      ids.map((id) => [
        id,
        (newestFirst.find((season) => season.teams.has(id))?.teams.get(id) as SeasonTeam) ?? null,
      ]),
    );
    const championships = new Map(ids.map((id) => [id, this.history(id).championshipWins]));
    return {
      teams,
      current,
      seasons: data.filter((season) => season !== current),
      championships,
    };
  }

  async season(year: number): Promise<SeasonSnapshot> {
    const state = this.stateOf(year);
    const data = this.dataOf(state);
    const phase = seasonPhase(data);
    let picture: PlayoffPicture | null = null;
    if (state.playoffOptions && data.weeks.length > 0 && phase !== 'complete') {
      picture = pictureOf(state.season, state.playoffOptions);
    }
    return {
      data,
      phase,
      standings: state.season.standings as [number, LeagueTeamRecord][],
      picture,
      playoffOptions: state.playoffOptions,
      scheduleOptions: state.scheduleOptions,
      seed: state.seed,
      copiedFrom: state.copiedFrom,
    };
  }

  async teamHistory(id: number): Promise<LeagueTeamHistory> {
    if (!this.requireOpen().includes(id)) throw new Error('The league has no such team.');
    return this.history(id);
  }

  async replay(year: number, ref: MatchupRef): Promise<GameFile | null> {
    return this.stateOf(year).replays.get(refKey(ref)) ?? null;
  }

  async addLeagueTeam(): Promise<number> {
    const id = this.newLeagueTeamId();
    this.ids = [...this.requireOpen(), id];
    return id;
  }

  async createSeason(copyFrom?: number): Promise<number> {
    this.requireOpen();
    // fbsim-core decides whether a season may start and which year it is.
    const year = this.withLeague((league) => {
      league.addSeason();
      return (league.currentSeason as { year: number }).year;
    });
    const from = copyFrom === undefined ? null : this.stateOf(copyFrom);
    const teams = new Map<number, object>();
    if (from) {
      // The latest ratings: each team as it is in the season copied (request 19).
      for (const [id, team] of from.season.teams as Map<number, object>) teams.set(id, team);
    }
    const conferences: ConferenceData[] = from
      ? (from.season.conferences as ConferenceData[]).map((c) => ({
          name: c.name,
          divisions: c.divisions.map((d) => ({ name: d.name, teams: [...d.teams] })),
        }))
      : [];
    const state: SeasonState = {
      year,
      teams,
      conferences,
      ops: [],
      season: this.build(teams, conferences, []),
      scheduleOptions: from?.scheduleOptions ?? null,
      seed: null,
      playoffOptions: from?.playoffOptions ?? null,
      copiedFrom: from?.year ?? null,
      replays: new Map(),
    };
    this.states.push(state);
    this.currentYear = year;
    return year;
  }

  // ---- Pre-season structure ----------------------------------------------------------------

  async addSeasonTeam(
    year: number,
    teamId: number | null,
    team: SeasonTeam,
    conference: number | null,
  ): Promise<number> {
    const state = this.preSeason(year);
    const id = teamId ?? this.newLeagueTeamId();
    const { logo, color, ...core } = team;
    const teams = new Map([...state.teams, [id, core as object]]);
    const conferences = this.without(state.conferences, id);
    if (conference !== null) {
      const target = conferences[conference]?.divisions[0];
      if (!target) throw new Error('That conference has no division to join.');
      target.teams.push(id);
    }
    this.restructure(state, teams, conferences);
    if (teamId === null) this.ids = [...this.requireOpen(), id];
    this.marks.set(id, { logo, color });
    return id;
  }

  async assignTeam(
    year: number,
    teamId: number,
    conference: number,
    division: number,
  ): Promise<void> {
    const state = this.preSeason(year);
    const conferences = this.without(state.conferences, teamId);
    const target = conferences[conference]?.divisions[division];
    if (!target) throw new Error('That division is not in the season.');
    target.teams.push(teamId);
    this.restructure(state, state.teams, conferences);
  }

  async createConference(
    year: number,
    name: string,
    divisions: ConferenceFormDivision[],
  ): Promise<void> {
    const state = this.preSeason(year);
    this.restructure(state, state.teams, [
      ...state.conferences,
      { name, divisions: divisions.map((d) => ({ name: d.name, teams: [] })) },
    ]);
  }

  async updateConference(
    year: number,
    conference: number,
    name: string,
    divisions: ConferenceFormDivision[],
  ): Promise<void> {
    const state = this.preSeason(year);
    const old = state.conferences[conference];
    if (!old) throw new Error('That conference is not in the season.');
    this.restructure(
      state,
      state.teams,
      state.conferences.map((c, i) =>
        i === conference
          ? {
              name,
              divisions: divisions.map((d) => ({
                name: d.name,
                teams: d.index === null ? [] : [...(old.divisions[d.index]?.teams ?? [])],
              })),
            }
          : c,
      ),
    );
  }

  // ---- Playing the season ---------------------------------------------------------------------

  async generateSchedule(
    year: number,
    options: LeagueSeasonScheduleOptions,
    playoffs: LeagueSeasonPlayoffOptions,
    seed: number | null,
  ): Promise<void> {
    const state = this.preSeason(year);
    this.apply(state, {
      op: 'schedule',
      options,
      seed: seed === null ? this.nextSeed() : BigInt(seed),
    });
    state.scheduleOptions = options;
    state.seed = seed;
    state.playoffOptions = playoffs;
  }

  async savePlayoffOptions(year: number, playoffs: LeagueSeasonPlayoffOptions): Promise<void> {
    const state = this.stateOf(year);
    const phase = seasonPhase(this.dataOf(state));
    if (phase === 'playoffs' || phase === 'complete') {
      throw new Error('The playoffs have started, so their options can no longer change.');
    }
    state.playoffOptions = playoffs;
  }

  async previewPlayoffs(
    year: number,
    playoffs: LeagueSeasonPlayoffOptions,
  ): Promise<{ picture: PlayoffPicture | null; preview: LeagueSeasonPlayoffs }> {
    const state = this.stateOf(year);
    // fbsim-core has no preview (request 17): generate the bracket on a copy of the season,
    // with the seed the real start will use, so both agree.
    const seed = this.playoffSeed(state);
    const copy = this.build(state.teams, state.conferences, state.ops);
    try {
      const picture = pictureOf(copy, playoffs);
      this.run(copy, { op: 'playoffs', options: playoffs, seed });
      return { picture, preview: copy.playoffs as LeagueSeasonPlayoffs };
    } catch (err) {
      throw errorOf(err);
    } finally {
      copy.free();
    }
  }

  async startPlayoffs(year: number, playoffs: LeagueSeasonPlayoffOptions): Promise<void> {
    const state = this.stateOf(year);
    this.apply(state, { op: 'playoffs', options: playoffs, seed: this.playoffSeed(state) });
    state.playoffOptions = playoffs;
    state.previewSeed = undefined;
  }

  async simulate(intent: SeasonSimIntent): Promise<void> {
    const state = this.stateOf(intent.year);
    const seed = this.nextSeed();
    if (intent.type === 'season-sim-week') {
      this.apply(state, { op: 'sim-week', week: intent.week - 1, seed });
    } else if (intent.type === 'season-sim-regular-season') {
      this.apply(state, { op: 'sim-regular-season', seed });
    } else if (intent.type === 'season-sim-playoff-round') {
      this.apply(state, { op: 'sim-playoff-round', seed });
    } else {
      this.apply(state, { op: 'sim-playoffs', seed });
    }
  }

  async playMatchup(
    year: number,
    ref: MatchupRef,
    colors: { home: string; away: string },
  ): Promise<GameFile | null> {
    const state = this.stateOf(year);
    const before = this.matchupOf(state.season, ref);
    if (before.context.game_over) throw new Error('That game has been played.');
    const teams = state.season.teams as Map<number, object>;
    const home = teams.get(before.home_team);
    const away = teams.get(before.away_team);
    if (!home || !away) throw new Error('That game’s teams are not in the season.');
    const seed = this.nextSeed();
    this.apply(state, { op: 'play', ref, seed });
    const matchup = this.matchupOf(state.season, ref);
    const drives = mirrorGame(home, away, before.context, seed, matchup.context);
    if (!drives) return null;
    const side = (team: object, id: number, color: string): MatchupConfig['home'] =>
      ({
        ...team,
        logo: this.marks.get(id)?.logo ?? '',
        color,
      }) as unknown as MatchupConfig['home'];
    const replay: GameFile = {
      version: 1,
      matchupConfig: {
        home: side(home, matchup.home_team, colors.home || DEFAULT_COLORS.home),
        away: side(away, matchup.away_team, colors.away || DEFAULT_COLORS.away),
      },
      drives,
      finalContext: matchup.context,
      homeStats: matchup.home_stats!,
      awayStats: matchup.away_stats!,
    };
    state.replays.set(refKey(ref), replay);
    return replay;
  }

  // ---- Internals ------------------------------------------------------------------------------

  /**
   * A league team's playoff record and championships across the seasons it played.
   *
   * TEMPORARY (doc/fbsim-core-requests.md, request 23): `League.teamPlayoffRecord`,
   * `teamChampionshipWins` and `teamChampionshipAppearances` ask every season about the team,
   * and a season refuses a team it does not have, so they fail as soon as a league team sits out
   * a season, or a new season has no teams yet. Each season the team is in answers for itself
   * instead, with fbsim-core's own season calls, and the answers are added up.
   */
  private history(id: number): LeagueTeamHistory {
    const result: LeagueTeamHistory = {
      playoffRecord: { wins: 0, losses: 0, ties: 0 },
      championshipWins: 0,
      championshipAppearances: 0,
    };
    for (const { season } of this.states) {
      if (!(season.teams as Map<number, unknown>).has(id)) continue;
      try {
        const record = season.playoffRecord(id) as LeagueTeamRecord;
        result.playoffRecord.wins += record.wins;
        result.playoffRecord.losses += record.losses;
        result.playoffRecord.ties += record.ties;
        if (season.teamInChampionship(id)) result.championshipAppearances++;
        if (season.teamWonChampionship(id)) result.championshipWins++;
      } catch (err) {
        throw errorOf(err);
      }
    }
    return result;
  }

  private close(): void {
    for (const state of this.states) state.season.free();
    this.states = [];
    this.ids = null;
    this.marks.clear();
    this.currentYear = null;
    this._fileName = null;
  }

  private requireOpen(): number[] {
    if (this.ids === null) throw new Error('No league is open.');
    return this.ids;
  }

  private stateOf(year: number): SeasonState {
    this.requireOpen();
    const state = this.states.find((s) => s.year === year);
    if (!state) throw new Error(`The league has no ${year} season.`);
    return state;
  }

  private preSeason(year: number): SeasonState {
    const state = this.stateOf(year);
    if (state.ops.length > 0) throw new Error('The season has its schedule, so its teams are set.');
    return state;
  }

  /** The season as the views take it: fbsim-core's JSON, its year, and each team's mark. */
  private dataOf(state: SeasonState): SeasonData {
    const json = state.season.toJSON() as Omit<SeasonData, 'year'>;
    const teams = new Map<number, SeasonTeam>();
    for (const [id, team] of json.teams as Map<number, object>) {
      teams.set(id, { ...team, ...this.marks.get(id) } as SeasonTeam);
    }
    return { ...json, year: state.year, teams } as SeasonData;
  }

  /** Runs `fn` on a `League` assembled from the seasons, so league-wide rules are fbsim-core's. */
  private withLeague<T>(fn: (league: League) => T): T {
    const ids = this.requireOpen();
    const json = (state: SeasonState): object => ({
      ...(state.season.toJSON() as object),
      year: state.year,
    });
    const current = this.states.find((s) => s.year === this.currentYear);
    let league: League;
    try {
      league = League.fromJSON({
        teams: new Map(ids.map((id) => [id, {}])),
        current_season: current ? json(current) : null,
        seasons: this.states.filter((s) => s !== current).map(json),
      });
    } catch (err) {
      throw errorOf(err);
    }
    try {
      return fn(league);
    } catch (err) {
      throw errorOf(err);
    } finally {
      league.free();
    }
  }

  /** The id fbsim-core gives the next league team. */
  private newLeagueTeamId(): number {
    return this.withLeague((league) => {
      const before = new Set((league.teams as Map<number, unknown>).keys());
      league.addTeam();
      const id = [...(league.teams as Map<number, unknown>).keys()].find((key) => !before.has(key));
      if (id === undefined) throw new Error('The league could not add a team.');
      return id;
    });
  }

  private without(conferences: readonly ConferenceData[], id: number): ConferenceData[] {
    return conferences.map((c) => ({
      name: c.name,
      divisions: c.divisions.map((d) => ({ name: d.name, teams: d.teams.filter((t) => t !== id) })),
    }));
  }

  /** Rebuilds a pre-season with new teams or conferences; fbsim-core checks the result. */
  private restructure(
    state: SeasonState,
    teams: Map<number, object>,
    conferences: ConferenceData[],
  ): void {
    const season = this.build(teams, conferences, []);
    state.season.free();
    state.season = season;
    state.teams = teams;
    state.conferences = conferences;
  }

  /** A season from its structure and operations; throws fbsim-core's refusal. */
  private build(
    teams: ReadonlyMap<number, object>,
    conferences: readonly ConferenceData[],
    ops: readonly SeasonOp[],
  ): LeagueSeason {
    const season = new LeagueSeason();
    try {
      for (const [id, team] of teams) season.addTeam(id, FootballTeam.fromJSON(team));
      for (const data of conferences) {
        const conference = LeagueConference.withName(data.name);
        for (const { name, teams: members } of data.divisions) {
          const division = LeagueDivision.withName(name);
          for (const id of members) division.addTeam(id);
          conference.addDivision(division);
        }
        season.addConference(conference);
      }
      for (const op of ops) this.run(season, op);
      return season;
    } catch (err) {
      season.free();
      throw errorOf(err);
    }
  }

  /** Runs an operation on the live season and logs it; returns a played game's log. */
  private apply(state: SeasonState, op: SeasonOp): { drives: Drive[] } | null {
    const result = this.run(state.season, op);
    state.ops.push(op);
    return result;
  }

  private run(season: LeagueSeason, op: SeasonOp): { drives: Drive[] } | null {
    const rng = Rng.fromSeed(op.seed);
    try {
      switch (op.op) {
        case 'schedule':
          season.generateSchedule(op.options, rng);
          return null;
        case 'sim-week':
          season.simWeek(op.week, rng);
          return null;
        case 'sim-regular-season':
          season.simRegularSeason(rng);
          return null;
        case 'playoffs':
          season.generatePlayoffs(op.options, rng);
          return null;
        case 'sim-playoffs':
          season.simPlayoffs(rng);
          return null;
        case 'sim-playoff-round':
          this.simPlayoffRound(season, rng);
          return null;
        case 'play':
          return this.play(season, op.ref, rng);
      }
    } catch (err) {
      throw errorOf(err);
    } finally {
      rng.free();
    }
  }

  /** Plays the current round: each conference bracket's, or the winners bracket's. */
  private simPlayoffRound(season: LeagueSeason, rng: Rng): void {
    const playoffs = season.playoffs as LeagueSeasonPlayoffs;
    const winners = playoffs.winners_bracket ?? [];
    if (winners.length > 0) {
      season.simWinnersBracketRound(winners.length - 1, rng);
    } else if (playoffs.conference_brackets.size > 1) {
      for (const [conference, rounds] of playoffs.conference_brackets) {
        season.simPlayoffConferenceRound(conference, rounds.length - 1, rng);
      }
    } else {
      season.simPlayoffRound((playoffs.conference_brackets.get(0) ?? []).length - 1, rng);
    }
    this.nextRound(season, rng);
  }

  /** Once every bracket's latest round is played and there is no champion, the next round. */
  private nextRound(season: LeagueSeason, rng: Rng): void {
    const playoffs = season.playoffs as LeagueSeasonPlayoffs;
    if (playoffsChampion(playoffs) !== null) return;
    const winners = playoffs.winners_bracket ?? [];
    const latest =
      winners.length > 0
        ? [winners[winners.length - 1]]
        : [...playoffs.conference_brackets.values()].map((rounds) => rounds[rounds.length - 1]);
    if (latest.every((round) => round && weekComplete(round))) season.generateNextPlayoffRound(rng);
  }

  /** Plays a matchup play by play to the end; returns its game log. */
  private play(season: LeagueSeason, ref: MatchupRef, rng: Rng): { drives: Drive[] } {
    for (let plays = 0; plays < 10_000; plays++) {
      const game = (
        ref.kind === 'week'
          ? season.simPlay(ref.week, ref.matchup, rng)
          : ref.bracket === 'winners'
            ? season.simWinnersBracketPlay(ref.round, ref.matchup, rng)
            : season.simPlayoffPlay(ref.bracket, ref.round, ref.matchup, rng)
      ) as { drives: Drive[] } | undefined;
      if (game) {
        if (ref.kind === 'playoff') this.nextRound(season, rng);
        return game;
      }
    }
    throw new Error('The game did not finish.');
  }

  private matchupOf(season: LeagueSeason, ref: MatchupRef): LeagueSeasonMatchup {
    let week: LeagueSeasonWeek | undefined;
    if (ref.kind === 'week') {
      week = (season.weeks as LeagueSeasonWeek[])[ref.week];
    } else {
      const playoffs = season.playoffs as LeagueSeasonPlayoffs;
      const rounds =
        ref.bracket === 'winners'
          ? (playoffs.winners_bracket ?? [])
          : (playoffs.conference_brackets.get(ref.bracket) ?? []);
      week = rounds[ref.round];
    }
    const matchup = week?.matchups[ref.matchup];
    if (!matchup) throw new Error('That matchup is not in the season.');
    return matchup;
  }

  /** The seed the season's playoffs are generated with: the same for a preview and the start. */
  private playoffSeed(state: SeasonState): bigint {
    state.previewSeed ??= this.nextSeed();
    return state.previewSeed;
  }
}

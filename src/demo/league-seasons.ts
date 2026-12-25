import {
  FootballTeam,
  League,
  LeagueConference,
  LeagueDivision,
  LeagueSeason,
  Rng,
} from '@whatsacomputertho/fbsim-core/web';
import type { LeagueTeamRecord } from '@whatsacomputertho/fbsim-core/web';
import type { SeasonData } from '../components/core-stand-ins.js';
import type { SeasonTeam } from '../views/season-view.js';
import type { SeasonCreateIntent } from '../views/wact-season-list-view.js';

/*
 * The league the season list demo shows, standing in for the league page (layer 5): four
 * teams, 2023 and 2024 played through the playoffs, and a current 2025 season. Each season is
 * played by fbsim-core, and the league is read back with `League.fromJSON`, which checks every
 * season. The page answers "+ New Season" with `League.addSeason()`, copying the teams and
 * conferences with fbsim-core's own calls (the settings cannot be copied: request 19), and
 * "+ Add Team" with `League.addTeam()`.
 */
const TEAMS: readonly [string, string, number, number][] = [
  ['Bears', 'CHI', 62, 72],
  ['Lions', 'DET', 68, 64],
  ['Packers', 'GB', 64, 60],
  ['Vikings', 'MIN', 56, 58],
];

/** A season of the four teams, scheduled, then played `weeks` weeks or `all` the way. */
function play(seed: bigint, weeks: number | 'all', playoffTeams = 4): object {
  const rng = Rng.fromSeed(seed);
  const season = new LeagueSeason();
  TEAMS.forEach(([name, short, offense, defense], id) =>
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
  const value = season.toJSON() as object;
  season.free();
  rng.free();
  return value;
}

let league: League;

/**
 * Starts the demo league: its current season `under-way`, `complete`, or `none`; or `empty`, a
 * new league with no teams and no seasons.
 */
export function startLeague(current: 'under-way' | 'complete' | 'none' | 'empty'): void {
  if (current === 'empty') {
    league = new League();
    return;
  }
  const season =
    current === 'none'
      ? null
      : {
          ...play(current === 'complete' ? 13n : 11n, current === 'complete' ? 'all' : 3),
          year: 2025,
        };
  league = League.fromJSON({
    teams: new Map(TEAMS.map((_, id) => [id, {}])),
    current_season: season,
    seasons: [
      { ...play(5n, 'all', 2), year: 2023 },
      { ...play(9n, 'all'), year: 2024 },
    ],
  });
}

/** What the season list takes, as the league gives it. */
export function leagueValues(): { current: SeasonData | null; seasons: SeasonData[] } {
  return {
    current: (league.currentSeason as SeasonData | undefined) ?? null,
    seasons: league.seasons as SeasonData[],
  };
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Starts the next season as the league page would: `League.addSeason()`, then with `copyFrom`
 * that season's teams and conferences added to it. Resolves with fbsim-core's refusal (a season
 * still in progress), or nothing; `fail` stands in for a backend failure.
 */
export async function createSeason(
  intent: SeasonCreateIntent,
  fail = false,
): Promise<string | undefined> {
  await wait(500);
  if (fail) return 'The league could not start the season. Try again.';
  try {
    const { current, seasons } = leagueValues();
    const from = [...seasons, ...(current ? [current] : [])].find(
      (season) => season.year === intent.copyFrom,
    );
    league.addSeason();
    if (from) {
      for (const [id, team] of from.teams) league.addSeasonTeam(id, FootballTeam.fromJSON(team));
      for (const data of from.conferences) {
        const conference = LeagueConference.withName(data.name);
        for (const { name, teams } of data.divisions) {
          const division = LeagueDivision.withName(name);
          for (const id of teams) division.addTeam(id);
          conference.addDivision(division);
        }
        league.addConference(conference);
      }
    }
  } catch (err) {
    return String(err).replace(/^Error: /, '');
  }
  return undefined;
}

/** Every season of the league, archived and current. */
function allSeasons(): SeasonData[] {
  const { current, seasons } = leagueValues();
  return current ? [...seasons, current] : seasons;
}

/**
 * Each league team as it was in its most recent season, or null before its first: what
 * `League.latestTeam` would give (request 14), found here by scanning the seasons.
 */
export function latestTeams(): Map<number, SeasonTeam | null> {
  const newestFirst = allSeasons().sort((a, b) => b.year - a.year);
  return new Map(
    [...(league.teams as Map<number, object>).keys()].map((id) => [
      id,
      (newestFirst.find((season) => season.teams.has(id))?.teams.get(id) as SeasonTeam) ?? null,
    ]),
  );
}

/** What the league teams view takes, as the league gives it. */
export function leagueTeamsValues(): {
  teams: Map<number, SeasonTeam | null>;
  seasons: SeasonData[];
  championships: Map<number, number>;
} {
  const teams = latestTeams();
  return {
    teams,
    seasons: allSeasons(),
    championships: new Map([...teams.keys()].map((id) => [id, league.teamChampionshipWins(id)])),
  };
}

/** What the league team view takes for one team, as the league gives it. */
export function leagueTeamValues(id: number): {
  latest: SeasonTeam | null;
  seasons: SeasonData[];
  playoffRecord: LeagueTeamRecord;
  championshipWins: number;
  championshipAppearances: number;
} {
  return {
    latest: latestTeams().get(id) ?? null,
    seasons: allSeasons(),
    playoffRecord: league.teamPlayoffRecord(id) as LeagueTeamRecord,
    championshipWins: league.teamChampionshipWins(id),
    championshipAppearances: league.teamChampionshipAppearances(id),
  };
}

/** Adds a bare league team as the league page would; `fail` stands in for a backend failure. */
export async function addLeagueTeam(fail = false): Promise<string | undefined> {
  await wait(500);
  if (fail) return 'The league could not add a team. Try again.';
  try {
    league.addTeam();
  } catch (err) {
    return String(err).replace(/^Error: /, '');
  }
  return undefined;
}

/**
 * Saves the league as the page would: `League.toJSON()` is what it writes to the file (the demo
 * keeps it). `fail` stands in for a file that cannot be written.
 */
export async function saveLeague(fail = false): Promise<string | undefined> {
  await wait(500);
  if (fail) return 'The league file could not be written. Try again.';
  saved = league.toJSON() as object;
  return undefined;
}

/** What the last save wrote, or null before one. */
export let saved: object | null = null;

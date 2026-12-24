import {
  FootballTeam,
  LeagueConference,
  LeagueDivision,
  LeagueSeason,
  Rng,
} from '@whatsacomputertho/fbsim-core/web';
import type {
  LeagueSeasonWeek,
  LeagueTeamRecord,
  PlayoffPictureEntry,
  PlayoffPicture,
} from '@whatsacomputertho/fbsim-core/web';
import type { ConferenceData } from '../components/core-stand-ins.js';
import type { SeasonSimIntent } from '../components/league/season-actions.js';
import type { SeasonTeamIntent } from '../components/league/season-teams.js';
import type { SeasonTeam } from '../components/league/season-view.js';
import { markOf } from './shared.js';

/*
 * The league the team demos show, standing in for the league page (layer 5): eight league
 * teams, a 2025 season of all eight in two conferences played to the middle of week 6, and a
 * 2026 pre-season holding six of them. Both are live fbsim-core seasons; the page answers the
 * views' intents with fbsim-core's own calls.
 */
export const YEAR = 2025;
export const NEXT_YEAR = 2026;

const LEAGUE: readonly (readonly [string, string, number, number])[] = [
  ['Packers', 'GB', 70, 58],
  ['Bears', 'CHI', 62, 70],
  ['Lions', 'DET', 66, 64],
  ['Vikings', 'MIN', 68, 60],
  ['Steelers', 'PIT', 64, 68],
  ['Ravens', 'BAL', 69, 63],
  ['Patriots', 'NE', 60, 62],
  ['Browns', 'CLE', 58, 61],
];

/** Each league team's ratings and name as fbsim-core has them, with its demo logo and color. */
const leagueTeams = new Map<number, SeasonTeam>();
LEAGUE.forEach(([name, short, offense, defense], id) => {
  const team = FootballTeam.fromOveralls(name, short, offense, defense);
  leagueTeams.set(id, { ...(team.toJSON() as object), ...markOf(id) } as unknown as SeasonTeam);
  team.free();
});

/** Builds a season of the given teams and conferences: fbsim-core has no call to move a team. */
function seasonOf(teams: Map<number, SeasonTeam>, conferences: ConferenceData[]): LeagueSeason {
  const season = new LeagueSeason();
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
  return season;
}

// The 2025 season, under way.
const rng = Rng.fromSeed(5n);
const current = seasonOf(leagueTeams, [
  { name: 'East', divisions: [{ name: 'North', teams: [0, 1, 2, 3] }] },
  { name: 'West', divisions: [{ name: 'South', teams: [4, 5, 6, 7] }] },
]);
current.generateSchedule(
  {
    weeks: 8,
    shift: undefined,
    permute: undefined,
    division_games: 2,
    conference_games: undefined,
    cross_conference_games: 1,
  },
  rng,
);
for (let week = 0; week < 5; week++) current.simWeek(week, rng);
current.simMatchup(5, 0, rng);

// The 2026 pre-season: six teams, rebuilt whenever a team is placed or added.
let nextTeams = new Map([...leagueTeams].filter(([id]) => id < 6));
let nextConferences: ConferenceData[] = [
  { name: 'East', divisions: [{ name: 'North', teams: [0, 1, 2] }] },
  { name: 'West', divisions: [{ name: 'South', teams: [3, 4, 5] }] },
];
let next = seasonOf(nextTeams, nextConferences);

/** What a season view takes, as fbsim-core gives it. */
export interface SeasonValues {
  year: number;
  weeks: LeagueSeasonWeek[];
  teams: Map<number, SeasonTeam>;
  conferences: ConferenceData[];
  standings: [number, LeagueTeamRecord][];
}

function valuesOf(season: LeagueSeason, year: number): SeasonValues {
  const teams = new Map<number, SeasonTeam>();
  for (const [id] of season.teams as Map<number, FootballTeam>) {
    const team = leagueTeams.get(id);
    if (team) teams.set(id, team);
  }
  return {
    year,
    weeks: season.weeks as LeagueSeasonWeek[],
    teams,
    conferences: season.conferences as ConferenceData[],
    standings: season.standings as [number, LeagueTeamRecord][],
  };
}

export function currentSeason(): SeasonValues {
  return valuesOf(current, YEAR);
}

export function preSeason(): SeasonValues {
  return valuesOf(next, NEXT_YEAR);
}

/** A team's entry in the 2025 playoff picture (two teams from each conference). */
export function pictureEntry(teamId: number): PlayoffPictureEntry | null {
  const picture = current.playoffPicture(2) as PlayoffPicture;
  return picture.entries.find((entry) => entry.team_id === teamId) ?? null;
}

/** Every league team as it was in its most recent season (each played 2025). */
export function leagueTeamsLatest(): Map<number, SeasonTeam | null> {
  return new Map(leagueTeams);
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Plays a simulate intent in the 2025 season; resolves with an error message, or nothing. */
export async function simulate(intent: SeasonSimIntent, fail = false): Promise<string | undefined> {
  await wait(600);
  if (fail) return 'The league could not simulate. Try again.';
  try {
    if (intent.type === 'season-sim-week') current.simWeek(intent.week - 1, rng);
    else if (intent.type === 'season-sim-regular-season') current.simRegularSeason(rng);
    else return 'The playoffs are not part of this demo.';
  } catch (err) {
    return String(err);
  }
  return undefined;
}

/**
 * Applies a season team intent to the 2026 pre-season: places a team in another division, or
 * adds one. Resolves with an error message, or nothing.
 */
export async function changeTeams(
  intent: SeasonTeamIntent,
  fail = false,
): Promise<string | undefined> {
  await wait(400);
  if (fail) return 'The league could not save the change. Try again.';
  const without = (id: number): ConferenceData[] =>
    nextConferences.map((c) => ({
      ...c,
      divisions: c.divisions.map((d) => ({ ...d, teams: d.teams.filter((t) => t !== id) })),
    }));
  let id: number;
  let conference: number;
  let division: number;
  if (intent.type === 'season-team-assign') {
    ({ teamId: id, conference, division } = intent);
  } else {
    id = intent.teamId ?? Math.max(...leagueTeams.keys()) + 1;
    leagueTeams.set(id, intent.team);
    nextTeams = new Map([...nextTeams, [id, intent.team]]);
    conference = intent.conference ?? 0;
    division = 0;
  }
  const conferences = without(id);
  conferences[conference]?.divisions[division]?.teams.push(id);
  nextConferences = conferences;
  next.free();
  next = seasonOf(nextTeams, nextConferences);
  return undefined;
}

import {
  FootballTeam,
  LeagueConference,
  LeagueDivision,
  LeagueSeason,
  Rng,
} from '@whatsacomputertho/fbsim-core/web';
import type { LeagueSeasonWeek, LeagueTeamRecord } from '@whatsacomputertho/fbsim-core/web';
import type { ConferenceData } from '../components/core-stand-ins.js';
import type { ConferenceFormIntent } from '../views/wact-conference-form-view.js';
import type { SeasonTeamIntent } from '../views/season-teams.js';
import type { SeasonTeam } from '../views/season-view.js';
import { markOf } from './shared.js';

/*
 * The season the conference demos show, standing in for the league page (layer 5): a 2025
 * pre-season where East has a North and a South division, West one division, and Falcons are
 * in no division yet; or the same season scheduled and part-played. fbsim-core cannot change a
 * conference or move a team once they are added (doc/fbsim-core-requests.md, requests 15 and
 * 18), so the page rebuilds the season with fbsim-core after each change.
 */
export const YEAR = 2025;

const TEAMS: readonly [string, string, number, number][] = [
  ['Bears', 'CHI', 62, 70],
  ['Vikings', 'MIN', 68, 60],
  ['Lions', 'DET', 66, 64],
  ['Packers', 'GB', 70, 58],
  ['Saints', 'NO', 64, 61],
  ['Rams', 'LAR', 58, 66],
  ['Falcons', 'ATL', 59, 63],
];

let conferences: ConferenceData[] = [
  {
    name: 'East',
    divisions: [
      { name: 'North', teams: [0, 1] },
      { name: 'South', teams: [2, 3] },
    ],
  },
  { name: 'West', divisions: [{ name: 'West', teams: [4, 5] }] },
];

/** Starts the demo with every division empty (`fresh`) or every team in North (`full`). */
export function startWith(start: 'fresh' | 'full'): void {
  conferences = conferences.map((conference, c) => ({
    ...conference,
    divisions: conference.divisions.map((division, d) => ({
      ...division,
      teams: start === 'full' && c === 0 && d === 0 ? TEAMS.map((_, id) => id) : [],
    })),
  }));
}

/** The season as fbsim-core builds it: the pre-season, or scheduled with three weeks played. */
function build(played: boolean): LeagueSeason {
  const season = new LeagueSeason();
  TEAMS.forEach(([name, short, offense, defense], id) => {
    // A played season leaves out the team in no division, which the core cannot schedule.
    if (played && !conferences.some((c) => c.divisions.some((d) => d.teams.includes(id)))) return;
    season.addTeam(id, FootballTeam.fromOveralls(name, short, offense, defense));
  });
  for (const data of conferences) {
    const conference = LeagueConference.withName(data.name);
    for (const { name, teams } of data.divisions) {
      const division = LeagueDivision.withName(name);
      for (const id of teams) division.addTeam(id);
      conference.addDivision(division);
    }
    season.addConference(conference);
  }
  if (played) {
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
}

/** What the conference views take, read from a season fbsim-core built. */
export function seasonValues(played = false): {
  weeks: LeagueSeasonWeek[];
  teams: Map<number, SeasonTeam>;
  conferences: ConferenceData[];
  standings: [number, LeagueTeamRecord][];
} {
  const season = build(played);
  const teams = new Map<number, SeasonTeam>();
  for (const [id, team] of season.teams as Map<number, FootballTeam>) {
    teams.set(id, { ...team, ...markOf(id) } as SeasonTeam);
  }
  const values = {
    weeks: season.weeks as LeagueSeasonWeek[],
    teams,
    conferences: season.conferences as ConferenceData[],
    standings: season.standings as [number, LeagueTeamRecord][],
  };
  season.free();
  return values;
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Applies a conference form or assign intent to the pre-season, as the league page would.
 * Resolves with an error message when fbsim-core refuses the rebuilt season, or when `fail`.
 */
export async function change(
  intent: ConferenceFormIntent | SeasonTeamIntent,
  fail = false,
): Promise<string | undefined> {
  await wait(500);
  if (fail) return 'The league could not save the change. Try again.';
  let next: ConferenceData[];
  if (intent.type === 'season-team-assign') {
    next = conferences.map((c) => ({
      ...c,
      divisions: c.divisions.map((d) => ({
        ...d,
        teams: d.teams.filter((id) => id !== intent.teamId),
      })),
    }));
    next[intent.conference]?.divisions[intent.division]?.teams.push(intent.teamId);
  } else if (intent.type === 'conference-create') {
    next = [
      ...conferences,
      { name: intent.name, divisions: intent.divisions.map((d) => ({ name: d.name, teams: [] })) },
    ];
  } else if (intent.type === 'conference-update') {
    const old = conferences[intent.conference];
    next = conferences.map((c, i) =>
      i === intent.conference
        ? {
            name: intent.name,
            divisions: intent.divisions.map((d) => ({
              name: d.name,
              teams: d.index === null ? [] : [...(old.divisions[d.index]?.teams ?? [])],
            })),
          }
        : c,
    );
  } else {
    return 'This demo does not add teams.';
  }
  const previous = conferences;
  conferences = next;
  try {
    build(false).free();
  } catch (err) {
    conferences = previous;
    return String(err);
  }
  return undefined;
}

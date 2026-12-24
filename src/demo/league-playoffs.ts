import {
  FootballTeam,
  LeagueConference,
  LeagueDivision,
  LeagueSeason,
  Rng,
} from '@whatsacomputertho/fbsim-core/web';
import type {
  LeagueSeasonPlayoffOptions,
  LeagueSeasonPlayoffs,
  LeagueSeasonWeek,
  PlayoffPicture,
} from '@whatsacomputertho/fbsim-core/web';
import type { ConferenceData } from '../components/core-stand-ins.js';
import type { SeasonSimIntent } from '../views/season-actions.js';
import type { SeasonTeam } from '../views/season-view.js';
import { markOf } from './shared.js';

/*
 * The seasons the playoff view demos show, standing in for the league page (layer 5). Every
 * season is built, scheduled and played by fbsim-core from fixed seeds, so building one again
 * gives the same season: the start playoffs demo previews a format on such a copy.
 */
export const YEAR = 2025;

/** Name, short name, offense and defense overall; East is the first four, West the rest. */
const TEAMS: readonly [string, string, number, number][] = [
  ['Bears', 'CHI', 62, 72],
  ['Lions', 'DET', 68, 64],
  ['Packers', 'GB', 64, 60],
  ['Vikings', 'MIN', 56, 58],
  ['Steelers', 'PIT', 70, 68],
  ['Ravens', 'BAL', 66, 62],
  ['Patriots', 'NE', 60, 61],
  ['Browns', 'CLE', 55, 57],
];

/** A season of four teams, or of eight in an East and a West conference. */
export function buildSeason(conferences: boolean): { season: LeagueSeason; rng: Rng } {
  const rng = Rng.fromSeed(conferences ? 21n : 7n);
  const season = new LeagueSeason();
  TEAMS.slice(0, conferences ? 8 : 4).forEach(([name, short, offense, defense], id) => {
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
}

/** The same season with its regular season played. */
export function playedSeason(conferences: boolean): { season: LeagueSeason; rng: Rng } {
  const built = buildSeason(conferences);
  built.season.simRegularSeason(built.rng);
  return built;
}

/** The options each demo starts from: four teams, or conference brackets of two. */
export function demoOptions(conferences: boolean): LeagueSeasonPlayoffOptions {
  return conferences
    ? {
        num_playoff_teams: 4,
        use_conference_brackets: true,
        playoff_teams_per_conference: 2,
        division_winners_guaranteed: false,
      }
    : {
        num_playoff_teams: 4,
        use_conference_brackets: false,
        playoff_teams_per_conference: 2,
        division_winners_guaranteed: false,
      };
}

/** The team count `LeagueSeason.playoffPicture` takes for the options. */
export function pictureCount(season: LeagueSeason, options: LeagueSeasonPlayoffOptions): number {
  const conferences = (season.conferences as ConferenceData[]).length;
  return conferences > 1 && options.use_conference_brackets
    ? options.playoff_teams_per_conference
    : options.num_playoff_teams;
}

/** What the views are set with, read from the live season. */
export function seasonValues(season: LeagueSeason): {
  weeks: LeagueSeasonWeek[];
  teams: Map<number, SeasonTeam>;
  conferences: ConferenceData[];
} {
  const teams = new Map<number, SeasonTeam>();
  for (const [id, team] of season.teams as Map<number, FootballTeam>) {
    teams.set(id, { ...team, ...markOf(id) } as SeasonTeam);
  }
  return {
    weeks: season.weeks as LeagueSeasonWeek[],
    teams,
    conferences: season.conferences as ConferenceData[],
  };
}

/** The seed every generated bracket uses, so a preview and the real start agree. */
export const PLAYOFF_SEED = 3n;

/**
 * What the options would give, worked out on a fresh copy of the played season: the seeds'
 * picture and the bracket, as the league page would answer a preview until fbsim-core has one.
 */
export function previewPlayoffs(
  conferences: boolean,
  options: LeagueSeasonPlayoffOptions,
): { picture: PlayoffPicture; preview: LeagueSeasonPlayoffs } {
  const { season, rng } = playedSeason(conferences);
  const seeded = Rng.fromSeed(PLAYOFF_SEED);
  try {
    const picture = season.playoffPicture(pictureCount(season, options)) as PlayoffPicture;
    season.generatePlayoffs(options, seeded);
    return { picture, preview: season.playoffs as LeagueSeasonPlayoffs };
  } finally {
    season.free();
    rng.free();
    seeded.free();
  }
}

/** Plays the current round of the playoffs: each conference's, or the winners bracket's. */
function simPlayoffRound(season: LeagueSeason, rng: Rng): void {
  const playoffs = season.playoffs as LeagueSeasonPlayoffs;
  const winners = playoffs.winners_bracket ?? [];
  if (winners.length > 0) season.simWinnersBracketRound(winners.length - 1, rng);
  else if (playoffs.conference_brackets.size > 1) {
    for (const [conference, rounds] of playoffs.conference_brackets) {
      season.simPlayoffConferenceRound(conference, rounds.length - 1, rng);
    }
  } else {
    season.simPlayoffRound((playoffs.conference_brackets.get(0) ?? []).length - 1, rng);
  }
  try {
    season.generateNextPlayoffRound(rng);
  } catch {
    // The round just played was the last.
  }
}

/** Whether a team has won the championship. */
export function playoffsComplete(season: LeagueSeason): boolean {
  return [...(season.teams as Map<number, unknown>).keys()].some((id) =>
    season.teamWonChampionship(id),
  );
}

/**
 * Plays what a simulate intent asks for, after a short wait as a league backend would take.
 * Resolves with an error message when fbsim-core refuses, or when `fail` is set.
 */
export function simulate(
  season: LeagueSeason,
  rng: Rng,
  intent: SeasonSimIntent,
  fail = false,
): Promise<string | undefined> {
  return new Promise((resolve) =>
    setTimeout(() => {
      if (fail) return resolve('The league could not simulate. Try again.');
      try {
        if (intent.type === 'season-sim-week') season.simWeek(intent.week - 1, rng);
        else if (intent.type === 'season-sim-regular-season') season.simRegularSeason(rng);
        else if (intent.type === 'season-sim-playoff-round') simPlayoffRound(season, rng);
        else season.simPlayoffs(rng);
        resolve(undefined);
      } catch (err) {
        resolve(String(err));
      }
    }, 600),
  );
}

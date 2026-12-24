import { FootballTeam, LeagueSeason, Rng } from '@whatsacomputertho/fbsim-core/web';
import type { LeagueSeasonWeek } from '@whatsacomputertho/fbsim-core/web';
import type { SeasonSimIntent } from '../components/league/season-actions.js';
import type { SeasonTeam } from '../components/league/season-view.js';
import { markOf } from './shared.js';

/*
 * The season the week and schedule demos show, standing in for the league page (layer 5): a
 * live fbsim-core season, nine weeks of four teams, played to the middle of week 8. It answers
 * the season actions' simulate intents with fbsim-core's own calls.
 */
export const YEAR = 2025;

const rng = Rng.fromSeed(5n);
const season = new LeagueSeason();
for (const [id, name, short, offense, defense] of [
  [0, 'Packers', 'GB', 70, 58],
  [1, 'Vikings', 'MIN', 68, 60],
  [2, 'Lions', 'DET', 66, 64],
  [3, 'Bears', 'CHI', 62, 70],
] as const) {
  season.addTeam(id, FootballTeam.fromOveralls(name, short, offense, defense));
}
season.generateSchedule(
  {
    weeks: 9,
    shift: undefined,
    permute: undefined,
    division_games: undefined,
    conference_games: undefined,
    cross_conference_games: undefined,
  },
  rng,
);
for (let week = 0; week < 7; week++) season.simWeek(week, rng);
season.simMatchup(7, 0, rng);

/** The season's teams, each with its demo logo and color. */
export function teams(): Map<number, SeasonTeam> {
  const all = new Map<number, SeasonTeam>();
  for (const [id, team] of season.teams as Map<number, FootballTeam>) {
    all.set(id, { ...team, ...markOf(id) } as SeasonTeam);
  }
  return all;
}

/** The season's weeks as they stand. */
export function weeks(): LeagueSeasonWeek[] {
  return season.weeks as LeagueSeasonWeek[];
}

/**
 * Plays what a simulate intent asks for, after a short wait as a league backend would take.
 * Resolves with an error message when fbsim-core refuses, or when `fail` is set.
 */
export function simulate(intent: SeasonSimIntent, fail = false): Promise<string | undefined> {
  return new Promise((resolve) =>
    setTimeout(() => {
      if (fail) return resolve('The league could not simulate. Try again.');
      try {
        if (intent.type === 'season-sim-week') season.simWeek(intent.week - 1, rng);
        else if (intent.type === 'season-sim-regular-season') season.simRegularSeason(rng);
        else return resolve('The playoffs are not part of this demo.');
        resolve(undefined);
      } catch (err) {
        resolve(String(err));
      }
    }, 600),
  );
}

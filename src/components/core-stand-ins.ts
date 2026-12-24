import type {
  GameContext,
  LeagueSeasonMatchup,
  LeagueSeasonWeek,
  OffensiveStats,
  PassingStats,
  RushingStats,
} from '@whatsacomputertho/fbsim-core/web';

/*
 * TEMPORARY stand-ins for fbsim-core data and logic that several components need and its WASM
 * module does not expose yet. Delete each one, and use the core instead, once the core has it
 * (doc/fbsim-core-requests.md). Do not add logic here. Stand-ins that only one component needs
 * sit beside that component, marked the same way.
 */

/**
 * A conference as `LeagueSeason.conferences` lists it, until fbsim-core declares
 * `LeagueConferenceData` (request 3).
 */
export interface ConferenceData {
  name: string;
  divisions: { name: string; teams: number[] }[];
}

/** Stand-in for `GameContext::started()` (request 2). */
export function gameStarted(context: GameContext): boolean {
  return (
    context.down > 0 ||
    context.home_score > 0 ||
    context.away_score > 0 ||
    context.quarter > 1 ||
    context.half_seconds < 1800
  );
}

/**
 * Stand-in for `LeagueSeasonMatchup::winner()` (request 2), as a side: `null` before the game
 * is over and for a tie.
 */
export function winningSide(matchup: LeagueSeasonMatchup): 'away' | 'home' | null {
  return winningSideOf(matchup.context);
}

/** `winningSide()` from a game's context alone, for a game outside a league (request 2). */
export function winningSideOf(context: GameContext): 'away' | 'home' | null {
  if (!context.game_over) return null;
  if (context.home_score > context.away_score) return 'home';
  if (context.away_score > context.home_score) return 'away';
  return null;
}

/** `winningSide()` as the winning team's id. */
export function matchupWinner(matchup: LeagueSeasonMatchup): number | null {
  const side = winningSide(matchup);
  if (side === null) return null;
  return side === 'home' ? matchup.home_team : matchup.away_team;
}

/**
 * Stand-in for the seconds left in the quarter, which `PlayContext`'s display computes
 * (request 6). `half_seconds` counts down the half, so the first quarter of each half is the
 * part above 900 (its 900 itself still reads 15:00 of that quarter).
 */
export function quarterSecondsLeft(context: GameContext): number {
  const { half_seconds: half, quarter } = context;
  return half < 900 || (half === 900 && quarter % 2 === 0 && quarter <= 4) ? half : half - 900;
}

/**
 * Stand-in for `LeagueSeasonWeek::started()` (request 12): a week has started once one of its
 * games is over (a game part-way through does not count, as in the core).
 */
export function weekStarted(week: LeagueSeasonWeek): boolean {
  return week.matchups.some((matchup) => matchup.context.game_over);
}

/** Stand-in for `LeagueSeasonWeek::complete()` (request 12): every game over, and at least one. */
export function weekComplete(week: LeagueSeasonWeek): boolean {
  return week.matchups.length > 0 && week.matchups.every((matchup) => matchup.context.game_over);
}

/**
 * Stand-in for the season's current week (request 12): the first week that is not complete,
 * the only one `LeagueSeason::sim_week` accepts; `null` once every week is complete.
 */
export function currentWeekIndex(weeks: LeagueSeasonWeek[]): number | null {
  const index = weeks.findIndex((week) => !weekComplete(week));
  return index === -1 ? null : index;
}

/**
 * Stand-in for a team's stat totals over a run of weeks (request 13): its offense's stats summed
 * over its finished games, field by field as the core's `OffensiveStats` has them (the fields are
 * read from the stats themselves, not listed here). `null` when the team has no finished game.
 */
export function teamStatTotals(
  weeks: readonly LeagueSeasonWeek[],
  teamId: number,
): OffensiveStats | null {
  let total: OffensiveStats | null = null;
  for (const week of weeks) {
    for (const matchup of week.matchups) {
      if (!matchup.context.game_over) continue;
      const stats =
        matchup.home_team === teamId
          ? matchup.home_stats
          : matchup.away_team === teamId
            ? matchup.away_stats
            : undefined;
      if (!stats) continue;
      total = total ? (addStats(total, stats) as OffensiveStats) : structuredClone(stats);
    }
  }
  return total;
}

function addStats(a: unknown, b: unknown): unknown {
  if (typeof a === 'number' && typeof b === 'number') return a + b;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const sum: Record<string, unknown> = {};
    for (const key of Object.keys(a)) {
      sum[key] = addStats((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]);
    }
    return sum;
  }
  return a;
}

/** Stand-in for the completion rate (request 13): completions per attempt, or null with none. */
export function completionRate(passing: PassingStats): number | null {
  return passing.attempts > 0 ? passing.completions / passing.attempts : null;
}

/** Stand-in for yards per carry (request 13), or null with no rushes. */
export function yardsPerCarry(rushing: RushingStats): number | null {
  return rushing.rushes > 0 ? rushing.yards / rushing.rushes : null;
}

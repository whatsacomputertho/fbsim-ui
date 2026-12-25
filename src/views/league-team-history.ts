import type { LeagueTeamRecord } from '@whatsacomputertho/fbsim-core/web';
import type { SeasonData } from '../components/core-stand-ins.js';
import { matchupWinner, playoffsChampion } from '../components/core-stand-ins.js';
import { playoffsLayout } from './playoff-bracket-layout.js';
import { seasonPhase } from './season-view.js';

/*
 * TEMPORARY stand-ins for a league team's history, which fbsim-core keeps only partly: it gives
 * the playoff record and championship counts (`League.teamPlayoffRecord`,
 * `teamChampionshipWins`, `teamChampionshipAppearances`), but a league's seasons reach JS as
 * plain data without standings, so a season's record, the all-time record, playoff appearances
 * and how each season ended are worked out here (doc/fbsim-core-requests.md, request 20).
 * Delete them once the core has them. Do not add logic here.
 */

/** Stand-in for `LeagueSeason::standings` of one team: its finished regular-season games. */
export function seasonRecord(season: SeasonData, teamId: number): LeagueTeamRecord | null {
  if (!season.teams.has(teamId)) return null;
  const record: LeagueTeamRecord = { wins: 0, losses: 0, ties: 0 };
  for (const week of season.weeks) {
    for (const matchup of week.matchups) {
      if (matchup.home_team !== teamId && matchup.away_team !== teamId) continue;
      if (!matchup.context.game_over) continue;
      const winner = matchupWinner(matchup);
      if (winner === null) record.ties++;
      else if (winner === teamId) record.wins++;
      else record.losses++;
    }
  }
  return record;
}

/** Stand-in for the all-time regular-season record: every season's, summed. */
export function allTimeRecord(seasons: readonly SeasonData[], teamId: number): LeagueTeamRecord {
  const total: LeagueTeamRecord = { wins: 0, losses: 0, ties: 0 };
  for (const season of seasons) {
    const record = seasonRecord(season, teamId);
    if (!record) continue;
    total.wins += record.wins;
    total.losses += record.losses;
    total.ties += record.ties;
  }
  return total;
}

/** Stand-in for `LeagueSeason::team_in_playoffs`, on a season value. */
export function inPlayoffs(season: SeasonData, teamId: number): boolean {
  return [...season.playoffs.teams.teams.values()].some((teams) => teams.has(teamId));
}

/** Stand-in for the number of seasons whose playoffs the team reached. */
export function playoffAppearances(seasons: readonly SeasonData[], teamId: number): number {
  return seasons.filter((season) => inPlayoffs(season, teamId)).length;
}

/**
 * How a season went for the team, in a few words: "Champion", "Lost in Semifinals", "Missed
 * Playoffs", "In Playoffs" while it is still playing, "In Progress" before the playoffs, or
 * "Pre-Season". Stand-in, with request 9's playoff status, for the team's result in a season.
 */
export function seasonResult(season: SeasonData, teamId: number): string {
  const phase = seasonPhase(season);
  if (phase === 'pre-season') return 'Pre-Season';
  if (phase === 'regular-season' || phase === 'regular-season-complete') return 'In Progress';
  if (!inPlayoffs(season, teamId)) return 'Missed Playoffs';
  if (playoffsChampion(season.playoffs) === teamId) return 'Champion';
  const layout = playoffsLayout(season.playoffs, season.conferences);
  const rounds = [...layout.brackets.flatMap((bracket) => bracket.rounds), ...layout.winners];
  for (const round of rounds) {
    const slot = round.slots.find((s) => s.matchup && (s.away === teamId || s.home === teamId));
    if (slot?.matchup?.context.game_over && matchupWinner(slot.matchup) !== teamId) {
      return `Lost in ${round.label}`;
    }
  }
  return 'In Playoffs';
}

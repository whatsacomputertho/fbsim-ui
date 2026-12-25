import { describe, it, expect } from 'vitest';
import {
  allTimeRecord,
  inPlayoffs,
  playoffAppearances,
  seasonRecord,
  seasonResult,
} from '../views/league-team-history.js';
import { leagueFixture } from './fixtures/league.js';

// The league team stand-ins checked against what fbsim-core itself says of seasons it played.
const league = leagueFixture();
const seasons = [...league.seasons, league.current];
const teamIds = [0, 1, 2, 3];
type SeasonCore = NonNullable<ReturnType<typeof league.core.get>>;
const core = (year: number): SeasonCore => league.core.get(year)!;

describe('seasonRecord', () => {
  it("matches fbsim-core's standings for every team of every season", () => {
    for (const season of seasons) {
      const standings = new Map(core(season.year).standings);
      for (const id of teamIds) expect(seasonRecord(season, id)).toEqual(standings.get(id));
    }
  });

  it('is null for a team that did not play the season', () => {
    expect(seasonRecord(league.current, 9)).toBeNull();
  });
});

describe('allTimeRecord', () => {
  it('sums the seasons', () => {
    for (const id of teamIds) {
      const sum = { wins: 0, losses: 0, ties: 0 };
      for (const season of seasons) {
        const record = new Map(core(season.year).standings).get(id)!;
        sum.wins += record.wins;
        sum.losses += record.losses;
        sum.ties += record.ties;
      }
      expect(allTimeRecord(seasons, id)).toEqual(sum);
    }
  });
});

describe('inPlayoffs and playoffAppearances', () => {
  it("match fbsim-core's teamInPlayoffs", () => {
    for (const season of seasons) {
      for (const id of teamIds) {
        expect(inPlayoffs(season, id)).toBe(core(season.year).inPlayoffs.includes(id));
      }
    }
    for (const id of teamIds) {
      const count = seasons.filter((s) => core(s.year).inPlayoffs.includes(id)).length;
      expect(playoffAppearances(seasons, id)).toBe(count);
    }
  });
});

describe('seasonResult', () => {
  it("names fbsim-core's champion, the round others lost in and those who missed", () => {
    const results = league.seasons.flatMap((s) => teamIds.map((id) => seasonResult(s, id)));
    expect(results).toContain('Missed Playoffs');
    expect(results.some((r) => r.startsWith('Lost in '))).toBe(true);
    for (const season of league.seasons) {
      for (const id of teamIds) {
        const result = seasonResult(season, id);
        if (!core(season.year).inPlayoffs.includes(id)) expect(result).toBe('Missed Playoffs');
        else if (league.champions.get(season.year) === season.teams.get(id)!.name) {
          expect(result).toBe('Champion');
        } else expect(result).toMatch(/^Lost in /);
      }
    }
  });

  it('is In Progress during the regular season', () => {
    expect(seasonResult(league.current, 0)).toBe('In Progress');
  });

  it('agrees with the championship counts fbsim-core keeps', () => {
    for (const id of teamIds) {
      const wins = league.seasons.filter((s) => seasonResult(s, id) === 'Champion').length;
      expect(wins).toBe(league.history.get(id)!.championshipWins);
    }
  });
});

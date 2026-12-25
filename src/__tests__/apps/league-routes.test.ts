import { describe, it, expect } from 'vitest';
import { isFormRoute, matchLeagueRoute } from '../../apps/league-routes.js';

describe('matchLeagueRoute', () => {
  it('names the league routes', () => {
    expect(matchLeagueRoute('/leagues')?.name).toBe('home');
    expect(matchLeagueRoute('/league')?.name).toBe('dashboard');
    expect(matchLeagueRoute('/league/teams/stats')?.name).toBe('all-time-stats');
    expect(matchLeagueRoute('/league/teams/4')).toMatchObject({
      name: 'league-team',
      params: { team: 4 },
    });
  });

  it('prefers a literal segment to a parameter in its place', () => {
    expect(matchLeagueRoute('/league/seasons/2025/teams/new')?.name).toBe('season-team-new');
    expect(matchLeagueRoute('/league/seasons/2025/teams/3')?.name).toBe('season-team');
    expect(matchLeagueRoute('/league/seasons/2025/playoffs/picture')?.name).toBe('playoff-picture');
  });

  it('reads every parameter of a season route', () => {
    expect(
      matchLeagueRoute('/league/seasons/2025/playoffs/conferences/1/rounds/2/matchups/0'),
    ).toMatchObject({
      name: 'conference-playoff-matchup',
      params: { year: 2025, conference: 1, round: 2, matchup: 0 },
    });
    expect(matchLeagueRoute('/league/seasons/2025/conferences/0/divisions/1/assign')).toMatchObject(
      { name: 'division-assign', params: { year: 2025, conference: 0, division: 1 } },
    );
  });

  it('keeps the query and normalizes slashes', () => {
    const route = matchLeagueRoute('/league/seasons/2025/teams/new/?conference=1');
    expect(route?.path).toBe('/league/seasons/2025/teams/new');
    expect(route?.query.get('conference')).toBe('1');
  });

  it('matches nothing for an unknown path or a parameter that is not a whole number', () => {
    expect(matchLeagueRoute('/league/nowhere')).toBeNull();
    expect(matchLeagueRoute('/league/seasons/next')).toBeNull();
    expect(matchLeagueRoute('/league/teams/-1')).toBeNull();
  });
});

describe('isFormRoute', () => {
  it('is true for the forms that return where they were opened from', () => {
    expect(isFormRoute('season-team-new')).toBe(true);
    expect(isFormRoute('conference-edit')).toBe(true);
    expect(isFormRoute('schedule-new')).toBe(false);
    expect(isFormRoute('season')).toBe(false);
  });
});

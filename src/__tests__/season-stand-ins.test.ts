import { describe, it, expect } from 'vitest';
import { playoffsChampion } from '../components/core-stand-ins.js';
import { seasonPhase, weekStageText } from '../views/season-view.js';
import { scheduleBlock, shortPlacementText } from '../views/season-teams.js';
import type { SeasonTeam } from '../views/season-view.js';
import {
  conferencesFixture,
  leagueFixture,
  playoffsFixture,
  teamsFixture,
} from './fixtures/league.js';

// The season stand-ins checked against what fbsim-core itself says, on seasons it played.
const playoffs = playoffsFixture();
const league = leagueFixture();

describe('playoffsChampion', () => {
  it("names fbsim-core's champion once every round is played", () => {
    for (const season of [playoffs.combined, playoffs.conferences, playoffs.crossConference]) {
      expect(playoffsChampion(season.complete)).toBe(season.champion);
      expect(playoffsChampion(season.started)).toBeNull();
      expect(playoffsChampion(season.pending)).toBeNull();
    }
  });
});

describe('seasonPhase', () => {
  it('reads the phase from a season value', () => {
    const [past] = league.seasons;
    expect(seasonPhase(past)).toBe('complete');
    expect(seasonPhase(league.current)).toBe('regular-season');
    expect(seasonPhase({ ...league.current, weeks: [] })).toBe('pre-season');
    const played = { ...past, playoffs: { ...past.playoffs, teams: { teams: new Map() } } };
    expect(seasonPhase(played as typeof past)).toBe('regular-season-complete');
    const conferences = playoffs.conferences;
    expect(
      seasonPhase({
        ...past,
        teams: conferences.teams,
        conferences: conferences.conferences,
        weeks: conferences.weeks,
        playoffs: conferences.started,
      }),
    ).toBe('playoffs');
  });
});

describe('weekStageText', () => {
  it('names the current week and how it stands', () => {
    expect(weekStageText(league.current.weeks)).toBe('Week 4 of 6 — Not Started');
    expect(weekStageText(teamsFixture().regularSeason.weeks)).toBe('Week 4 of 5 — In Progress');
    expect(weekStageText([])).toBeNull();
    expect(weekStageText(league.seasons[0].weeks)).toBeNull();
  });
});

describe('scheduleBlock and shortPlacementText', () => {
  const fixture = conferencesFixture();
  const { conferences } = fixture.preSeason;

  it('names the teams in no division once there are conferences', () => {
    expect(scheduleBlock(fixture.teams, conferences)).toBe('Falcons needs a conference first.');
    const two = new Map(fixture.teams);
    two.set(7, { ...(fixture.teams.get(6) as SeasonTeam), name: 'Saints II' } as SeasonTeam);
    expect(scheduleBlock(two, conferences)).toBe('Falcons and Saints II need a conference first.');
    expect(scheduleBlock(new Map([...fixture.teams].slice(0, 3)), [])).toBe(
      'A schedule needs at least 4 teams; the season has 3.',
    );
    expect(scheduleBlock(new Map([...fixture.teams].slice(0, 4)), [])).toBeNull();
  });

  it('says where a team sits in a few words', () => {
    expect(shortPlacementText(conferences, 0)).toBe('East · North');
    expect(shortPlacementText(conferences, 4)).toBe('West Conference');
    expect(shortPlacementText(conferences, 6)).toBe('Unassigned');
    expect(shortPlacementText([], 6)).toBe('Default Conference');
  });
});

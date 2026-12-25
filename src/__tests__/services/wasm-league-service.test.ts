import { describe, it, expect } from 'vitest';
import { FootballTeam } from '@whatsacomputertho/fbsim-core/web';
import type { LeagueSeasonPlayoffOptions } from '@whatsacomputertho/fbsim-core/web';
import { WasmLeagueService } from '../../services/wasm-league-service.js';
import type { SeasonTeam } from '../../views/season-view.js';

// The league service driven through a league's life, every rule answered by fbsim-core.
const team = (name: string, short: string, offense: number, defense: number): SeasonTeam => {
  const core = FootballTeam.fromOveralls(name, short, offense, defense);
  const json = core.toJSON() as object;
  core.free();
  return { ...json, color: '#123456' } as SeasonTeam;
};
const TEAMS: SeasonTeam[] = [
  team('Bears', 'CHI', 62, 72),
  team('Lions', 'DET', 68, 64),
  team('Packers', 'GB', 64, 60),
  team('Vikings', 'MIN', 56, 58),
];
const FOUR: LeagueSeasonPlayoffOptions = {
  num_playoff_teams: 4,
  use_conference_brackets: false,
  playoff_teams_per_conference: 2,
  division_winners_guaranteed: false,
};
const SCHEDULE = {
  weeks: 6,
  shift: undefined,
  permute: undefined,
  division_games: undefined,
  conference_games: undefined,
  cross_conference_games: undefined,
};

let seed = 0n;
const service = (): WasmLeagueService =>
  new WasmLeagueService({ nextSeed: () => ++seed, writeFile: async () => undefined });

/** A league with one season of the four teams, scheduled. */
async function scheduled(): Promise<{ league: WasmLeagueService; year: number }> {
  const league = service();
  await league.createLeague();
  const year = await league.createSeason();
  for (const t of TEAMS) await league.addSeasonTeam(year, null, t, null);
  await league.generateSchedule(year, SCHEDULE, FOUR, 9);
  return { league, year };
}

describe('WasmLeagueService', () => {
  it('starts empty, and refuses calls with no league open', async () => {
    const league = service();
    expect(league.isOpen).toBe(false);
    await expect(league.league()).rejects.toThrow('No league is open.');
    await league.createLeague();
    const snapshot = await league.league();
    expect(snapshot.current).toBeNull();
    expect(snapshot.seasons).toEqual([]);
    expect(snapshot.teams.size).toBe(0);
  });

  it('adds league teams with the ids fbsim-core gives', async () => {
    const league = service();
    await league.createLeague();
    expect(await league.addLeagueTeam()).toBe(0);
    expect(await league.addLeagueTeam()).toBe(1);
    expect([...(await league.league()).teams.values()]).toEqual([null, null]);
  });

  it('starts a season before its teams, with league teams not yet in it', async () => {
    const league = service();
    await league.createLeague();
    for (let i = 0; i < 4; i++) await league.addLeagueTeam();
    const year = await league.createSeason();
    const snapshot = await league.league();
    expect(snapshot.current?.year).toBe(year);
    expect([...snapshot.championships.values()]).toEqual([0, 0, 0, 0]);
    expect(await league.teamHistory(0)).toEqual({
      playoffRecord: { wins: 0, losses: 0, ties: 0 },
      championshipWins: 0,
      championshipAppearances: 0,
    });
    // The league teams join the season afterwards, keeping their ids.
    await league.addSeasonTeam(year, 0, TEAMS[0], null);
    expect([...(await league.season(year)).data.teams.keys()]).toEqual([0]);
    await expect(league.teamHistory(9)).rejects.toThrow('The league has no such team.');
  });

  it('counts a team sitting out a season as no playoffs, not an error', async () => {
    const league = service();
    await league.createLeague();
    const year = await league.createSeason();
    for (const t of TEAMS) await league.addSeasonTeam(year, null, t, null);
    await league.addLeagueTeam();
    await league.generateSchedule(year, SCHEDULE, FOUR, 9);
    await league.simulate({ type: 'season-sim-regular-season', year });
    await league.startPlayoffs(year, FOUR);
    await league.simulate({ type: 'season-sim-playoffs', year });
    const { championships } = await league.league();
    expect(championships.get(4)).toBe(0);
    expect([...championships.values()].reduce((a, b) => a + b, 0)).toBe(1);
    const champion = [...championships].find(([, wins]) => wins === 1)![0];
    const history = await league.teamHistory(champion);
    expect(history.championshipAppearances).toBe(1);
    expect(history.playoffRecord.wins).toBe(2);
  });

  it('builds a pre-season, keeping marks fbsim-core does not', async () => {
    const league = service();
    await league.createLeague();
    const year = await league.createSeason();
    const ids = [];
    for (const t of TEAMS) ids.push(await league.addSeasonTeam(year, null, t, null));
    expect(ids).toEqual([0, 1, 2, 3]);
    await league.createConference(year, 'East', [{ index: null, name: 'East' }]);
    await league.assignTeam(year, 2, 0, 0);
    const season = await league.season(year);
    expect(season.phase).toBe('pre-season');
    expect(season.data.conferences[0].divisions[0].teams).toEqual([2]);
    expect(season.data.teams.get(0)?.name).toBe('Bears');
    expect((season.data.teams.get(0) as SeasonTeam).color).toBe('#123456');
    await league.updateConference(year, 0, 'North', [
      { index: 0, name: 'Lakes' },
      { index: null, name: 'Woods' },
    ]);
    const renamed = (await league.season(year)).data.conferences[0];
    expect(renamed.name).toBe('North');
    expect(renamed.divisions.map((d) => [d.name, d.teams])).toEqual([
      ['Lakes', [2]],
      ['Woods', []],
    ]);
  });

  it('generates the schedule, keeps its options and locks the teams', async () => {
    const { league, year } = await scheduled();
    const season = await league.season(year);
    expect(season.phase).toBe('regular-season');
    expect(season.data.weeks).toHaveLength(6);
    expect(season.scheduleOptions).toEqual(SCHEDULE);
    expect(season.seed).toBe(9);
    expect(season.playoffOptions).toEqual(FOUR);
    expect(season.picture?.entries).toHaveLength(4);
    await expect(league.addSeasonTeam(year, null, TEAMS[0], null)).rejects.toThrow(
      'The season has its schedule',
    );
  });

  it('gives the picture by conference with two conferences, as fbsim-core does', async () => {
    const league = service();
    await league.createLeague();
    const year = await league.createSeason();
    await league.createConference(year, 'North', [{ index: null, name: 'North' }]);
    await league.createConference(year, 'South', [{ index: null, name: 'South' }]);
    for (const [i, t] of TEAMS.entries()) await league.addSeasonTeam(year, null, t, i < 2 ? 0 : 1);
    await league.generateSchedule(year, SCHEDULE, FOUR, 9);
    const { picture } = await league.season(year);
    expect(picture?.num_playoff_teams).toBe(4);
    expect(picture?.entries).toHaveLength(4);
    // Three per conference is more than either has: no picture, and the season still shows.
    await league.savePlayoffOptions(year, { ...FOUR, playoff_teams_per_conference: 3 });
    expect((await league.season(year)).picture).toBeNull();
  });

  it('plays a matchup play by play, with its replay', async () => {
    const { league, year } = await scheduled();
    const ref = { kind: 'week', week: 0, matchup: 0 } as const;
    const replay = await league.playMatchup(year, ref, { home: '#111111', away: '#222222' });
    const matchup = (await league.season(year)).data.weeks[0].matchups[0];
    expect(matchup.context.game_over).toBe(true);
    expect(replay).not.toBeNull();
    expect(replay!.finalContext).toEqual(matchup.context);
    expect(replay!.matchupConfig.home.color).toBe('#111111');
    expect(await league.replay(year, ref)).toBe(replay);
  });

  it('gives the replay the play descriptions and drive totals the game sim shows', async () => {
    const { league, year } = await scheduled();
    const ref = { kind: 'week', week: 0, matchup: 1 } as const;
    const replay = (await league.playMatchup(year, ref, { home: '', away: '' }))!;
    expect(replay.drives.length).toBeGreaterThan(0);
    for (const drive of replay.drives) {
      expect(typeof drive.display).toBe('string');
      expect(typeof drive.total_yards).toBe('number');
      for (const play of drive.plays) {
        expect(typeof play.description).toBe('string');
        expect(typeof play.context_description).toBe('string');
      }
    }
    const last = replay.drives.at(-1)!.plays.at(-1)!;
    expect(last.context).toBeDefined();
  });

  it('previews the playoffs on a copy, then starts the same bracket', async () => {
    const { league, year } = await scheduled();
    await league.simulate({ type: 'season-sim-regular-season', year });
    expect((await league.season(year)).phase).toBe('regular-season-complete');
    const { picture, preview } = await league.previewPlayoffs(year, FOUR);
    expect(picture?.entries).toHaveLength(4);
    expect((await league.season(year)).phase).toBe('regular-season-complete');
    await league.startPlayoffs(year, FOUR);
    const started = await league.season(year);
    expect(started.phase).toBe('playoffs');
    expect(started.data.playoffs.conference_brackets).toEqual(preview.conference_brackets);
    await expect(league.savePlayoffOptions(year, FOUR)).rejects.toThrow('can no longer change');
  });

  it('plays the playoffs round by round to a champion fbsim-core counts', async () => {
    const { league, year } = await scheduled();
    await league.simulate({ type: 'season-sim-regular-season', year });
    await league.startPlayoffs(year, FOUR);
    await league.simulate({ type: 'season-sim-playoff-round', year });
    const after = await league.season(year);
    expect(after.data.playoffs.conference_brackets.get(0)).toHaveLength(2);
    const final = { kind: 'playoff', bracket: 0, round: 1, matchup: 0 } as const;
    await league.playMatchup(year, final, { home: '', away: '' });
    expect((await league.season(year)).phase).toBe('complete');
    const wins = [...(await league.league()).championships.values()];
    expect(wins.reduce((a, b) => a + b, 0)).toBe(1);
  });

  it('starts the next season as a copy, once the current one is complete', async () => {
    const { league, year } = await scheduled();
    await expect(league.createSeason(year)).rejects.toThrow();
    await league.simulate({ type: 'season-sim-regular-season', year });
    await league.startPlayoffs(year, FOUR);
    await league.simulate({ type: 'season-sim-playoffs', year });
    const next = await league.createSeason(year);
    expect(next).toBe(year + 1);
    const season = await league.season(next);
    expect(season.phase).toBe('pre-season');
    expect(season.copiedFrom).toBe(year);
    expect([...season.data.teams.keys()]).toEqual([0, 1, 2, 3]);
    expect(season.playoffOptions).toEqual(FOUR);
    const snapshot = await league.league();
    expect(snapshot.current?.year).toBe(next);
    expect(snapshot.seasons.map((s) => s.year)).toEqual([year]);
  });

  it('saves the league as the JSON text of fbsim-core’s League', async () => {
    let written: [string, string] | null = null;
    const league = new WasmLeagueService({
      writeFile: async (name, text): Promise<void> => {
        written = [name, text];
      },
    });
    await league.createLeague();
    await league.addLeagueTeam();
    expect(await league.saveLeague()).toBe('league.json');
    expect(JSON.parse(written![1])).toMatchObject({ teams: { '0': {} } });
  });

  it("reports fbsim-core's refusal to open a league file", async () => {
    const league = service();
    const file = new File([JSON.stringify({ teams: { '0': {} }, seasons: [] })], 'league.json');
    await expect(league.openLeague(file)).rejects.toThrow('league.json could not be opened');
  });
});

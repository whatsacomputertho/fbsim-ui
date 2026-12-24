import { describe, it, expect, vi, afterEach } from 'vitest';
import { WasmSimService } from '../../services/wasm-sim-service.js';
import { initFbsimCore } from '../../services/fbsim-core.js';

const matchup = {
  home: { name: 'Bears', offense_overall: 70, defense_overall: 60 },
  away: { name: 'Lions', offense_overall: 65, defense_overall: 75 },
};

describe('WasmSimService.simulateGame', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** Counts free() on each fbsim-core class simulateGame makes. */
  async function watchFrees(): Promise<() => number> {
    const core = await initFbsimCore();
    const spies = [core.FootballTeam, core.Rng, core.GameSimulator, core.Game].map((cls) =>
      vi.spyOn(cls.prototype, 'free'),
    );
    return () => spies.reduce((sum, spy) => sum + spy.mock.calls.length, 0);
  }

  it('simulates a game with fbsim-core and frees what it made', async () => {
    const service = new WasmSimService();
    await service.initialize();
    const frees = await watchFrees();
    const result = await service.simulateGame(matchup);
    expect(result.home_team).toBe('Bears');
    expect(result.away_team).toBe('Lions');
    expect(Number.isInteger(result.home_score)).toBe(true);
    expect(frees()).toBe(5);
  });

  it('frees every object it made when the simulation throws', async () => {
    const service = new WasmSimService();
    await service.initialize();
    const core = await initFbsimCore();
    const frees = await watchFrees();
    vi.spyOn(core.GameSimulator.prototype, 'simGame').mockImplementation(() => {
      throw new Error('boom');
    });
    await expect(service.simulateGame(matchup)).rejects.toThrow('boom');
    expect(frees()).toBe(5);
  });

  it('frees the first team when making the second one throws', async () => {
    const service = new WasmSimService();
    await service.initialize();
    const core = await initFbsimCore();
    const frees = await watchFrees();
    const real = core.FootballTeam.fromOveralls.bind(core.FootballTeam);
    let calls = 0;
    vi.spyOn(core.FootballTeam, 'fromOveralls').mockImplementation((...args) => {
      calls++;
      if (calls === 2) throw new Error('bad team');
      return real(...args);
    });
    await expect(service.simulateGame(matchup)).rejects.toThrow('bad team');
    expect(frees()).toBe(1);
  });
});

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { WACTGameSim } from '../../components/wact-game-sim.js';
import type { PlayByPlaySimService, SimResult } from '../../services/types.js';

function createMockService(): PlayByPlaySimService {
  return {
    initialize: vi.fn().mockResolvedValue(undefined),
    isReady: vi.fn().mockReturnValue(true),
    simulateGame: vi.fn().mockResolvedValue({
      home_team: 'Home Team',
      away_team: 'Away Team',
      home_score: 21,
      away_score: 14,
    } as SimResult),
    createGame: vi.fn().mockReturnValue({
      context: {
        home_team_short: 'HOME',
        away_team_short: 'AWAY',
        quarter: 1,
        half_seconds: 1800,
        down: 1,
        distance: 10,
        yard_line: 25,
        home_score: 0,
        away_score: 0,
        home_timeouts: 3,
        away_timeouts: 3,
        home_positive_direction: true,
        home_opening_kickoff: true,
        home_possession: true,
        last_play_turnover: false,
        last_play_incomplete: false,
        last_play_out_of_bounds: false,
        last_play_timeout: false,
        last_play_kickoff: false,
        last_play_punt: false,
        next_play_extra_point: false,
        next_play_kickoff: false,
        neutral_site: false,
        end_of_half: false,
        game_over: false,
      },
      latestPlay: undefined,
      driveCount: 0,
      playCount: 0,
      complete: false,
    }),
    simPlay: vi.fn().mockReturnValue({
      context: {
        home_team_short: 'HOME',
        away_team_short: 'AWAY',
        quarter: 1,
        half_seconds: 1790,
        down: 2,
        distance: 5,
        yard_line: 30,
        home_score: 0,
        away_score: 0,
        home_timeouts: 3,
        away_timeouts: 3,
        home_positive_direction: true,
        home_opening_kickoff: true,
        home_possession: true,
        last_play_turnover: false,
        last_play_incomplete: false,
        last_play_out_of_bounds: false,
        last_play_timeout: false,
        last_play_kickoff: false,
        last_play_punt: false,
        next_play_extra_point: false,
        next_play_kickoff: false,
        neutral_site: false,
        end_of_half: false,
        game_over: false,
      },
      latestPlay: undefined,
      driveCount: 1,
      playCount: 1,
      complete: true,
    }),
    simDrive: vi.fn(),
    simRemainder: vi.fn(),
    getDrive: vi.fn().mockReturnValue({
      plays: [],
      result: 'None',
      complete: false,
      total_yards: 0,
      display: '',
    }),
    getHomeStats: vi.fn().mockReturnValue({
      passing: {
        attempts: 20,
        completions: 12,
        touchdowns: 1,
        interceptions: 0,
        yards: 150,
      },
      rushing: { rushes: 15, fumbles: 0, touchdowns: 1, yards: 80 },
      receiving: {
        targets: 20,
        receptions: 12,
        touchdowns: 1,
        fumbles: 0,
        yards: 150,
      },
    }),
    getAwayStats: vi.fn().mockReturnValue({
      passing: {
        attempts: 18,
        completions: 10,
        touchdowns: 0,
        interceptions: 1,
        yards: 120,
      },
      rushing: { rushes: 12, fumbles: 1, touchdowns: 0, yards: 60 },
      receiving: {
        targets: 18,
        receptions: 10,
        touchdowns: 0,
        fumbles: 0,
        yards: 120,
      },
    }),
    destroyGame: vi.fn(),
    hasActiveGame: vi.fn().mockReturnValue(true),
  };
}

describe('WACTGameSim', () => {
  let el: WACTGameSim;

  beforeEach(async () => {
    // Only register wact-game-sim itself, not child custom elements.
    // Registering children (wact-matchup-config, wact-game-context, etc.) causes
    // happy-dom to fail with cascading shadow DOM construction during template cloning.
    // Child tags in the template will be treated as plain HTMLElements, which is fine
    // for testing the parent component's structure. Child behavior is verified in
    // their own test files.
    if (!customElements.get('wact-game-sim')) {
      customElements.define('wact-game-sim', WACTGameSim);
    }
    el = document.createElement('wact-game-sim') as WACTGameSim;
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    el.remove();
  });

  it('should have the correct tag name', () => {
    expect(WACTGameSim.tagName).toBe('wact-game-sim');
  });

  it('should create a shadow root', () => {
    expect(el.root).toBeDefined();
    expect(el.root.mode).toBe('open');
  });

  it('should start on the select view (the view shown follows data-state)', () => {
    expect(el.dataset.state).toBe('select');
    expect(el.hasAttribute('data-stats')).toBe(false);
  });

  it('sets the state on the host and the controls on each move', () => {
    const sim = el as unknown as { transitionTo(state: string): void };
    const controls = el.root.getElementById('game-sim__controls') as unknown as {
      disabled: boolean;
      playing: boolean;
    };
    sim.transitionTo('playing');
    expect(el.dataset.state).toBe('playing');
    expect(controls.playing).toBe(true);
    expect(controls.disabled).toBe(false);
    sim.transitionTo('postgame');
    expect(el.dataset.state).toBe('postgame');
    expect(controls.playing).toBe(false);
    expect(controls.disabled).toBe(true);
    el.toggleAttribute('data-stats', true);
    sim.transitionTo('select');
    expect(el.hasAttribute('data-stats')).toBe(false);
  });

  it('should have select view mode cards', () => {
    const startCard = el.root.getElementById('game-sim__start-card');
    const replayCard = el.root.getElementById('game-sim__replay-card');
    expect(startCard).not.toBeNull();
    expect(replayCard).not.toBeNull();
  });

  it('should have a start button', () => {
    const button = el.root.getElementById('game-sim__start-button') as HTMLButtonElement;
    expect(button).not.toBeNull();
    expect(button.textContent).toBe('Start Game');
  });

  it('should have playback controls', () => {
    const controls = el.root.getElementById('game-sim__controls');
    expect(controls).not.toBeNull();
  });

  it('should have field display', () => {
    const field = el.root.getElementById('game-sim__field');
    expect(field).not.toBeNull();
  });

  it('should have game context', () => {
    const context = el.root.getElementById('game-sim__context');
    expect(context).not.toBeNull();
  });

  it('should have postgame buttons', () => {
    const summaryBtn = el.root.getElementById('game-sim__summary-button');
    const newGameBtn = el.root.getElementById('game-sim__new-game-button');
    const exportBtn = el.root.getElementById('game-sim__export-button');
    expect(summaryBtn).not.toBeNull();
    expect(newGameBtn).not.toBeNull();
    expect(exportBtn).not.toBeNull();
  });

  it('keeps the current game when a game file is invalid', async () => {
    const service = createMockService();
    el.setSimService(service);
    await expect(el.loadGameFile({ version: 1 } as never)).rejects.toThrow(
      'Invalid game file: missing the teams.',
    );
    expect(service.destroyGame).not.toHaveBeenCalled();
  });

  it('keeps the current game when a file is not JSON', async () => {
    const service = createMockService();
    el.setSimService(service);
    const file = new File(['{ not json'], 'game.json', { type: 'application/json' });
    await expect(el.loadGameFile(file)).rejects.toThrow('Invalid game file: not valid JSON.');
    expect(service.destroyGame).not.toHaveBeenCalled();
  });

  it('pauses a playing game when removed from the page', () => {
    const sim = el as unknown as { state: string; transitionTo(state: string): void };
    sim.transitionTo('playing');
    el.remove();
    expect(sim.state).toBe('paused');
    const controls = el.root.getElementById('game-sim__controls') as unknown as {
      playing: boolean;
    };
    expect(controls.playing).toBe(false);
  });

  it('should accept a PlayByPlaySimService', () => {
    const mockService = createMockService();
    el.setSimService(mockService);
    expect(true).toBe(true);
  });
});

import { describe, it, expect, beforeAll, beforeEach, afterEach } from 'vitest';
import '../../register.js';
import type { WACTGameSim, GameStartDetail } from '../../components/wact-game-sim.js';
import type { WACTButton } from '../../components/wact-button.js';
import type { WACTGameContext } from '../../components/wact-game-context.js';
import type { GameFile } from '../../services/game-file.js';
import { winningSideOf } from '../../components/core-stand-ins.js';
import { buildGameSummaryRows } from '../../components/game-summary.js';
import { gameFileOf, matchupConfigOf, seasonFixture } from '../fixtures/league.js';

// The game sim with its real children, in season mode, on games played by fbsim-core.
const fixture = seasonFixture();
const pending = fixture.pending[0];
const played = fixture.finals[0];
let replay: GameFile;

describe('WACTGameSim in season mode', () => {
  let el: WACTGameSim;

  const part = <T extends Element = HTMLElement>(id: string): T =>
    el.root.getElementById(`game-sim__${id}`) as unknown as T;
  const startButton = (): WACTButton => part<WACTButton>('start-button');
  const startBusy = (): boolean =>
    (startButton().root.getElementById('btn') as HTMLButtonElement).disabled;
  const context = (): WACTGameContext => part<WACTGameContext>('context');
  const finalGame = (): Parameters<WACTGameSim['loadFinal']>[0] => ({
    matchupConfig: matchupConfigOf(fixture, played),
    context: played.context,
    homeStats: played.home_stats,
    awayStats: played.away_stats,
  });
  /** Presses Start Game and gives the `game-start` it fires, if any. */
  const pressStart = (): GameStartDetail | null => {
    let detail: GameStartDetail | null = null;
    el.addEventListener('game-start', (e) => (detail = (e as CustomEvent).detail), { once: true });
    (startButton() as unknown as HTMLElement).click();
    return detail;
  };

  beforeAll(async () => {
    replay = await gameFileOf(fixture, pending);
  });

  beforeEach(async () => {
    el = document.createElement('wact-game-sim') as WACTGameSim;
    el.setAttribute('mode', 'season');
    document.body.appendChild(el);
    await el.whenReady();
    const form = el.matchupConfigElement;
    await form.whenReady();
    form.setAttribute('locked', '');
    form.homeTeam = fixture.teams.get(pending.home_team)!;
    form.awayTeam = fixture.teams.get(pending.away_team)!;
  });

  afterEach(() => {
    el.remove();
  });

  it('starts at the matchup form, never at New Game / Replay', () => {
    expect(el.mode).toBe('season');
    expect(el.dataset.state).toBe('config');
  });

  it('starts at New Game / Replay in standalone mode', async () => {
    const standalone = document.createElement('wact-game-sim') as WACTGameSim;
    document.body.appendChild(standalone);
    await standalone.whenReady();
    expect(standalone.mode).toBe('standalone');
    expect(standalone.dataset.state).toBe('select');
    standalone.mode = 'season';
    expect(standalone.dataset.state).toBe('config');
    standalone.remove();
  });

  it('fires game-start with the chosen colors and keeps Start Game busy', () => {
    const color = el.matchupConfigElement.root.querySelector('#matchup-config__away')!;
    const input = (color as unknown as { root: ShadowRoot }).root.getElementById(
      'team-config__color',
    ) as HTMLInputElement;
    input.value = '#ffb612';
    const detail = pressStart();
    expect(detail).toEqual({
      colors: { home: fixture.teams.get(pending.home_team)!.color, away: '#ffb612' },
    });
    expect(startBusy()).toBe(true);
    expect(el.dataset.state).toBe('config');
  });

  it('shows why the game could not start, and Start Game can be pressed again', () => {
    pressStart();
    el.startFailed('The league could not play this game.');
    const error = part('error');
    expect(error.hidden).toBe(false);
    expect(error.textContent).toBe('The league could not play this game.');
    expect(startBusy()).toBe(false);
    expect(pressStart()).not.toBeNull();
  });

  it('ignores startFailed when no start is waiting', () => {
    el.startFailed('Nothing to fail');
    expect(part('error').hidden).toBe(true);
  });

  it('plays the game file that comes after Start Game from the start', async () => {
    pressStart();
    await el.loadGameFile(replay);
    expect(el.dataset.state).toBe('pregame');
    expect(startBusy()).toBe(false);
    expect(part('error').hidden).toBe(true);
    expect(context().view).toBe('log');
  });

  it('opens a played game finished with { at: "end" }', async () => {
    await el.loadGameFile(replay, { at: 'end' });
    expect(el.dataset.state).toBe('postgame');
    const { home, away } = replay.matchupConfig;
    const winner = winningSideOf(replay.finalContext);
    const banner = part('winner-banner').textContent;
    if (winner === null) expect(banner).toBe('Tie game');
    else expect(banner).toBe(`${(winner === 'home' ? home : away).name} win!`);
    const score = part('final-score').textContent!;
    expect(score).toContain(home.short_name);
    expect(score).toContain(away.short_name);
    expect(score).toContain(' – ');
  });

  it('fires game-state-change on each move', async () => {
    const states: string[] = [];
    el.addEventListener('game-state-change', (e) => states.push((e as CustomEvent).detail.state));
    await el.loadGameFile(replay, { at: 'end' });
    expect(states).toEqual(['pregame', 'postgame']);
  });

  it('labels the postgame button with exit-label and fires game-exit from it', async () => {
    el.setAttribute('exit-label', 'Back to Week 3');
    await el.loadGameFile(replay, { at: 'end' });
    const exit = part('new-game-button');
    expect(exit.textContent).toBe('Back to Week 3');
    let exited = false;
    el.addEventListener('game-exit', () => (exited = true));
    exit.click();
    expect(exited).toBe(true);
    expect(el.dataset.state).toBe('postgame');
  });

  it('shows the Game Summary on a wact-table with the team names', async () => {
    await el.loadGameFile(replay, { at: 'end' });
    part('summary-button').click();
    expect(el.hasAttribute('data-stats')).toBe(true);
    expect(part('stats-home-header').textContent).toBe(replay.matchupConfig.home.name);
    const rows = part('stats-body').querySelectorAll('wact-tr');
    const expected = buildGameSummaryRows(replay.homeStats, replay.awayStats);
    expect(rows).toHaveLength(expected.length);
    expect(rows[0].firstElementChild!.textContent).toBe(expected[0].label);
  });

  describe('loadFinal (no play-by-play)', () => {
    beforeEach(() => el.loadFinal(finalGame()));

    it('opens in postgame with the final score', () => {
      expect(el.dataset.state).toBe('postgame');
      expect(context().scoreboard.getAttribute('status')).toBe('Final');
      expect(part('final-score').textContent).toContain(String(played.context.home_score));
    });

    it('captions the field FINAL and turns playback off', () => {
      expect(part('field').getAttribute('caption')).toBe('FINAL');
      expect((part('controls') as unknown as { disabled: boolean }).disabled).toBe(true);
    });

    it('shows the final stats in place of the game log', () => {
      expect(context().view).toBe('final-stats');
      expect(context().finalStats?.home).toEqual(played.home_stats);
      expect(context().homeName).toBe(fixture.teams.get(played.home_team)!.name);
    });

    it('hides Export and Game Summary', () => {
      expect(el.hasAttribute('data-final-only')).toBe(true);
      expect(getComputedStyle(part('postgame-actions')).display).toBe('none');
    });

    it('is undone by the next game file', async () => {
      await el.loadGameFile(replay);
      expect(part('field').hasAttribute('caption')).toBe(false);
      expect(context().view).toBe('log');
      expect(context().finalStats).toBeNull();
      expect(el.hasAttribute('data-final-only')).toBe(false);
    });

    it('leaves the table empty when the stats are missing', () => {
      el.loadFinal({ ...finalGame(), homeStats: undefined });
      expect(context().finalStats).toBeNull();
    });
  });

  it('goes back to the matchup form on reset()', async () => {
    await el.loadGameFile(replay, { at: 'end' });
    el.reset();
    expect(el.dataset.state).toBe('config');
  });

  it('puts its headings at heading-level (default 2)', () => {
    for (const id of ['matchup-config', 'context', 'stats-section']) {
      expect(part(id).getAttribute('heading-level')).toBe('2');
    }
    el.setAttribute('heading-level', '3');
    expect(part('stats-section').getAttribute('heading-level')).toBe('3');
  });
});

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { OffensiveStats } from '@whatsacomputertho/fbsim-core/web';
import { WACTScoreboard } from '../../components/wact-scoreboard.js';
import { WACTGameLog } from '../../components/wact-game-log.js';
import { WACTGameContext } from '../../components/wact-game-context.js';
import { buildGameSummaryRows } from '../../components/game-summary.js';
import { seasonFixture } from '../fixtures/league.js';

const played = seasonFixture().finals[0];
const stats = {
  home: played.home_stats as OffensiveStats,
  away: played.away_stats as OffensiveStats,
};

describe('WACTGameContext', () => {
  let el: WACTGameContext;

  beforeEach(async () => {
    if (!customElements.get('wact-scoreboard')) {
      customElements.define('wact-scoreboard', WACTScoreboard);
    }
    if (!customElements.get('wact-game-log')) {
      customElements.define('wact-game-log', WACTGameLog);
    }
    if (!customElements.get('wact-game-context')) {
      customElements.define('wact-game-context', WACTGameContext);
    }
    el = document.createElement('wact-game-context') as WACTGameContext;
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    el.remove();
  });

  it('should have the correct tag name', () => {
    expect(WACTGameContext.tagName).toBe('wact-game-context');
  });

  it('should create a shadow root', () => {
    expect(el.root).toBeDefined();
    expect(el.root.mode).toBe('open');
  });

  it('should contain a wact-scoreboard element', () => {
    const scoreboard = el.root.getElementById('game-context__scoreboard');
    expect(scoreboard).not.toBeNull();
  });

  it('should contain a wact-game-log element', () => {
    const gameLog = el.root.getElementById('game-context__game-log');
    expect(gameLog).not.toBeNull();
  });

  it('should expose scoreboard via getter', () => {
    expect(el.scoreboard).not.toBeNull();
  });

  it('should expose gameLog via getter', () => {
    expect(el.gameLog).not.toBeNull();
  });

  describe('final stats', () => {
    const section = (): HTMLElement => el.root.getElementById('game-context__final-stats')!;
    const bodyRows = (): Element[] =>
      Array.from(el.root.getElementById('game-context__final-body')!.children);

    it('shows the game log by default', () => {
      expect(el.view).toBe('log');
      expect(el.gameLog.hidden).toBe(false);
      expect(section().hidden).toBe(true);
    });

    it('shows the final stats in place of the log with view="final-stats"', () => {
      el.setAttribute('view', 'final-stats');
      expect(el.view).toBe('final-stats');
      expect(el.gameLog.hidden).toBe(true);
      expect(section().hidden).toBe(false);
      el.view = 'log';
      expect(el.gameLog.hidden).toBe(false);
      expect(section().hidden).toBe(true);
    });

    it('renders the summary rows from finalStats', () => {
      el.finalStats = stats;
      const expected = buildGameSummaryRows(stats.home, stats.away);
      const rows = bodyRows();
      expect(rows).toHaveLength(expected.length);
      const cells = Array.from(rows[1].children).map((cell) => cell.textContent);
      expect(cells).toEqual([expected[1].label, expected[1].home, expected[1].away]);
    });

    it('keeps its own copy of finalStats', () => {
      const copy = structuredClone(stats);
      el.finalStats = copy;
      copy.home.passing.yards = -1;
      expect(el.finalStats?.home.passing.yards).toBe(stats.home.passing.yards);
    });

    it('empties the table when finalStats is cleared', () => {
      el.finalStats = stats;
      el.finalStats = null;
      expect(bodyRows()).toHaveLength(0);
      expect(el.finalStats).toBeNull();
    });

    it('heads the columns with the team names', () => {
      const header = (side: string): string | null =>
        el.root.getElementById(`game-context__${side}-header`)!.textContent;
      expect(header('home')).toBe('Home');
      el.homeName = 'Packers';
      el.setAttribute('away-name', 'Vikings');
      expect(header('home')).toBe('Packers');
      expect(header('away')).toBe('Vikings');
    });

    it('puts the Final Stats heading at heading-level (default 2)', () => {
      expect(section().getAttribute('heading-level')).toBe('2');
      el.setAttribute('heading-level', '4');
      expect(section().getAttribute('heading-level')).toBe('4');
    });
  });
});

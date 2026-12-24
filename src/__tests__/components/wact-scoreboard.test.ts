import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import type { GameContext } from '@whatsacomputertho/fbsim-core/web';
import { WACTScoreboard } from '../../components/wact-scoreboard.js';
import { initFbsimCore } from '../../services/fbsim-core.js';

describe('WACTScoreboard', () => {
  let el: WACTScoreboard;
  /** fbsim-core's opening context; each test changes only what it is about. */
  let opening: GameContext;

  const part = (id: string): HTMLElement => el.root.getElementById(id) as HTMLElement;
  const context = (changes: Partial<GameContext> = {}): GameContext => ({ ...opening, ...changes });

  beforeAll(async () => {
    const core = await initFbsimCore();
    opening = core.createGameContext() as GameContext;
  });

  beforeEach(async () => {
    if (!customElements.get('wact-scoreboard')) {
      customElements.define('wact-scoreboard', WACTScoreboard);
    }
    el = document.createElement('wact-scoreboard') as WACTScoreboard;
    el.setAttribute('home-team', 'PHI');
    el.setAttribute('away-team', 'DAL');
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    el.remove();
    vi.useRealTimers();
  });

  it('should have the correct tag name', () => {
    expect(WACTScoreboard.tagName).toBe('wact-scoreboard');
  });

  it('should create a shadow root', () => {
    expect(el.root).toBeDefined();
    expect(el.root.mode).toBe('open');
  });

  it('shows the team names from attributes', () => {
    expect(part('scoreboard__home-name').textContent).toBe('PHI');
    expect(part('scoreboard__away-name').textContent).toBe('DAL');
    el.homeTeam = 'NYG';
    expect(part('scoreboard__home-name').textContent).toBe('NYG');
  });

  it('loads a logo from an attribute', () => {
    el.setAttribute('home-logo', 'https://example.com/home.png');
    expect((part('scoreboard__home-logo') as HTMLImageElement).src).toBe(
      'https://example.com/home.png',
    );
  });

  it('shows the status text', () => {
    el.setAttribute('status', 'Pregame');
    expect(part('scoreboard__status').textContent).toBe('Pregame');
  });

  it('shows 0–0 and no game details without a context', () => {
    expect(el.context).toBeNull();
    expect(part('scoreboard__home-score').textContent).toBe('0');
    expect(part('scoreboard__quarter').textContent).toBe('');
    expect(part('scoreboard__yard-line').hidden).toBe(true);
  });

  it('shows the scores from the context', () => {
    el.context = context({ home_score: 21, away_score: 14 });
    expect(part('scoreboard__home-score').textContent).toBe('21');
    expect(part('scoreboard__away-score').textContent).toBe('14');
  });

  it('flashes a score that changes, not one that stays', () => {
    el.context = context({ home_score: 7, away_score: 0 });
    el.context = context({ home_score: 14, away_score: 0 });
    expect(part('scoreboard__home-score').classList).toContain('scoreboard__team-score--flash');
    expect(part('scoreboard__away-score').classList).not.toContain('scoreboard__team-score--flash');
  });

  it('marks the team with the ball', () => {
    el.context = context({ home_possession: true });
    expect(part('scoreboard__home').classList).toContain('scoreboard__team--possession');
    expect(part('scoreboard__away').classList).not.toContain('scoreboard__team--possession');
    el.context = context({ home_possession: false });
    expect(part('scoreboard__home').classList).not.toContain('scoreboard__team--possession');
    expect(part('scoreboard__away').classList).toContain('scoreboard__team--possession');
  });

  it('shows the period and the clock left in the quarter', () => {
    el.context = context({ quarter: 2, half_seconds: 1800 });
    expect(part('scoreboard__quarter').textContent).toBe('Q2');
    expect(part('scoreboard__clock').textContent).toBe('15:00');
    el.context = context({ quarter: 3, half_seconds: 1500 });
    expect(part('scoreboard__quarter').textContent).toBe('Q3');
    expect(part('scoreboard__clock').textContent).toBe('10:00');
    el.context = context({ quarter: 5, half_seconds: 600 });
    expect(part('scoreboard__quarter').textContent).toBe('OT');
  });

  it('shows the down and distance during a down', () => {
    el.context = context({ down: 3, distance: 7 });
    expect(part('scoreboard__down-distance').textContent).toBe('3rd & 7');
    expect(part('scoreboard__down-distance').hidden).toBe(false);
  });

  it('hides the ball spot and down outside a down', () => {
    el.context = context({ down: 0 });
    expect(part('scoreboard__yard-line').hidden).toBe(true);
    expect(part('scoreboard__down-distance').hidden).toBe(true);
  });

  it.each([
    [true, 25, 'Ball on PHI 25'],
    [true, 75, 'Ball on DAL 25'],
    [false, 25, 'Ball on DAL 25'],
    [false, 75, 'Ball on PHI 25'],
    [true, 50, 'Ball on 50'],
  ])(
    'names the ball spot by end zone (home toward 100: %s, yard %i)',
    (homePositive, yardLine, text) => {
      el.context = context({ down: 1, yard_line: yardLine, home_positive_direction: homePositive });
      expect(part('scoreboard__yard-line').textContent).toBe(text);
    },
  );

  it('keeps its own copy of the context', () => {
    const given = context({ home_score: 3 });
    el.context = given;
    given.home_score = 99;
    expect(el.context?.home_score).toBe(3);
  });
});

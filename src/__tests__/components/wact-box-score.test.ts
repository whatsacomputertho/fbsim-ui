import { describe, it, expect } from 'vitest';
import { WACTBoxScore } from '../../components/wact-box-score.js';

describe('WACTBoxScore', () => {
  let el: WACTBoxScore;

  beforeEach(async () => {
    if (!customElements.get('wact-box-score')) {
      customElements.define('wact-box-score', WACTBoxScore);
    }
    el = document.createElement('wact-box-score') as WACTBoxScore;
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    el.remove();
  });

  it('does not load a logo that is not an image address', () => {
    el.setAttribute('home-logo', 'javascript:alert(1)');
    const img = el.root.getElementById('box-score__home-logo') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('');
  });

  it('should have the correct tag name', () => {
    expect(WACTBoxScore.tagName).toBe('wact-box-score');
  });

  it('should create a shadow root', () => {
    expect(el.root).toBeDefined();
    expect(el.root.mode).toBe('open');
  });

  it('should update home team text when attribute changes', () => {
    el.setAttribute('home-team', 'Eagles');
    const homeTeam = el.root.getElementById('box-score__home-team') as HTMLParagraphElement;
    expect(homeTeam.innerHTML).toBe('Eagles');
  });

  it('should update away team text when attribute changes', () => {
    el.setAttribute('away-team', 'Cowboys');
    const awayTeam = el.root.getElementById('box-score__away-team') as HTMLParagraphElement;
    expect(awayTeam.innerHTML).toBe('Cowboys');
  });

  it('shows 0–0 and no winner without a score', () => {
    expect(el.score).toBeNull();
    expect(el.root.getElementById('box-score__home-score')?.textContent).toBe('0');
    expect(el.hasAttribute('winner')).toBe(false);
  });

  it.each([
    [28, 14, 'home'],
    [10, 24, 'away'],
    [17, 17, 'tie'],
  ])('shows %i–%i and reflects winner="%s"', (home, away, winner) => {
    el.score = { home_score: home, away_score: away };
    expect(el.root.getElementById('box-score__home-score')?.textContent).toBe(String(home));
    expect(el.root.getElementById('box-score__away-score')?.textContent).toBe(String(away));
    expect(el.winner).toBe(winner);
    expect(el.getAttribute('winner')).toBe(winner);
  });

  it('takes a simulation result as it is, keeping only the scores', () => {
    const result = { home_team: 'Bears', away_team: 'Lions', home_score: 21, away_score: 3 };
    el.score = result;
    result.home_score = 0;
    expect(el.score).toEqual({ home_score: 21, away_score: 3 });
    el.score = null;
    expect(el.hasAttribute('winner')).toBe(false);
  });

  it('should update logo src when logo attribute changes', () => {
    el.setAttribute('home-logo', 'https://example.com/home.png');
    const homeLogo = el.root.getElementById('box-score__home-logo') as HTMLImageElement;
    expect(homeLogo.getAttribute('src')).toBe('https://example.com/home.png');
  });

  it('shows team names as text, never as markup', () => {
    const name = '<img src=x onerror="alert(1)">Eagles';
    el.setAttribute('home-team', name);
    el.setAttribute('away-team', name);
    for (const id of ['box-score__home-team', 'box-score__away-team']) {
      const team = el.root.getElementById(id) as HTMLParagraphElement;
      expect(team.textContent).toBe(name);
      expect(team.querySelector('img')).toBeNull();
    }
  });
});

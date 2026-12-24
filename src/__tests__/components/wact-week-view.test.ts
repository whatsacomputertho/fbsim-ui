import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import '../../register.js';
import type { WACTWeekView } from '../../components/league/wact-week-view.js';
import type { WACTMatchupCard } from '../../components/wact-matchup-card.js';
import { scheduleFixture } from '../fixtures/league.js';

// The week view as the page drives it, on a five-week season scheduled and played by fbsim-core.
const fixture = scheduleFixture();
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('WACTWeekView', () => {
  let el: WACTWeekView;

  const part = <T extends Element = HTMLElement>(id: string): T =>
    el.root.getElementById(`week-view__${id}`) as unknown as T;
  const header = (): HTMLElement => part('header');
  const cards = (): WACTMatchupCard[] =>
    Array.from(part('matchups').querySelectorAll('wact-matchup-card'));
  /** Routes the view asks for, in order. */
  const routes: string[] = [];
  const onNavigate = (e: Event): void => {
    routes.push((e as CustomEvent<{ route: string }>).detail.route);
  };

  const show = async (week: number, weeks = fixture.weeks): Promise<void> => {
    el.setAttribute('week', String(week));
    el.weeks = weeks;
    el.teams = fixture.teams;
    await flush();
  };

  beforeEach(async () => {
    routes.length = 0;
    document.addEventListener('breadcrumb-navigate', onNavigate);
    el = document.createElement('wact-week-view') as WACTWeekView;
    el.setAttribute('year', String(fixture.year));
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    document.removeEventListener('breadcrumb-navigate', onNavigate);
    el.remove();
  });

  it('shows placeholders, busy, until the weeks and teams are set', () => {
    expect(part('body').getAttribute('aria-busy')).toBe('true');
    expect(part('skeleton').hidden).toBe(false);
    expect(part('pager').hidden).toBe(true);
    expect(part('matchups').hidden).toBe(true);
  });

  it('heads an unfinished week In Progress, with the trail to the schedule', async () => {
    await show(4);
    expect(header().getAttribute('heading')).toBe('Week 4');
    expect(header().getAttribute('subheading')).toBe('2025 Season · Regular Season · In Progress');
    expect(part('crumb-season').getAttribute('href')).toBe('/league/seasons/2025');
    expect(part('crumb-schedule').getAttribute('href')).toBe('/league/seasons/2025/schedule');
    expect(part('crumb-week').textContent).toBe('Week 4');
    expect(part('body').getAttribute('aria-busy')).toBe('false');
  });

  it('heads a finished week Complete and a week to come Pending', async () => {
    await show(2);
    expect(header().getAttribute('subheading')).toBe('2025 Season · Regular Season · Complete');
    await show(5);
    expect(header().getAttribute('subheading')).toBe('2025 Season · Regular Season · Pending');
  });

  it("lists the week's games with how many are final", async () => {
    await show(4);
    const games = fixture.weeks[3].matchups;
    expect(cards()).toHaveLength(games.length);
    expect(cards()[0].matchup).toEqual(games[0]);
    expect(cards()[0].awayTeam).toEqual(fixture.teams.get(games[0].away_team));
    expect(cards()[0].awayMark).toEqual({
      logo: undefined,
      color: fixture.teams.get(games[0].away_team)!.color,
    });
    expect(part('matchups').getAttribute('meta')).toBe('1 of 2 final');
  });

  it('opens a game in its matchup view', async () => {
    await show(4);
    cards()[1].dispatchEvent(new CustomEvent('matchup-open', { bubbles: true }));
    expect(routes).toEqual(['/league/seasons/2025/weeks/4/matchups/1']);
  });

  it('pages to the weeks either side, with the position between', async () => {
    await show(4);
    expect(part('position').textContent).toBe('Week 4 of 5');
    expect(part('prev').textContent).toContain('Week 3');
    expect(part('next').textContent).toContain('Week 5');
    part('prev').click();
    part('next').click();
    expect(routes).toEqual(['/league/seasons/2025/weeks/3', '/league/seasons/2025/weeks/5']);
  });

  it('has no previous week on week 1 and no next week on the last', async () => {
    await show(1);
    expect(part('prev').classList.contains('absent')).toBe(true);
    expect(part('prev').hasAttribute('disabled')).toBe(true);
    expect(part('next').classList.contains('absent')).toBe(false);
    await show(5);
    expect(part('next').classList.contains('absent')).toBe(true);
    expect(part('next').hasAttribute('disabled')).toBe(true);
  });

  it('puts the season actions in the header', async () => {
    await show(4);
    const menu = part('actions');
    expect(menu.getAttribute('slot')).toBe('actions');
    expect(menu.hidden).toBe(false);
    const labels = Array.from(menu.querySelectorAll('wact-menu-item')).map((i) => i.textContent);
    expect(labels).toEqual([
      'Simulate Week 4…',
      'Simulate Rest of Season…',
      'Team Stats',
      'Season Settings',
    ]);
  });

  it('follows the phase attribute for the menu', async () => {
    el.setAttribute('phase', 'complete');
    await show(4);
    const labels = Array.from(part('actions').querySelectorAll('wact-menu-item')).map(
      (i) => i.textContent,
    );
    expect(labels).toEqual(['Team Stats']);
  });

  it('offers Start Playoffs once every week is played', async () => {
    await show(5, fixture.completeWeeks);
    const first = part('actions').querySelector('wact-menu-item');
    expect(first?.textContent).toBe('Start Playoffs…');
    expect(header().getAttribute('subheading')).toBe('2025 Season · Regular Season · Complete');
  });

  it('shows a simulate failure in a ribbon, and hides it when dismissed', async () => {
    await show(4);
    el.settleAction('The league could not simulate Week 4.');
    const ribbon = part('error');
    expect(ribbon.hidden).toBe(false);
    expect(ribbon.textContent).toBe('The league could not simulate Week 4.');
    ribbon.dispatchEvent(new CustomEvent('ribbon-dismiss', { bubbles: true, cancelable: true }));
    expect(ribbon.isConnected).toBe(true);
    expect(ribbon.hidden).toBe(true);
    el.settleAction();
    expect(ribbon.hidden).toBe(true);
  });

  it('shows the new results when the page sets the weeks again', async () => {
    await show(4);
    await show(4, fixture.completeWeeks);
    expect(part('matchups').getAttribute('meta')).toBe('2 of 2 final');
    expect(header().getAttribute('subheading')).toBe('2025 Season · Regular Season · Complete');
  });
});

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import '../../register.js';
import type { WACTScheduleView } from '../../components/league/wact-schedule-view.js';
import type { WACTMatchupCard } from '../../components/wact-matchup-card.js';
import { scheduleFixture } from '../fixtures/league.js';

// The schedule view on a five-week season scheduled and played by fbsim-core.
const fixture = scheduleFixture();
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('WACTScheduleView', () => {
  let el: WACTScheduleView;

  const part = <T extends Element = HTMLElement>(id: string): T =>
    el.root.getElementById(`schedule-view__${id}`) as unknown as T;
  const tiles = (): HTMLElement[] => Array.from(part('tiles').querySelectorAll('wact-card'));
  const routes: string[] = [];
  const onNavigate = (e: Event): void => {
    routes.push((e as CustomEvent<{ route: string }>).detail.route);
  };

  const show = async (weeks = fixture.weeks): Promise<void> => {
    el.weeks = weeks;
    el.teams = fixture.teams;
    await flush();
  };

  beforeEach(async () => {
    routes.length = 0;
    document.addEventListener('breadcrumb-navigate', onNavigate);
    el = document.createElement('wact-schedule-view') as WACTScheduleView;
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
    expect(part('weeks').hidden).toBe(true);
  });

  it('heads the page with the current week', async () => {
    await show();
    const header = part('header');
    expect(header.getAttribute('heading')).toBe('Schedule');
    expect(header.getAttribute('subheading')).toBe('2025 Season · Regular Season · Week 4 of 5');
  });

  it('shows a tile per week with its status, the current week active', async () => {
    await show();
    expect(tiles().map((t) => [t.getAttribute('heading'), t.getAttribute('subheading')])).toEqual([
      ['Week 1', 'Final'],
      ['Week 2', 'Final'],
      ['Week 3', 'Final'],
      ['Week 4', 'In Progress'],
      ['Week 5', 'Pending'],
    ]);
    const states = tiles().map((t) =>
      ['active', 'recessed', 'subdued'].filter((attr) => t.hasAttribute(attr)).join(),
    );
    expect(states).toEqual(['recessed', 'recessed', 'recessed', 'active', 'subdued']);
    expect(tiles().every((t) => t.getAttribute('interactive') === 'link')).toBe(true);
    expect(part('weeks-meta').textContent).toBe('3 of 5 complete');
  });

  it('opens a week from its tile', async () => {
    await show();
    tiles()[1].dispatchEvent(new CustomEvent('card-activate', { bubbles: true }));
    expect(routes).toEqual(['/league/seasons/2025/weeks/2']);
  });

  it("lists the current week's games, with View week", async () => {
    await show();
    const list = part('current');
    expect(list.getAttribute('label')).toBe('Week 4 — In Progress');
    expect(list.getAttribute('meta')).toBe('1 of 2 final');
    expect(list.getAttribute('action-label')).toBe('View week →');
    expect(list.querySelectorAll('wact-matchup-card')).toHaveLength(2);
    list.dispatchEvent(new CustomEvent('section-action', { bubbles: true }));
    const card = list.querySelector('wact-matchup-card') as WACTMatchupCard;
    card.dispatchEvent(new CustomEvent('matchup-open', { bubbles: true }));
    expect(routes).toEqual([
      '/league/seasons/2025/weeks/4',
      '/league/seasons/2025/weeks/4/matchups/0',
    ]);
  });

  it('shows the last week once the season is played', async () => {
    await show(fixture.completeWeeks);
    expect(part('header').getAttribute('subheading')).toBe(
      '2025 Season · Regular Season · Complete',
    );
    expect(part('current').getAttribute('label')).toBe('Week 5 — Final');
    expect(tiles()[4].hasAttribute('active')).toBe(true);
    expect(part('weeks-meta').textContent).toBe('5 of 5 complete');
  });

  it('offers Generate Schedule when there is no schedule yet', async () => {
    await show([]);
    expect(part('empty').hidden).toBe(false);
    expect(part('weeks').hidden).toBe(true);
    expect(part('current').hidden).toBe(true);
    part('generate').click();
    expect(routes).toEqual(['/league/seasons/2025/schedule/new']);
    const items = Array.from(part('actions').querySelectorAll('wact-menu-item'));
    expect(items.map((i) => i.textContent)).toEqual(['Generate Schedule']);
  });
});

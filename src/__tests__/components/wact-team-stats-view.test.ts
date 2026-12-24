import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import '../../register.js';
import type { WACTTeamStatsView } from '../../components/league/wact-team-stats-view.js';
import { teamsFixture } from '../fixtures/league.js';

// Team stats as the page drives them, totalled from a season played by fbsim-core.
const fixture = teamsFixture();
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('WACTTeamStatsView', () => {
  let el: WACTTeamStatsView;

  const part = <T extends Element = HTMLElement>(id: string): T =>
    el.root.getElementById(`team-stats-view__${id}`) as unknown as T;
  const headers = (): Element[] => [...part('head').querySelectorAll('wact-th')];
  const rows = (): string[][] =>
    [...part('rows').querySelectorAll('wact-tr')].map((row) =>
      [...row.querySelectorAll('wact-td')].map(
        (cell) =>
          cell.querySelector('wact-team-identity')?.getAttribute('name') ?? cell.textContent ?? '',
      ),
    );

  const show = async (weeks = fixture.regularSeason.weeks): Promise<void> => {
    el.weeks = weeks;
    el.teams = fixture.teams;
    await flush();
  };

  beforeEach(async () => {
    el = document.createElement('wact-team-stats-view') as WACTTeamStatsView;
    el.setAttribute('year', String(fixture.year));
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    el.remove();
  });

  it('shows placeholders, busy, until the weeks and teams are set', () => {
    expect(part('body').getAttribute('aria-busy')).toBe('true');
    expect(part('skeleton').hidden).toBe(false);
    expect(part('table').hidden).toBe(true);
  });

  it('heads a season with the weeks the totals run through', async () => {
    await show();
    const header = part('header');
    expect(header.getAttribute('heading')).toBe('Team Stats');
    expect(header.getAttribute('subheading')).toBe('2025 Season · Through Week 4');
    expect(part('crumb-2').getAttribute('href')).toBe('/league/seasons/2025');
    expect(part('crumb-3').hasAttribute('href')).toBe(false);
  });

  it('ranks passing by yards, the most first', async () => {
    await show();
    expect(part('table').getAttribute('caption')).toBe('Passing stats');
    expect(headers()[4].getAttribute('sort')).toBe('descending');
    expect(headers()[4].textContent).toContain('Yards');
    expect(rows()).toEqual([
      ['1', 'Packers', '89/146', '61.0%', '1,121', '12', '1'],
      ['2', 'Bears', '69/151', '45.7%', '929', '10', '1'],
      ['3', 'Lions', '56/99', '56.6%', '903', '5', '1'],
      ['4', 'Vikings', '56/104', '53.8%', '661', '6', '0'],
    ]);
  });

  it('switches category with the tabs, sorted by yards again', async () => {
    await show();
    part('tabs').dispatchEvent(
      new CustomEvent('tab-change', { bubbles: true, detail: { value: 'rushing' } }),
    );
    await flush();
    expect(el.category).toBe('rushing');
    expect(part('table').getAttribute('caption')).toBe('Rushing stats');
    expect(rows()[0]).toEqual(['1', 'Packers', '95', '426', '4.48', '4', '0']);
    expect(rows().map((r) => r[1])).toEqual(['Packers', 'Bears', 'Lions', 'Vikings']);
    el.category = 'receiving';
    await flush();
    expect(rows()[1]).toEqual(['2', 'Bears', '69', '151', '933', '10', '0']);
  });

  it('sorts by a pressed header itself, so the ranks follow the order', async () => {
    await show();
    const event = new CustomEvent('sort-change', {
      bubbles: true,
      cancelable: true,
      detail: { column: 3, direction: 'ascending' },
    });
    part('table').dispatchEvent(event);
    await flush();
    expect(event.defaultPrevented).toBe(true);
    expect(rows().map((r) => [r[0], r[1]])).toEqual([
      ['1', 'Bears'],
      ['2', 'Vikings'],
      ['3', 'Lions'],
      ['4', 'Packers'],
    ]);
    expect(headers()[3].getAttribute('sort')).toBe('ascending');
    expect(headers()[4].hasAttribute('sort')).toBe(false);
  });

  it('shows the empty message before any game is finished', async () => {
    await show(fixture.preSeason.weeks);
    expect(rows()).toEqual([]);
    expect(part('header').getAttribute('subheading')).toBe('2025 Season');
  });

  it('heads the league history for all time', async () => {
    el.setAttribute('scope', 'all-time');
    el.years = [2025, 2022, 2023, 2024];
    await show();
    const header = part('header');
    expect(header.getAttribute('heading')).toBe('All-Time Team Stats');
    expect(header.getAttribute('subheading')).toBe('4 Seasons · 2022–2025');
    expect(part('crumb-1').textContent).toBe('Dashboard');
    expect(part('crumb-1').getAttribute('href')).toBe('/league');
    expect(part('crumb-3').textContent).toBe('Stats');
  });
});

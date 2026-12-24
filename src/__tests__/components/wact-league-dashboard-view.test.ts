import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import '../../register.js';
import type {
  LeagueSaveIntent,
  WACTLeagueDashboardView,
} from '../../views/wact-league-dashboard-view.js';
import type { SeasonCreateIntent } from '../../views/season-create.js';
import type { WACTCheckbox } from '../../components/wact-checkbox.js';
import type { WACTTeamList } from '../../components/wact-team-list.js';
import type { SeasonTeam } from '../../views/season-view.js';
import { leagueFixture } from '../fixtures/league.js';

// The league dashboard as the page drives it, on a league whose seasons fbsim-core played.
const league = leagueFixture();
const latest = new Map<number, SeasonTeam | null>(
  [0, 1, 2, 3].map((id) => [id, league.current.teams.get(id) as SeasonTeam]),
);
const championships = new Map([...league.history].map(([id, h]) => [id, h.championshipWins]));
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('WACTLeagueDashboardView', () => {
  let el: WACTLeagueDashboardView;

  const part = <T extends Element = HTMLElement>(id: string): T =>
    el.root.getElementById(`league-dashboard-view__${id}`) as unknown as T;
  const past = (): [string | null, string | null][] =>
    Array.from(part('past-list').querySelectorAll('wact-card')).map((card) => [
      card.getAttribute('heading'),
      card.getAttribute('subheading'),
    ]);
  const spinner = (): boolean =>
    !part('save').shadowRoot!.getElementById('btn-spinner')!.classList.contains('hidden');
  const routes: string[] = [];
  const intents: (LeagueSaveIntent | SeasonCreateIntent)[] = [];
  const onNavigate = (e: Event): void => {
    routes.push((e as CustomEvent<{ route: string }>).detail.route);
  };
  const onIntent = (e: Event): void => {
    intents.push((e as CustomEvent<LeagueSaveIntent | SeasonCreateIntent>).detail);
  };
  const fill = async (current = league.current, seasons = league.seasons): Promise<void> => {
    el.teams = latest;
    el.championships = championships;
    el.current = current;
    el.seasons = seasons;
    await flush();
  };

  beforeEach(async () => {
    routes.length = 0;
    intents.length = 0;
    document.addEventListener('breadcrumb-navigate', onNavigate);
    document.addEventListener('wact-league-intent', onIntent);
    el = document.createElement('wact-league-dashboard-view') as WACTLeagueDashboardView;
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    document.removeEventListener('breadcrumb-navigate', onNavigate);
    document.removeEventListener('wact-league-intent', onIntent);
    el.remove();
  });

  it('shows placeholders, busy, until every property is set', async () => {
    el.teams = latest;
    el.championships = championships;
    el.seasons = league.seasons;
    await flush();
    expect(part('body').getAttribute('aria-busy')).toBe('true');
    expect(part('skeleton').hidden).toBe(false);
    expect(part('content').hidden).toBe(true);
    el.current = null;
    await flush();
    expect(part('body').getAttribute('aria-busy')).toBe('false');
    expect(part('content').hidden).toBe(false);
  });

  it('shows the first four teams with their championships and latest records', async () => {
    await fill();
    const list = part<WACTTeamList>('teams');
    expect(list.getAttribute('limit')).toBe('4');
    expect(list.getAttribute('layout')).toBe('grid');
    const standings = new Map(league.core.get(2025)!.standings);
    for (const entry of list.teams) expect(entry.record).toEqual(standings.get(entry.id));
  });

  it('shows the season under way and the past ones newest first with champions', async () => {
    await fill();
    const card = part('current');
    expect(card.hidden).toBe(false);
    expect(card.getAttribute('heading')).toBe('2025');
    expect(card.getAttribute('subheading')).toBe('Week 4 of 6 — Not Started');
    expect(part('none').hidden).toBe(true);
    expect(past()).toEqual([
      ['2024', `Champion: ${league.champions.get(2024)}`],
      ['2023', `Champion: ${league.champions.get(2023)}`],
    ]);
    expect(part('no-past').hidden).toBe(true);
  });

  it('counts a complete current season as past and offers a new one', async () => {
    await fill(league.currentComplete, []);
    expect(part('current').hidden).toBe(true);
    expect(part('none').hidden).toBe(false);
    expect(past().map(([year]) => year)).toEqual(['2025']);
    expect(past()[0][1]).toMatch(/^Champion: /);
  });

  it('shows a new league with no teams and no seasons', async () => {
    el.teams = new Map();
    el.championships = new Map();
    el.current = null;
    el.seasons = [];
    await flush();
    expect(part<WACTTeamList>('teams').teams).toEqual([]);
    expect(part('none').hidden).toBe(false);
    expect(part('no-past').hidden).toBe(false);
    expect(part('all-seasons').parentElement!.hidden).toBe(true);
  });

  it('starts a season copied from the newest, once until the page settles it', async () => {
    await fill(league.currentComplete, league.seasons);
    part('new').click();
    const dialog = part('dialog');
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(dialog.getAttribute('heading')).toBe('Start the 2026 Season?');
    expect(part('dialog-body').textContent).toBe('A new pre-season is created after 2025.');
    const copy = part<WACTCheckbox>('copy');
    expect(copy.getAttribute('label')).toBe('Copy from the 2025 season');
    expect(copy.checked).toBe(true);
    dialog.dispatchEvent(new CustomEvent('dialog-confirm', { bubbles: true }));
    dialog.dispatchEvent(new CustomEvent('dialog-confirm', { bubbles: true }));
    expect(intents).toEqual([{ type: 'season-create', copyFrom: 2025 }]);
    expect(dialog.hasAttribute('busy')).toBe(true);
    el.settleAction('Current season still in progress');
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(part('error').hidden).toBe(false);
    copy.checked = false;
    dialog.dispatchEvent(new CustomEvent('dialog-confirm', { bubbles: true }));
    expect(intents[1]).toEqual({ type: 'season-create' });
    el.settleAction();
    expect(dialog.hasAttribute('open')).toBe(false);
    expect(part('error').hidden).toBe(true);
  });

  it('starts the first season with nothing to copy', async () => {
    el.teams = latest;
    el.championships = new Map();
    el.current = null;
    el.seasons = [];
    await flush();
    part('new').click();
    expect(part('dialog').getAttribute('heading')).toBe('Start a New Season?');
    expect(part('copy').hidden).toBe(true);
    part('dialog').dispatchEvent(new CustomEvent('dialog-confirm', { bubbles: true }));
    expect(intents).toEqual([{ type: 'season-create' }]);
  });

  it('shows Save only when the page can save, with a spinner until it is settled', async () => {
    await fill();
    expect(part('save').hidden).toBe(true);
    el.saveable = true;
    await flush();
    expect(part('save').hidden).toBe(false);
    part('save').click();
    part('save').click();
    expect(intents).toEqual([{ type: 'league-save' }]);
    expect(spinner()).toBe(true);
    el.settleAction('The file could not be written');
    expect(spinner()).toBe(false);
    expect(part('error').textContent).toBe('The file could not be written');
  });

  it('opens a team, a season and the full lists', async () => {
    await fill();
    part('teams').dispatchEvent(
      new CustomEvent('team-open', { detail: { id: 1 }, bubbles: true, composed: true }),
    );
    part('current').dispatchEvent(new CustomEvent('card-activate', { bubbles: true }));
    part('past-list')
      .querySelector('wact-card')!
      .dispatchEvent(new CustomEvent('card-activate', { bubbles: true }));
    part('all-teams').click();
    part('all-seasons').click();
    expect(routes).toEqual([
      '/league/teams/1',
      '/league/seasons/2025',
      '/league/seasons/2024',
      '/league/teams',
      '/league/seasons',
    ]);
  });
});

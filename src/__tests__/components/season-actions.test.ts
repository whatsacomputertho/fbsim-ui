import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import '../../register.js';
import {
  regularSeasonPhase,
  seasonActions,
  SeasonActionsMenu,
} from '../../components/league/season-actions.js';
import type { SeasonAction, SeasonSimIntent } from '../../components/league/season-actions.js';
import { currentWeekIndex, weekComplete, weekStarted } from '../../components/core-stand-ins.js';
import { scheduleFixture } from '../fixtures/league.js';

const fixture = scheduleFixture();
const context = { year: fixture.year, weeks: fixture.weeks, teams: fixture.teams };
const name = (id: number): string => fixture.teams.get(id)!.name;

const items = (actions: ReturnType<typeof seasonActions>): string[] =>
  actions.map((item) => (item === 'separator' ? '—' : item.label));
const find = (actions: ReturnType<typeof seasonActions>, value: string): SeasonAction =>
  actions.find((item): item is SeasonAction => item !== 'separator' && item.value === value)!;

describe('week stand-ins', () => {
  it('reads a played, a part-played and an unplayed week as the core does', () => {
    const [played, , , partly, unplayed] = fixture.weeks;
    expect([weekStarted(played), weekComplete(played)]).toEqual([true, true]);
    expect([weekStarted(partly), weekComplete(partly)]).toEqual([true, false]);
    expect([weekStarted(unplayed), weekComplete(unplayed)]).toEqual([false, false]);
    expect(weekComplete({ matchups: [] })).toBe(false);
  });

  it('takes the first week not complete as the current week, or none', () => {
    expect(currentWeekIndex(fixture.weeks)).toBe(3);
    expect(currentWeekIndex(fixture.completeWeeks)).toBeNull();
  });
});

describe('seasonActions', () => {
  it('lists the regular-season items, simulate first', () => {
    expect(items(seasonActions('regular-season', context))).toEqual([
      'Simulate Week 4…',
      'Simulate Rest of Season…',
      '—',
      'Team Stats',
      'Season Settings',
    ]);
  });

  it('names the remaining game in the current week in its dialog', () => {
    const action = find(seasonActions('regular-season', context), 'sim-week');
    const left = fixture.weeks[3].matchups.find((m) => !m.context.game_over)!;
    expect(action.confirm).toEqual({
      heading: 'Simulate Week 4?',
      body: `The 1 remaining game in Week 4 (${name(left.away_team)} @ ${name(left.home_team)}) will be simulated instantly.`,
      detail: 'Results are saved to the league and cannot be undone.',
    });
    expect(action.intent).toEqual({ type: 'season-sim-week', year: 2025, week: 4 });
  });

  it('counts every remaining game for the rest of the season', () => {
    const action = find(seasonActions('regular-season', context), 'sim-season');
    expect(action.confirm?.body).toBe(
      'The 3 remaining games in Weeks 4–5 will be simulated instantly.',
    );
    expect(action.intent).toEqual({ type: 'season-sim-regular-season', year: 2025 });
  });

  it('points the view items at their routes', () => {
    const actions = seasonActions('regular-season', context);
    expect(find(actions, 'team-stats').route).toBe('/league/seasons/2025/stats');
    expect(find(actions, 'settings').route).toBe('/league/seasons/2025/settings');
  });

  it('lists the items of every other phase', () => {
    expect(items(seasonActions('pre-season', context))).toEqual(['Generate Schedule']);
    expect(items(seasonActions('regular-season-complete', context))).toEqual([
      'Start Playoffs…',
      '—',
      'Team Stats',
      'Season Settings',
    ]);
    expect(items(seasonActions('playoffs', context))).toEqual([
      'Simulate Round…',
      'Simulate Rest of Playoffs…',
      '—',
      'Team Stats',
      'Season Settings',
    ]);
    expect(items(seasonActions('complete', context))).toEqual(['Team Stats']);
  });

  it('derives the phase from the weeks', () => {
    expect(regularSeasonPhase([])).toBe('pre-season');
    expect(regularSeasonPhase(fixture.weeks)).toBe('regular-season');
    expect(regularSeasonPhase(fixture.completeWeeks)).toBe('regular-season-complete');
  });
});

describe('SeasonActionsMenu', () => {
  let host: HTMLElement;
  let menu: HTMLElement;
  let dialog: HTMLElement;
  let controller: SeasonActionsMenu;

  const select = (value: string): void => {
    menu.dispatchEvent(new CustomEvent('menu-select', { detail: { value }, bubbles: true }));
  };

  beforeEach(() => {
    host = document.createElement('div');
    menu = document.createElement('wact-menu');
    const trigger = document.createElement('wact-button');
    trigger.slot = 'trigger';
    menu.append(trigger);
    dialog = document.createElement('wact-dialog');
    host.append(menu, dialog);
    document.body.append(host);
    controller = new SeasonActionsMenu({ host, menu, dialog });
    controller.update(seasonActions('regular-season', context));
  });

  afterEach(() => host.remove());

  it('fills the menu with items and a separator, keeping the trigger', () => {
    const entries = Array.from(menu.children).map((child) =>
      child.tagName === 'HR'
        ? '—'
        : child.getAttribute('slot') === 'trigger'
          ? 'trigger'
          : child.textContent,
    );
    expect(entries).toEqual([
      'trigger',
      'Simulate Week 4…',
      'Simulate Rest of Season…',
      '—',
      'Team Stats',
      'Season Settings',
    ]);
    controller.update([]);
    expect(menu.hidden).toBe(true);
    expect(menu.children).toHaveLength(1);
  });

  it('navigates for a view item', () => {
    let route: string | null = null;
    host.addEventListener('breadcrumb-navigate', (e) => {
      route = (e as CustomEvent<{ route: string }>).detail.route;
    });
    select('team-stats');
    expect(route).toBe('/league/seasons/2025/stats');
    expect(dialog.hasAttribute('open')).toBe(false);
  });

  it('confirms a simulate item, then asks the page and stays busy until settled', () => {
    let intent: SeasonSimIntent | null = null;
    let composed = false;
    host.addEventListener('wact-league-intent', (e) => {
      intent = (e as CustomEvent<SeasonSimIntent>).detail;
      composed = e.composed;
    });
    select('sim-week');
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(dialog.getAttribute('heading')).toBe('Simulate Week 4?');
    expect(dialog.getAttribute('confirm-label')).toBe('Simulate');
    expect(dialog.querySelector('[slot="detail"]')?.textContent).toContain('cannot be undone');
    expect(intent).toBeNull();

    dialog.dispatchEvent(new CustomEvent('dialog-confirm', { bubbles: true }));
    expect(intent).toEqual({ type: 'season-sim-week', year: 2025, week: 4 });
    expect(composed).toBe(true);
    expect(controller.busy).toBe(true);

    controller.settle();
    expect(controller.busy).toBe(false);
    expect(dialog.hasAttribute('open')).toBe(false);
  });

  it('asks nothing when the dialog is cancelled', () => {
    let asked = false;
    host.addEventListener('wact-league-intent', () => (asked = true));
    select('sim-season');
    dialog.dispatchEvent(new CustomEvent('dialog-cancel', { bubbles: true }));
    dialog.dispatchEvent(new CustomEvent('dialog-confirm', { bubbles: true }));
    expect(asked).toBe(false);
  });
});

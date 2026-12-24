import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import '../../register.js';
import type {
  SeasonSettingsSaveIntent,
  WACTSeasonSettingsView,
} from '../../views/wact-season-settings-view.js';
import type { WACTPlayoffOptions } from '../../components/wact-playoff-options.js';
import { playoffsFixture, teamsFixture } from '../fixtures/league.js';

// The season settings as the page drives it, on seasons made by fbsim-core.
const teams = teamsFixture();
const playoffs = playoffsFixture();
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const SCHEDULE = {
  weeks: undefined,
  shift: 0,
  permute: false,
  division_games: 2,
  conference_games: 1,
  cross_conference_games: 4,
};

describe('WACTSeasonSettingsView', () => {
  let el: WACTSeasonSettingsView;

  const part = <T extends Element = HTMLElement>(id: string): T =>
    el.root.getElementById(`season-settings-view__${id}`) as unknown as T;
  const rows = (): string[][] =>
    Array.from(part('schedule').children).map((row) =>
      Array.from(row.children).map((cell) => cell.textContent ?? ''),
    );
  const routes: string[] = [];
  const intents: SeasonSettingsSaveIntent[] = [];
  const onNavigate = (e: Event): void => {
    routes.push((e as CustomEvent<{ route: string }>).detail.route);
  };
  const onIntent = (e: Event): void => {
    intents.push((e as CustomEvent<SeasonSettingsSaveIntent>).detail);
  };

  const show = async (phase: string): Promise<void> => {
    el.setAttribute('phase', phase);
    el.weeks = teams.regularSeason.weeks;
    el.teams = teams.teams;
    el.conferences = teams.conferences;
    el.scheduleOptions = SCHEDULE;
    el.seed = 48213;
    el.playoffOptions = playoffs.conferences.options;
    await flush();
  };

  beforeEach(async () => {
    routes.length = 0;
    intents.length = 0;
    document.addEventListener('breadcrumb-navigate', onNavigate);
    document.addEventListener('wact-league-intent', onIntent);
    el = document.createElement('wact-season-settings-view') as WACTSeasonSettingsView;
    el.setAttribute('year', '2025');
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    document.removeEventListener('breadcrumb-navigate', onNavigate);
    document.removeEventListener('wact-league-intent', onIntent);
    el.remove();
  });

  it('shows placeholders, busy, until the conferences are set too', async () => {
    el.weeks = teams.regularSeason.weeks;
    el.teams = teams.teams;
    await flush();
    expect(part('body').getAttribute('aria-busy')).toBe('true');
    expect(part('form').hidden).toBe(true);
  });

  it('edits the playoff format and lists the schedule options the core read', async () => {
    await show('regular-season');
    expect(part('header').getAttribute('subheading')).toBe(
      '2 Conferences · 2025 Season · Regular Season',
    );
    const options = part<WACTPlayoffOptions>('playoffs');
    expect(options.hasAttribute('locked')).toBe(false);
    expect(options.value).toMatchObject({ use_conference_brackets: true });
    expect(part('playoffs-note').hidden).toBe(false);
    expect(rows()).toEqual([
      ['Division Games', '2'],
      ['Cross-Conference Games', '4'],
      ['Shift', '0'],
      ['Permute', 'No'],
      ['Seed', '48213'],
    ]);
    const form = part('form');
    expect(form.getAttribute('submit-label')).toBe('Save Settings');
    expect(form.getAttribute('cancel-label')).toBe('Cancel');
    expect(form.hasAttribute('no-submit')).toBe(false);
  });

  it('saves the playoff format, and shows a failure on the form', async () => {
    await show('regular-season');
    part('form').dispatchEvent(
      new CustomEvent('form-submit', { bubbles: true, detail: { values: {} } }),
    );
    expect(intents).toEqual([
      {
        type: 'season-settings-save',
        year: 2025,
        playoffs: part<WACTPlayoffOptions>('playoffs').value,
      },
    ]);
    expect(part('form').hasAttribute('busy')).toBe(true);
    el.settleAction('The league could not save the settings.');
    expect(part('form').hasAttribute('busy')).toBe(false);
    expect(part('form').getAttribute('error')).toBe('The league could not save the settings.');
  });

  it('locks the format once the playoffs start, with only Back', async () => {
    await show('playoffs');
    expect(part('header').getAttribute('subheading')).toContain('· Playoffs');
    expect(part('playoffs').hasAttribute('locked')).toBe(true);
    expect(part('playoffs-note').hidden).toBe(true);
    const form = part('form');
    expect(form.hasAttribute('no-submit')).toBe(true);
    expect(form.getAttribute('cancel-label')).toBe('Back');
    form.dispatchEvent(new CustomEvent('form-submit', { bubbles: true, detail: { values: {} } }));
    expect(intents).toEqual([]);
    form.dispatchEvent(new CustomEvent('form-cancel', { bubbles: true }));
    expect(routes).toEqual(['/league/seasons/2025']);
  });

  it('lists the weeks of a season without conferences, and says when there is no schedule', async () => {
    await show('regular-season');
    el.conferences = [];
    el.scheduleOptions = { ...SCHEDULE, weeks: 8 };
    el.seed = null;
    await flush();
    expect(rows()).toEqual([
      ['Weeks', '8'],
      ['Shift', '0'],
      ['Permute', 'No'],
      ['Seed', 'Random'],
    ]);
    el.scheduleOptions = null;
    await flush();
    expect(rows()).toEqual([]);
    expect(part('schedule-note').hidden).toBe(true);
  });
});

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import '../../register.js';
import type {
  ScheduleGenerateIntent,
  WACTScheduleFormView,
} from '../../views/wact-schedule-form-view.js';
import type { WACTFormField } from '../../components/wact-form-field.js';
import type { WACTCheckbox } from '../../components/wact-checkbox.js';
import type { WACTPlayoffOptions } from '../../components/wact-playoff-options.js';
import type { ConferenceData } from '../../components/core-stand-ins.js';
import { teamsFixture } from '../fixtures/league.js';

// The schedule form as the page drives it, on a pre-season made by fbsim-core: four teams in
// two conferences, or the same four with no conferences yet.
const fixture = teamsFixture();
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('WACTScheduleFormView', () => {
  let el: WACTScheduleFormView;

  const part = <T extends Element = HTMLElement>(id: string): T =>
    el.root.getElementById(`schedule-form-view__${id}`) as unknown as T;
  const field = (id: string): WACTFormField => part<WACTFormField>(id);
  const routes: string[] = [];
  const intents: ScheduleGenerateIntent[] = [];
  const onNavigate = (e: Event): void => {
    routes.push((e as CustomEvent<{ route: string }>).detail.route);
  };
  const onIntent = (e: Event): void => {
    intents.push((e as CustomEvent<ScheduleGenerateIntent>).detail);
  };

  const show = async (
    conferences: ConferenceData[] = fixture.conferences,
    teams = fixture.teams,
  ): Promise<void> => {
    el.weeks = fixture.preSeason.weeks;
    el.teams = teams;
    el.conferences = conferences;
    await flush();
  };

  const submit = (): void => {
    part('form').dispatchEvent(
      new CustomEvent('form-submit', { bubbles: true, detail: { values: {} } }),
    );
  };

  beforeEach(async () => {
    routes.length = 0;
    intents.length = 0;
    document.addEventListener('breadcrumb-navigate', onNavigate);
    document.addEventListener('wact-league-intent', onIntent);
    el = document.createElement('wact-schedule-form-view') as WACTScheduleFormView;
    el.setAttribute('year', String(fixture.year));
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    document.removeEventListener('breadcrumb-navigate', onNavigate);
    document.removeEventListener('wact-league-intent', onIntent);
    el.remove();
  });

  it('shows placeholders, busy, until the conferences are set too', async () => {
    el.weeks = fixture.preSeason.weeks;
    el.teams = fixture.teams;
    await flush();
    expect(part('body').getAttribute('aria-busy')).toBe('true');
    expect(part('form').hidden).toBe(true);
  });

  it('asks for the games per opponent when the season has conferences', async () => {
    await show();
    const header = part('header');
    expect(header.getAttribute('heading')).toBe('Generate Schedule');
    expect(header.getAttribute('subheading')).toBe('2 Conferences · 2025 Season · Pre-Season');
    expect(part('crumb-schedule').getAttribute('href')).toBe('/league/seasons/2025/schedule');
    expect(field('weeks').hidden).toBe(true);
    expect(field('division-games').hidden).toBe(false);
    expect(field('division-games').value).toBe('2');
    expect(field('cross-games').hidden).toBe(false);
    expect(field('cross-games').value).toBe('0');
    // No conference has several divisions, so there are no non-division conference opponents.
    expect(field('conference-games').hidden).toBe(true);
    expect(part<WACTPlayoffOptions>('playoffs').conferences).toHaveLength(2);
  });

  it('asks for the weeks, with the range the teams allow, without conferences', async () => {
    await show([]);
    expect(part('header').getAttribute('subheading')).toBe('2025 Season · Pre-Season');
    const weeks = field('weeks');
    expect(weeks.hidden).toBe(false);
    expect(weeks.getAttribute('label')).toBe('Weeks (3–9 for 4 teams)');
    expect(weeks.getAttribute('min')).toBe('3');
    expect(weeks.getAttribute('max')).toBe('9');
    expect(weeks.value).toBe('6');
    expect(field('division-games').hidden).toBe(true);
    expect(field('division-games').hasAttribute('disabled')).toBe(true);
    expect(part('playoffs-note').textContent).toMatch(/^Teams are seeded by record\./);
  });

  it('starts from the options given, such as a copied season', async () => {
    el.scheduleOptions = { weeks: 9, shift: 2, permute: true };
    el.playoffOptions = { num_playoff_teams: 4 };
    await show([]);
    expect(field('weeks').value).toBe('9');
    expect(field('shift').value).toBe('2');
    expect(part<WACTCheckbox>('permute').checked).toBe(true);
    expect(part<WACTPlayoffOptions>('playoffs').value.num_playoff_teams).toBe(4);
  });

  it('keeps the Advanced options in a closed accordion', async () => {
    await show();
    expect(part('advanced').hasAttribute('open')).toBe(false);
    expect(field('seed').getAttribute('placeholder')).toBe('Random');
  });

  it('sends the options the core will read on submit, busy until settled', async () => {
    await show([]);
    field('seed').value = '42';
    submit();
    expect(intents).toHaveLength(1);
    expect(intents[0]).toMatchObject({
      type: 'schedule-generate',
      year: 2025,
      seed: 42,
      options: {
        weeks: 6,
        shift: 0,
        permute: false,
        division_games: undefined,
        conference_games: undefined,
        cross_conference_games: undefined,
      },
    });
    expect(intents[0].playoffs).toEqual(part<WACTPlayoffOptions>('playoffs').value);
    expect(part('form').hasAttribute('busy')).toBe(true);
    el.settleAction('The schedule could not be generated');
    expect(part('form').hasAttribute('busy')).toBe(false);
    expect(part('form').getAttribute('error')).toBe('The schedule could not be generated');
  });

  it('disables the playoff options while busy, without the lock notice', async () => {
    await show();
    submit();
    await flush();
    const playoffs = part<WACTPlayoffOptions>('playoffs');
    expect(playoffs.disabled).toBe(true);
    expect(playoffs.locked).toBe(false);
    expect(playoffs.root.getElementById('locked')?.hidden).toBe(true);
    el.settleAction();
    await flush();
    expect(playoffs.disabled).toBe(false);
  });

  it('sends game counts and a random seed for a season with conferences', async () => {
    await show();
    submit();
    expect(intents[0].seed).toBeNull();
    expect(intents[0].options).toMatchObject({
      weeks: undefined,
      division_games: 2,
      conference_games: undefined,
      cross_conference_games: 0,
    });
  });

  it('explains a season the core cannot schedule, and offers only Cancel', async () => {
    const three = new Map([...fixture.teams].slice(0, 3));
    await show([], three);
    expect(part('form').hasAttribute('no-submit')).toBe(true);
    expect(part('form').getAttribute('error')).toBe(
      'A schedule needs at least 4 teams; the season has 3.',
    );
    const unequal: ConferenceData[] = [
      {
        name: 'East',
        divisions: [
          { name: 'North', teams: [0, 1, 2] },
          { name: 'South', teams: [3] },
        ],
      },
    ];
    await show(unequal);
    expect(part('form').getAttribute('error')).toBe(
      "East's divisions must be the same size to generate a schedule.",
    );
    await show();
    expect(part('form').hasAttribute('no-submit')).toBe(false);
    expect(part('form').hasAttribute('error')).toBe(false);
  });

  it('goes back to the schedule on Cancel', async () => {
    await show();
    part('form').dispatchEvent(new CustomEvent('form-cancel', { bubbles: true }));
    expect(routes).toEqual(['/league/seasons/2025/schedule']);
  });
});

import type {
  LeagueSeasonPlayoffOptions,
  LeagueSeasonScheduleOptions,
  LeagueSeasonWeek,
} from '@whatsacomputertho/fbsim-core/web';
import type { ConferenceData } from '../components/core-stand-ins.js';
import type { WACTCheckbox } from '../components/wact-checkbox.js';
import type { WACTFormField } from '../components/wact-form-field.js';
import type { WACTPlayoffOptions } from '../components/wact-playoff-options.js';
import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import { emit } from '../components/shared.js';
import { SEASON_CRUMBS, SEASON_VIEW_CSS, SeasonView, seasonStageText } from './season-view.js';
import type { SeasonTeam } from './season-view.js';

/*
 * TEMPORARY stand-ins for the scheduling rules `LeagueSeason::generate_schedule` applies inline,
 * which fbsim-core offers only by failing to generate (doc/fbsim-core-requests.md, request 16).
 * Delete them once the core exposes them. Do not add logic here.
 */

/** Stand-in for `needs_structured_scheduling`: game counts instead of a number of weeks. */
function structuredSchedule(conferences: readonly ConferenceData[]): boolean {
  return conferences.length > 1 || conferences.some((c) => c.divisions.length > 1);
}

/** Stand-in for the round-robin week bounds and default: each opponent one to three times. */
function roundRobinWeeks(teamCount: number): { min: number; max: number; fallback: number } {
  const opponents = Math.max(teamCount - 1, 0);
  return { min: opponents, max: opponents * 3, fallback: opponents * 2 };
}

/** Stand-in for the structured schedule's defaults (games per opponent, cross-conference total). */
const STRUCTURED_DEFAULTS = { division_games: 2, conference_games: 1, cross_conference_games: 0 };

/** Stand-in for the checks that refuse a schedule before any options matter. */
function scheduleIssue(teamCount: number, conferences: readonly ConferenceData[]): string | null {
  if (teamCount < 4) {
    return `A schedule needs at least 4 teams; the season has ${teamCount}.`;
  }
  if (!structuredSchedule(conferences) && teamCount % 2 !== 0) {
    return `A schedule needs an even number of teams; the season has ${teamCount}.`;
  }
  for (const conference of conferences) {
    const sizes = conference.divisions.map((d) => d.teams.length);
    if (sizes.some((size) => size !== sizes[0])) {
      return `${conference.name}'s divisions must be the same size to generate a schedule.`;
    }
  }
  return null;
}

/** `wact-league-intent` from the schedule form. */
export interface ScheduleGenerateIntent {
  type: 'schedule-generate';
  year: number;
  options: LeagueSeasonScheduleOptions;
  playoffs: LeagueSeasonPlayoffOptions;
  /** The random seed, or null for a random schedule. */
  seed: number | null;
}

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}
    ${SEASON_VIEW_CSS}

    #schedule-form-view__body {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-lg);
      margin-top: var(--wact-sys-spacing-lg);
    }

    .fields {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-xl);
    }

    .stack {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-lg);
    }

    .pair {
      display: grid;
      gap: var(--wact-sys-spacing-lg);
    }

    @media (min-width: 600px) {
      .pair {
        grid-template-columns: 1fr 1fr;
      }
    }
  </style>
  <wact-page-header id="schedule-form-view__header" heading="Generate Schedule">
    ${SEASON_CRUMBS('schedule-form-view')}
    <wact-breadcrumb id="schedule-form-view__crumb-schedule">Schedule</wact-breadcrumb>
    <wact-breadcrumb>Generate Schedule</wact-breadcrumb>
  </wact-page-header>
  <div id="schedule-form-view__body" aria-busy="true">
    <wact-feedback-ribbon id="schedule-form-view__error" tone="error" removable hidden></wact-feedback-ribbon>
    <wact-skeleton id="schedule-form-view__skeleton" shape="card"></wact-skeleton>
    <wact-form id="schedule-form-view__form" submit-label="Generate Schedule" hidden>
      <div class="fields">
        <wact-section label="Standard Options">
          <div class="stack">
            <wact-form-field id="schedule-form-view__weeks" name="weeks" type="number" required></wact-form-field>
            <wact-form-field id="schedule-form-view__division-games" name="division_games" type="number" label="Division Games" min="0" required></wact-form-field>
            <wact-form-field id="schedule-form-view__conference-games" name="conference_games" type="number" label="Conference Games" min="0" required></wact-form-field>
            <wact-form-field id="schedule-form-view__cross-games" name="cross_conference_games" type="number" label="Cross-Conference Games" min="0" required></wact-form-field>
          </div>
        </wact-section>
        <wact-playoff-options id="schedule-form-view__playoffs" name="playoffs">
          <span id="schedule-form-view__playoffs-note" slot="note"></span>
        </wact-playoff-options>
        <wact-accordion id="schedule-form-view__advanced" label="Advanced options" heading-level="2">
          <div class="stack">
            <div class="pair">
              <wact-form-field id="schedule-form-view__shift" name="shift" type="number" label="Shift" min="0" value="0" help="Weeks to rotate the schedule by"></wact-form-field>
              <wact-form-field id="schedule-form-view__seed" name="seed" type="number" label="Seed" hint="optional" placeholder="Random" min="0" help="The same seed gives the same schedule"></wact-form-field>
            </div>
            <wact-checkbox id="schedule-form-view__permute" name="permute" label="Permute schedule after generation"></wact-checkbox>
          </div>
        </wact-accordion>
      </div>
    </wact-form>
  </div>
`;

/**
 * The form that generates a season's schedule (layer 4), in the pre-season. Its Standard
 * Options follow how fbsim-core will schedule the season: a round robin takes the number of
 * Weeks (with the range the season's team count allows), while a season of several conferences,
 * or of a conference with several divisions, takes games per opponent (Division Games, and
 * Conference Games and Cross-Conference Games where they apply). Then the playoff format
 * (`wact-playoff-options`), and Advanced options (Shift, Seed, Permute) in a closed
 * `wact-accordion`. A season fbsim-core cannot schedule (too few teams, an odd number for a
 * round robin, divisions of unequal size) shows why and offers only Cancel.
 *
 * Attributes: `year`; `phase` (as on the other season views).
 *
 * Properties (fbsim-core values, as the page has them): `weeks`, `teams` (the season's teams by
 * id), `conferences` (`LeagueSeason.conferences`), and optionally `scheduleOptions` and
 * `playoffOptions` (`LeagueSeasonScheduleOptions`, `LeagueSeasonPlayoffOptions`) to start from,
 * such as the season the teams were copied from; without them the fields start at the core's
 * defaults. Until `weeks`, `teams` and `conferences` are set, placeholders show and the body is
 * `aria-busy`.
 *
 * Method `settleAction(error?)`: the schedule the page was asked for is generated, or failed
 * with the message, which shows above the form's buttons.
 *
 * Events (bubble, composed): `wact-league-intent` (`ScheduleGenerateIntent`, `schedule-generate
 * { year, options, playoffs, seed }`) on submit; `breadcrumb-navigate { route }` back to the
 * schedule on Cancel and from the breadcrumbs.
 */
export class WACTScheduleFormView extends SeasonView {
  static readonly tagName = 'wact-schedule-form-view' as const;
  static readonly observedAttributes = ['year', 'phase'] as const;

  private _conferences: ConferenceData[] | null = null;
  private _scheduleOptions: Partial<LeagueSeasonScheduleOptions> | null = null;
  private _playoffOptions: Partial<LeagueSeasonPlayoffOptions> | null = null;
  /** The values were filled in for these data; later renders keep what the user typed. */
  private filled = false;

  constructor() {
    super(template);
    const form = this.byName('form');
    form.addEventListener('form-submit', (event) => {
      event.stopPropagation();
      this.submit();
    });
    form.addEventListener('form-cancel', (event) => {
      event.stopPropagation();
      this.navigate(`${this.seasonRoute}/schedule`);
    });
  }

  protected get partPrefix(): string {
    return 'schedule-form-view';
  }

  get conferences(): ConferenceData[] | null {
    return this._conferences;
  }

  set conferences(value: ConferenceData[] | null) {
    this._conferences = value;
    this.filled = false;
    this.queueRender();
  }

  /** Schedule options to start from, or null for the core's defaults. */
  get scheduleOptions(): Partial<LeagueSeasonScheduleOptions> | null {
    return this._scheduleOptions;
  }

  set scheduleOptions(value: Partial<LeagueSeasonScheduleOptions> | null) {
    this._scheduleOptions = value;
    this.filled = false;
    this.queueRender();
  }

  /** Playoff options to start from, or null for the core's defaults. */
  get playoffOptions(): Partial<LeagueSeasonPlayoffOptions> | null {
    return this._playoffOptions;
  }

  set playoffOptions(value: Partial<LeagueSeasonPlayoffOptions> | null) {
    this._playoffOptions = value;
    this.filled = false;
    this.queueRender();
  }

  protected get dataReady(): boolean {
    return this._conferences !== null;
  }

  settleAction(error?: string): void {
    const form = this.byName('form');
    form.removeAttribute('busy');
    if (error) form.setAttribute('error', error);
    else form.removeAttribute('error');
  }

  private get structured(): boolean {
    return structuredSchedule(this._conferences ?? []);
  }

  protected renderHeader(): void {
    this.byName('crumb-schedule').setAttribute('href', `${this.seasonRoute}/schedule`);
    const weeks = this.weeks;
    const count = this._conferences?.length ?? 0;
    this.byName('header').setAttribute(
      'subheading',
      [
        count > 1 ? `${count} Conferences` : null,
        `${this.year} Season`,
        weeks ? seasonStageText(this.phase, weeks) : null,
      ]
        .filter(Boolean)
        .join(' · '),
    );
  }

  protected renderBody(_weeks: LeagueSeasonWeek[], teams: ReadonlyMap<number, SeasonTeam>): void {
    const conferences = this._conferences ?? [];
    const teamCount = teams.size;
    const structured = this.structured;
    const field = (name: string): WACTFormField => this.byName<WACTFormField>(name);

    // Only the fields the core will read this season.
    const show = (name: string, visible: boolean): void => {
      const el = field(name);
      el.hidden = !visible;
      el.toggleAttribute('disabled', !visible);
    };
    show('weeks', !structured);
    show('division-games', structured);
    show('conference-games', structured && conferences.some((c) => c.divisions.length > 1));
    show('cross-games', structured && conferences.length > 1);

    const range = roundRobinWeeks(teamCount);
    const weeks = field('weeks');
    weeks.setAttribute('label', `Weeks (${range.min}–${range.max} for ${teamCount} teams)`);
    weeks.setAttribute('min', String(range.min));
    weeks.setAttribute('max', String(range.max));

    const playoffs = this.byName<WACTPlayoffOptions>('playoffs');
    playoffs.conferences = conferences;
    playoffs.setAttribute('team-count', String(teamCount));
    this.byName('playoffs-note').textContent =
      conferences.length > 1
        ? 'Can be changed in Season Settings until the playoffs start.'
        : 'Teams are seeded by record. Can be changed in Season Settings until the playoffs start.';

    if (!this.filled) {
      this.filled = true;
      const start = this._scheduleOptions ?? {};
      const set = (name: string, value: number | undefined | null, fallback: number): void => {
        field(name).value = String(value ?? fallback);
      };
      set('weeks', start.weeks, range.fallback);
      set('division-games', start.division_games, STRUCTURED_DEFAULTS.division_games);
      set('conference-games', start.conference_games, STRUCTURED_DEFAULTS.conference_games);
      set('cross-games', start.cross_conference_games, STRUCTURED_DEFAULTS.cross_conference_games);
      set('shift', start.shift, 0);
      this.byName<WACTCheckbox>('permute').checked = start.permute ?? false;
      playoffs.value = this._playoffOptions ?? {};
    }

    const issue = scheduleIssue(teamCount, conferences);
    const form = this.byName('form');
    form.toggleAttribute('no-submit', issue !== null);
    if (issue) form.setAttribute('error', issue);
    else if (!form.hasAttribute('busy')) form.removeAttribute('error');
    form.hidden = false;
  }

  private submit(): void {
    const number = (name: string): number | undefined =>
      this.byName<WACTFormField>(name).hidden
        ? undefined
        : (this.byName<WACTFormField>(name).valueAsNumber ?? undefined);
    const options: LeagueSeasonScheduleOptions = {
      weeks: number('weeks'),
      shift: number('shift'),
      permute: this.byName<WACTCheckbox>('permute').checked,
      division_games: number('division-games'),
      conference_games: number('conference-games'),
      cross_conference_games: number('cross-games'),
    };
    const form = this.byName('form');
    form.removeAttribute('error');
    form.setAttribute('busy', '');
    emit<ScheduleGenerateIntent>(
      this,
      'wact-league-intent',
      {
        type: 'schedule-generate',
        year: this.year,
        options,
        playoffs: this.byName<WACTPlayoffOptions>('playoffs').value,
        seed: this.byName<WACTFormField>('seed').valueAsNumber,
      },
      { composed: true },
    );
  }
}

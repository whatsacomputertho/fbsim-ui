import type {
  LeagueSeasonPlayoffOptions,
  LeagueSeasonScheduleOptions,
  LeagueSeasonWeek,
} from '@whatsacomputertho/fbsim-core/web';
import type { ConferenceData } from '../components/core-stand-ins.js';
import type { WACTPlayoffOptions } from '../components/wact-playoff-options.js';
import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import { emit } from '../components/shared.js';
import { structuredSchedule } from '../components/core-stand-ins.js';
import { SEASON_CRUMBS, SEASON_VIEW_CSS, SeasonView, seasonStageText } from './season-view.js';
import type { SeasonTeam } from './season-view.js';

/** `wact-league-intent` from the season settings: save the playoff options. */
export interface SeasonSettingsSaveIntent {
  type: 'season-settings-save';
  year: number;
  playoffs: LeagueSeasonPlayoffOptions;
}

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}
    ${SEASON_VIEW_CSS}

    #season-settings-view__body {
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

    .note {
      margin: var(--wact-sys-spacing-sm) 0 0;
      color: var(--wact-sys-color-on-surface-variant);
      font-family: var(--wact-sys-typeface-font-family);
      font-size: var(--wact-sys-typeface-body-small-size);
    }
  </style>
  <wact-page-header id="season-settings-view__header" heading="Season Settings">
    ${SEASON_CRUMBS('season-settings-view')}
    <wact-breadcrumb>Settings</wact-breadcrumb>
  </wact-page-header>
  <div id="season-settings-view__body" aria-busy="true">
    <wact-feedback-ribbon id="season-settings-view__error" tone="error" removable hidden></wact-feedback-ribbon>
    <wact-skeleton id="season-settings-view__skeleton" shape="card"></wact-skeleton>
    <wact-form id="season-settings-view__form" submit-label="Save Settings" hidden>
      <div class="fields">
        <wact-playoff-options id="season-settings-view__playoffs" name="playoffs" label="Playoffs">
          <span id="season-settings-view__playoffs-note" slot="note">Can be changed until the playoffs start.</span>
        </wact-playoff-options>
        <wact-section label="Schedule">
          <wact-table caption="Schedule options">
            <wact-thead>
              <wact-tr><wact-th>Option</wact-th><wact-th numeric>Value</wact-th></wact-tr>
            </wact-thead>
            <wact-tbody id="season-settings-view__schedule"></wact-tbody>
            <span slot="empty">No schedule yet</span>
          </wact-table>
          <p id="season-settings-view__schedule-note" class="note">Fixed once the schedule has been generated.</p>
        </wact-section>
      </div>
    </wact-form>
  </div>
`;

/**
 * A season's settings (layer 4): the playoff format (`wact-playoff-options`), which can change
 * until the playoffs start, and the options the schedule was generated with, as a table, since
 * they are fixed once it exists. Save Settings sends the playoff options; once the playoffs have
 * started (`phase` `playoffs` or `complete`) the options are locked, with the lock notice, and
 * the form has only Back.
 *
 * fbsim-core keeps neither the schedule options nor the playoff options in the season
 * (doc/fbsim-core-requests.md, request 19), so the page gives the view what it kept.
 *
 * Attributes: `year`, `phase`.
 * Properties: `weeks` and `teams` as on the other season views; `conferences`
 * (`LeagueSeason.conferences`); `playoffOptions` (`LeagueSeasonPlayoffOptions`, the format
 * chosen so far; a partial or null one starts from the core defaults); `scheduleOptions` (the
 * `LeagueSeasonScheduleOptions` the schedule was generated with, or null before it is) and
 * `seed` (its random seed, or null for a random one). Until `conferences` is set too,
 * placeholders show and the body is `aria-busy`.
 * Method `settleAction(error?)`: the save the page was asked for is done, or failed with the
 * message, which shows above the form's buttons.
 *
 * Events (bubble, composed): `wact-league-intent` (`SeasonSettingsSaveIntent`,
 * `season-settings-save { year, playoffs }`) on Save Settings; `breadcrumb-navigate { route }`
 * to the season on Cancel or Back, and from the breadcrumbs.
 */
export class WACTSeasonSettingsView extends SeasonView {
  static readonly tagName = 'wact-season-settings-view' as const;
  static readonly observedAttributes = ['year', 'phase'] as const;

  private _conferences: ConferenceData[] | null = null;
  private _playoffOptions: Partial<LeagueSeasonPlayoffOptions> | null = null;
  private _scheduleOptions: LeagueSeasonScheduleOptions | null = null;
  private _seed: number | null = null;
  /** The playoff options were filled from `playoffOptions`; later renders keep the edits. */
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
      this.navigate(this.seasonRoute);
    });
  }

  protected get partPrefix(): string {
    return 'season-settings-view';
  }

  /** The season's conferences (`LeagueSeason.conferences`). */
  get conferences(): ConferenceData[] | null {
    return this._conferences;
  }

  set conferences(value: ConferenceData[] | null) {
    this._conferences = value;
    this.queueRender();
  }

  /** The playoff format chosen so far. Setting it fills the options again. */
  get playoffOptions(): Partial<LeagueSeasonPlayoffOptions> | null {
    return this._playoffOptions;
  }

  set playoffOptions(value: Partial<LeagueSeasonPlayoffOptions> | null) {
    this._playoffOptions = value;
    this.filled = false;
    this.queueRender();
  }

  /** The options the schedule was generated with, or null before it is. */
  get scheduleOptions(): LeagueSeasonScheduleOptions | null {
    return this._scheduleOptions;
  }

  set scheduleOptions(value: LeagueSeasonScheduleOptions | null) {
    this._scheduleOptions = value;
    this.queueRender();
  }

  /** The schedule's random seed, or null for a random schedule. */
  get seed(): number | null {
    return this._seed;
  }

  set seed(value: number | null) {
    this._seed = value;
    this.queueRender();
  }

  /** The playoffs have started, so the format can no longer change. */
  get locked(): boolean {
    return this.phase === 'playoffs' || this.phase === 'complete';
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

  protected renderHeader(): void {
    const count = this._conferences?.length ?? 0;
    this.byName('header').setAttribute(
      'subheading',
      [
        count > 0 ? `${count} ${count === 1 ? 'Conference' : 'Conferences'}` : null,
        `${this.year} Season`,
        this.weeks ? seasonStageText(this.phase, this.weeks).split(' · ')[0] : null,
      ]
        .filter(Boolean)
        .join(' · '),
    );
  }

  /** The schedule options the core read for this season, by name, in the form's order. */
  private scheduleRows(conferences: readonly ConferenceData[]): [string, string][] {
    const options = this._scheduleOptions;
    if (!options) return [];
    const value = (option: number | boolean | undefined): string =>
      option === undefined
        ? 'Default'
        : typeof option === 'boolean'
          ? option
            ? 'Yes'
            : 'No'
          : String(option);
    const rows: [string, string][] = [];
    if (structuredSchedule(conferences)) {
      rows.push(['Division Games', value(options.division_games)]);
      if (conferences.some((c) => c.divisions.length > 1)) {
        rows.push(['Conference Games', value(options.conference_games)]);
      }
      if (conferences.length > 1) {
        rows.push(['Cross-Conference Games', value(options.cross_conference_games)]);
      }
    } else {
      rows.push(['Weeks', value(options.weeks)]);
    }
    rows.push(['Shift', value(options.shift)], ['Permute', value(options.permute)]);
    rows.push(['Seed', this._seed === null ? 'Random' : String(this._seed)]);
    return rows;
  }

  protected renderBody(_weeks: LeagueSeasonWeek[], teams: ReadonlyMap<number, SeasonTeam>): void {
    const conferences = this._conferences ?? [];
    const locked = this.locked;
    const playoffs = this.byName<WACTPlayoffOptions>('playoffs');
    playoffs.conferences = conferences;
    playoffs.setAttribute('team-count', String(teams.size));
    playoffs.toggleAttribute('locked', locked);
    this.byName('playoffs-note').hidden = locked;
    if (!this.filled) {
      this.filled = true;
      playoffs.value = this._playoffOptions ?? {};
    }

    this.byName('schedule').replaceChildren(
      ...this.scheduleRows(conferences).map(([option, value]) => {
        const row = document.createElement('wact-tr');
        const name = document.createElement('wact-td');
        name.textContent = option;
        const cell = document.createElement('wact-td');
        cell.setAttribute('numeric', '');
        cell.textContent = value;
        row.append(name, cell);
        return row;
      }),
    );
    this.byName('schedule-note').hidden = this._scheduleOptions === null;

    const form = this.byName('form');
    form.toggleAttribute('no-submit', locked);
    form.setAttribute('cancel-label', locked ? 'Back' : 'Cancel');
    form.hidden = false;
  }

  private submit(): void {
    if (this.locked) return;
    const form = this.byName('form');
    form.removeAttribute('error');
    form.setAttribute('busy', '');
    emit<SeasonSettingsSaveIntent>(
      this,
      'wact-league-intent',
      {
        type: 'season-settings-save',
        year: this.year,
        playoffs: this.byName<WACTPlayoffOptions>('playoffs').value,
      },
      { composed: true },
    );
  }
}

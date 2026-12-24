import type { LeagueSeasonWeek } from '@whatsacomputertho/fbsim-core/web';
import type { ConferenceData } from '../components/core-stand-ins.js';
import type { WACTButton } from '../components/wact-button.js';
import type { WACTFormField } from '../components/wact-form-field.js';
import { emit } from '../components/shared.js';
import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import { showsDivisions } from './season-teams.js';
import { SEASON_CRUMBS, SEASON_VIEW_CSS, SeasonView, seasonStageText } from './season-view.js';
import type { SeasonTeam } from './season-view.js';

export type ConferenceFormMode = 'create' | 'edit';

/** A division as the form saves it: an existing one by its index, or a new one (null). */
export interface ConferenceFormDivision {
  index: number | null;
  name: string;
}

/**
 * `wact-league-intent` from the conference form. `divisions` lists the conference's divisions in
 * order; in an edit, an existing division left out is removed (only an empty one can be). A
 * conference with no named divisions is sent with one division named after it, since fbsim-core
 * places teams only in divisions; the UI does not show a conference's one division.
 */
export type ConferenceFormIntent =
  | { type: 'conference-create'; year: number; name: string; divisions: ConferenceFormDivision[] }
  | {
      type: 'conference-update';
      year: number;
      /** The conference's index in `LeagueSeason.conferences`. */
      conference: number;
      name: string;
      divisions: ConferenceFormDivision[];
    };

/** One division row: its field, and the division it edits (null for a new one). */
interface Row {
  key: number;
  index: number | null;
  /** The teams in the division; a division with teams cannot be removed. */
  teams: number;
  field: WACTFormField;
  remove: WACTButton;
  element: HTMLElement;
}

const PLACEHOLDERS = ['e.g., North Division', 'e.g., South Division'];
const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}
    ${SEASON_VIEW_CSS}

    #conference-form-view__body {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-lg);
      margin-top: var(--wact-sys-spacing-lg);
    }

    .fields,
    .stack {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-lg);
    }

    .fields {
      gap: var(--wact-sys-spacing-xl);
    }

    .note {
      margin: 0;
      color: var(--wact-sys-color-on-surface-variant);
      font-family: var(--wact-sys-typeface-font-family);
      font-size: var(--wact-sys-typeface-body-small-size);
    }

    /* A division's field with its remove button beside the input. */
    .row {
      display: grid;
      grid-template-columns: 1fr auto;
      align-items: end;
      gap: var(--wact-sys-spacing-sm);
    }

    #conference-form-view__add-division {
      align-self: flex-start;
    }
  </style>
  <wact-page-header id="conference-form-view__header" heading="Add Conference">
    ${SEASON_CRUMBS('conference-form-view')}
    <wact-breadcrumb id="conference-form-view__crumb-teams">Teams</wact-breadcrumb>
    <wact-breadcrumb id="conference-form-view__crumb-current">Add Conference</wact-breadcrumb>
  </wact-page-header>
  <div id="conference-form-view__body" aria-busy="true">
    <wact-feedback-ribbon id="conference-form-view__error" tone="error" removable hidden></wact-feedback-ribbon>
    <wact-skeleton id="conference-form-view__skeleton" shape="card"></wact-skeleton>
    <wact-empty-state id="conference-form-view__missing" message="This conference is not in the season" hidden></wact-empty-state>
    <wact-form id="conference-form-view__form" submit-label="Add Conference" hidden>
      <div class="fields">
        <wact-section label="Conference Info">
          <wact-form-field id="conference-form-view__name" name="name" label="Conference Name" placeholder="e.g., East Conference" required></wact-form-field>
        </wact-section>
        <wact-section label="Divisions">
          <div class="stack">
            <p id="conference-form-view__divisions-note" class="note"></p>
            <div id="conference-form-view__rows" class="stack"></div>
            <wact-button id="conference-form-view__add-division">+ Add Division</wact-button>
          </div>
        </wact-section>
      </div>
    </wact-form>
  </div>
`;

/**
 * The form that adds a conference to a season, or edits one, in the pre-season (layer 4):
 * Conference Name, then the divisions as repeatable fields, each with ✕ to remove it, and
 * "+ Add Division". Divisions are optional: with none the conference is one group of teams. Edit
 * mode is prefilled and is the only place divisions are added, renamed or removed; only an empty
 * division can be removed (its ✕ is disabled and says why). A conference with one division shows
 * no division row, as the UI names divisions only when there are two or more. Names must differ
 * from the season's other conferences, and from the conference's other divisions.
 *
 * Attributes: `year`; `mode` (`create`, the default, or `edit`); `conference` (the index of the
 * conference to edit, as in its route); `add-division` (edit mode starts with a new empty
 * division row, from the conference view's "+ Add Division"); `phase`.
 *
 * Properties (fbsim-core values, as the page has them): `weeks`, `teams` and `conferences`
 * (`LeagueSeason.conferences`). Until all are set, placeholders show and the body is `aria-busy`.
 *
 * Method `settleAction(error?)`: the change the page was asked for is saved, or failed with the
 * message, which shows above the form's buttons.
 *
 * Events (bubble, composed): `wact-league-intent` (`ConferenceFormIntent`: `conference-create`
 * or `conference-update`) on submit; `breadcrumb-navigate { route }` on Cancel (the season's
 * teams, or the conference in edit mode) and from the breadcrumbs.
 */
export class WACTConferenceFormView extends SeasonView {
  static readonly tagName = 'wact-conference-form-view' as const;
  static readonly observedAttributes = [
    'year',
    'mode',
    'conference',
    'add-division',
    'phase',
  ] as const;

  private _conferences: ConferenceData[] | null = null;
  private rows: Row[] = [];
  private nextKey = 0;
  /** The fields were filled for these data; later renders keep what the user typed. */
  private filled = false;
  /** In an edit of a conference with one division: that division, kept though not shown. */
  private unnamedDivision: number | null = null;

  constructor() {
    super(template);
    const form = this.byName('form');
    form.addEventListener('form-submit', (event) => {
      event.stopPropagation();
      this.submit();
    });
    form.addEventListener('form-cancel', (event) => {
      event.stopPropagation();
      this.navigate(this.cancelRoute);
    });
    this.byName('add-division').addEventListener('click', () => {
      const row = this.addRow(null, 0, '');
      this.labelRows();
      row.field.focus();
    });
  }

  protected get partPrefix(): string {
    return 'conference-form-view';
  }

  get mode(): ConferenceFormMode {
    return this.getAttribute('mode') === 'edit' ? 'edit' : 'create';
  }

  set mode(value: ConferenceFormMode) {
    this.setAttribute('mode', value);
  }

  get conference(): number {
    return Number(this.getAttribute('conference')) || 0;
  }

  set conference(value: number) {
    this.setAttribute('conference', String(value));
  }

  get conferences(): ConferenceData[] | null {
    return this._conferences;
  }

  set conferences(value: ConferenceData[] | null) {
    this._conferences = value;
    this.filled = false;
    this.queueRender();
  }

  attributeChangedCallback(name?: string): void {
    if (name === 'mode' || name === 'conference' || name === 'add-division') this.filled = false;
    super.attributeChangedCallback();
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

  private get editing(): ConferenceData | null {
    return this.mode === 'edit' ? (this._conferences?.[this.conference] ?? null) : null;
  }

  private get cancelRoute(): string {
    return this.mode === 'edit'
      ? `${this.seasonRoute}/conferences/${this.conference}`
      : `${this.seasonRoute}/teams`;
  }

  protected renderHeader(): void {
    const edit = this.mode === 'edit';
    const heading = edit ? 'Edit Conference' : 'Add Conference';
    this.byName('header').setAttribute('heading', heading);
    this.byName('crumb-current').textContent = heading;
    this.byName('crumb-teams').setAttribute('href', `${this.seasonRoute}/teams`);
    const weeks = this.weeks;
    this.byName('header').setAttribute(
      'subheading',
      [`${this.year} Season`, weeks ? seasonStageText(this.phase, weeks) : null]
        .filter(Boolean)
        .join(' · '),
    );
  }

  protected renderBody(_weeks: LeagueSeasonWeek[], _teams: ReadonlyMap<number, SeasonTeam>): void {
    const edit = this.mode === 'edit';
    const data = this.editing;
    const form = this.byName('form');
    const missing = edit && data === null;
    this.byName('missing').hidden = !missing;
    form.hidden = missing;
    if (missing) return;
    form.setAttribute('submit-label', edit ? 'Save Changes' : 'Add Conference');
    this.byName('divisions-note').textContent = edit
      ? 'Only empty divisions can be removed. Divisions need equal team counts to schedule.'
      : 'Optional. With none, the conference is one group of teams. Add two or more to split it.';
    // Set here, not in the constructor: the template's fields are upgraded by now.
    this.byName<WACTFormField>('name').validator = (value): string | null => {
      const taken = (this._conferences ?? []).some(
        (conference, index) =>
          !(this.mode === 'edit' && index === this.conference) && same(conference.name, value),
      );
      return taken ? `Another conference is already named ${value.trim()}.` : null;
    };
    if (this.filled) return;
    this.filled = true;

    for (const row of this.rows) row.element.remove();
    this.rows = [];
    this.unnamedDivision = null;
    this.byName<WACTFormField>('name').value = data?.name ?? '';
    if (data) {
      if (showsDivisions(data)) {
        data.divisions.forEach((division, index) =>
          this.addRow(index, division.teams.length, division.name),
        );
      } else if (data.divisions.length === 1) {
        this.unnamedDivision = 0;
      }
    }
    if (edit && this.hasAttribute('add-division')) this.addRow(null, 0, '');
    this.labelRows();
  }

  private addRow(index: number | null, teams: number, name: string): Row {
    const key = this.nextKey++;
    const element = document.createElement('div');
    element.className = 'row';
    const field = document.createElement('wact-form-field') as WACTFormField;
    field.setAttribute('name', `division-${key}`);
    field.setAttribute('required', '');
    field.value = name;
    field.validator = (value): string | null => {
      const clash = this.rows.some((other) => other.key !== key && same(other.field.value, value));
      return clash ? 'Another division has this name.' : null;
    };
    const remove = document.createElement('wact-button') as WACTButton;
    remove.innerHTML =
      '<span aria-hidden="true">&#x2715;</span><span class="label visually-hidden"></span>';
    if (teams > 0) {
      remove.setAttribute('disabled', '');
      remove.setAttribute('description', 'Only empty divisions can be removed');
    }
    remove.addEventListener('click', () => this.removeRow(key));
    element.append(field, remove);
    this.byName('rows').append(element);
    const row: Row = { key, index, teams, field, remove, element };
    this.rows.push(row);
    return row;
  }

  private removeRow(key: number): void {
    const at = this.rows.findIndex((row) => row.key === key);
    if (at === -1 || this.rows[at].teams > 0) return;
    this.rows[at].element.remove();
    this.rows.splice(at, 1);
    this.labelRows();
    // Focus moves to the row that took its place, or to "+ Add Division".
    const next = this.rows[at] ?? this.rows[at - 1];
    if (next) next.field.focus();
    else this.byName<WACTButton>('add-division').focus();
  }

  /** "Division 1", "Division 2": the rows' labels and button names follow their order. */
  private labelRows(): void {
    this.rows.forEach((row, i) => {
      const label = `Division ${i + 1}`;
      row.field.setAttribute('label', label);
      const placeholder = PLACEHOLDERS[i];
      if (placeholder) row.field.setAttribute('placeholder', placeholder);
      else row.field.removeAttribute('placeholder');
      row.remove.setAttribute('tooltip', `Remove ${label}`);
      const text = row.remove.querySelector('.label');
      if (text) text.textContent = `Remove ${label}`;
    });
  }

  private submit(): void {
    const name = this.byName<WACTFormField>('name').value.trim();
    const divisions: ConferenceFormDivision[] = this.rows.map((row) => ({
      index: row.index,
      name: row.field.value.trim(),
    }));
    // A conference with no named division keeps (or gets) one, named after it.
    if (divisions.length === 0) divisions.push({ index: this.unnamedDivision, name });
    // The one hidden division, named now, keeps its teams in the first named division.
    else if (this.unnamedDivision !== null && divisions.every((d) => d.index === null)) {
      divisions[0].index = this.unnamedDivision;
    }
    const form = this.byName('form');
    form.removeAttribute('error');
    form.setAttribute('busy', '');
    const intent: ConferenceFormIntent =
      this.mode === 'edit'
        ? {
            type: 'conference-update',
            year: this.year,
            conference: this.conference,
            name,
            divisions,
          }
        : { type: 'conference-create', year: this.year, name, divisions };
    emit<ConferenceFormIntent>(this, 'wact-league-intent', intent, { composed: true });
  }
}

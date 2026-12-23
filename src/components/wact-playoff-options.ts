import type { LeagueSeasonPlayoffOptions } from '@whatsacomputertho/fbsim-core/web';
import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import type { WACTCheckbox } from './wact-checkbox.js';
import type { WACTFormField } from './wact-form-field.js';
import type { WACTSection } from './wact-section.js';

/**
 * TEMPORARY: a conference as `LeagueSeason.conferences` lists it, until fbsim-core declares
 * `LeagueConferenceData` (doc/fbsim-core-requests.md, request 3). Only the parts read here.
 */
interface ConferenceData {
  name: string;
  divisions: { teams: number[] }[];
}

/**
 * TEMPORARY: `LeagueSeasonPlayoffOptions::default()` in fbsim-core, which is not exposed
 * (doc/fbsim-core-requests.md, request 7). Fills the keys a partial `value` leaves out.
 */
function defaultOptions(): LeagueSeasonPlayoffOptions {
  return {
    num_playoff_teams: 2,
    use_conference_brackets: false,
    playoff_teams_per_conference: 2,
    division_winners_guaranteed: false,
  };
}

/**
 * TEMPORARY: the count rules `LeagueSeason::generate_playoffs` checks inline, which fbsim-core
 * offers only by failing to generate the playoffs (doc/fbsim-core-requests.md, request 7).
 * The lower bound, 2 (which the bracket builder enforces, though `generate_playoffs` checks for
 * 1 per conference), is the field's `min`; these are the upper bounds.
 */
function countIssue(
  count: number,
  brackets: boolean,
  conferences: readonly ConferenceData[],
  teamCount: number | null,
): string {
  if (brackets) {
    // Conference brackets need equal sizes, so the first conference stands for all of them.
    const [first] = conferences;
    const size = teamsIn(first);
    return count > size ? `${first.name} has only ${teams(size)}` : '';
  }
  return teamCount !== null && count > teamCount ? `The season has only ${teams(teamCount)}` : '';
}

function teamsIn(conference: ConferenceData): number {
  return conference.divisions.reduce((sum, division) => sum + division.teams.length, 0);
}

function teams(count: number): string {
  return `${count} ${count === 1 ? 'team' : 'teams'}`;
}

/** The elements in the shadow root whose properties are used. */
const FIELD_TAGS = ['wact-form-field', 'wact-checkbox'] as const;

const DEFAULT_LABEL = 'Playoff Options';
const DEFAULT_LOCKED_MESSAGE = 'Playoff settings are locked once the bracket is generated.';
const COUNT_LABEL = 'Playoff Teams';
const PER_CONFERENCE_HINT = 'per conference';
const BRACKETS_HELP =
  'Each conference runs its own bracket; champions meet in a winners bracket. Needs ' +
  'conferences of equal size. Off: one combined bracket.';
const WINNERS_HELP =
  'Division winners are seeded first, then remaining spots go to the best records';
const WINNERS_UNUSED_HELP = 'Applies only to conference brackets.';

/** Matches nothing: stands in for a field class that is not defined yet. */
class Never {}

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}

    :host {
      /* Layout */
      display: block;
      font-family: var(--wact-sys-typeface-font-family);
      line-height: var(--wact-sys-typeface-line-height-body);
      --wact-comp-playoff-options-fields-gap:  var(--wact-sys-spacing-lg);
      --wact-comp-playoff-options-notice-gap:  var(--wact-sys-spacing-md);
      --wact-comp-playoff-options-note-gap:    var(--wact-sys-spacing-sm);

      /* Typeface */
      --wact-comp-playoff-options-note-size:   var(--wact-sys-typeface-body-small-size);

      /* Color palette */
      --wact-comp-playoff-options-note-color:  var(--wact-sys-color-on-surface-variant);
    }

    :host([hidden]) {
      display: none;
    }

    #locked {
      margin-bottom: var(--wact-comp-playoff-options-notice-gap);
    }

    /* The same spacing as the fields of a wact-form. */
    #fields {
      display: flex;
      flex-direction: column;
      gap: var(--wact-comp-playoff-options-fields-gap);
    }

    #note {
      display: block;
      margin-top: var(--wact-comp-playoff-options-note-gap);
      font-size: var(--wact-comp-playoff-options-note-size);
      color: var(--wact-comp-playoff-options-note-color);
    }

    [hidden] {
      display: none !important;
    }
  </style>
  <wact-feedback-ribbon id="locked" part="locked" tone="locked" hidden></wact-feedback-ribbon>
  <wact-section id="section" part="section">
    <div id="fields" part="fields">
      <wact-form-field
        id="count"
        part="count"
        type="number"
        step="1"
        required
      ></wact-form-field>
      <wact-checkbox
        id="brackets"
        part="brackets"
        name="use_conference_brackets"
        label="Conference brackets"
        hidden
      ></wact-checkbox>
      <wact-checkbox
        id="winners"
        part="winners"
        name="division_winners_guaranteed"
        label="Guarantee a spot for division winners"
        hidden
      ></wact-checkbox>
    </div>
    <span id="note" part="note" hidden><slot name="note"></slot></span>
  </wact-section>
`;

/** One field's change: which option, and its new value (a number, null while empty, or on/off). */
export interface PlayoffOptionsChangeDetail {
  name: keyof LeagueSeasonPlayoffOptions;
  value: number | boolean | null;
}

/**
 * The playoff format of a season: fbsim-core's `LeagueSeasonPlayoffOptions` as a section of
 * fields. Playoff Teams, and with two or more conferences "Conference brackets" (each
 * conference runs its own bracket and the champions meet in a winners bracket; off: one
 * combined bracket) and "Guarantee a spot for division winners".
 *
 * Properties:
 * - `value`: fbsim-core's `LeagueSeasonPlayoffOptions`, copied in and out. A partial object
 *   fills the rest from the core defaults; the parent reads `value` on submit.
 * - `conferences`: the season's conferences as `LeagueSeason.conferences` lists them. With two
 *   or more the bracket options show; the names and sizes word the errors.
 *
 * Attributes:
 * - `team-count`: the number of teams in the season, the most a combined bracket can take.
 * - `label`: the heading (default "Playoff Options"); `heading-level`: 2 to 6 (default 2).
 * - `disabled`: every field disabled, with the lock notice first (a `wact-feedback-ribbon
 *   tone="locked"`); `locked-message` words it.
 * - `name`, `error`: as a field of a `wact-form` (the form reads `value` under `name`).
 *
 * Slot `note`: a line under the fields ("Can be changed in Season Settings until the playoffs
 * start.").
 *
 * The one Playoff Teams field edits the count of the bracket in use: per conference with
 * conference brackets ("per conference" hint), league-wide without; the other count is kept.
 * fbsim-core's rules apply as the user types out of the field: at least 2 teams (in each
 * conference), no more than the season has, no more per conference than a conference has.
 * Conference brackets need conferences of equal size, so otherwise the option is disabled with
 * the reason, and `value` reports it off. The division winners option only affects conference
 * brackets, so without them it is disabled and cleared: turning conference brackets off clears
 * it (firing its own `field-change`), and `value` reports it off while they are off.
 *
 * Events (bubble, not composed): `field-change { name, value }` from each field, named by the
 * option it sets; `value` then holds the whole options.
 */
export class WACTPlayoffOptions extends HTMLElement {
  static readonly tagName = 'wact-playoff-options' as const;

  readonly root: ShadowRoot;

  private _value: LeagueSeasonPlayoffOptions = defaultOptions();
  private _conferences: ConferenceData[] = [];

  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));
    // A field defined after this one is upgraded then; render sets its validator.
    for (const tag of FIELD_TAGS) customElements.whenDefined(tag).then(() => this.render());
    // The fields' events do not leave this shadow root; the host fires its own.
    this.root.addEventListener('field-change', (e) => this.onFieldChange(e));
  }

  static get observedAttributes(): string[] {
    return ['label', 'heading-level', 'team-count', 'disabled', 'locked-message', 'error'];
  }

  get value(): LeagueSeasonPlayoffOptions {
    const value = { ...this._value };
    if (this.hasConferences) {
      // Shown off while the conferences differ in size, so reported off.
      if (!this.bracketsAvailable) value.use_conference_brackets = false;
      // Shown cleared without conference brackets, the only bracket it affects.
      if (!this.usesBrackets) value.division_winners_guaranteed = false;
    }
    return value;
  }

  set value(value: Partial<LeagueSeasonPlayoffOptions>) {
    this._value = { ...defaultOptions(), ...structuredClone(value) };
    this.render();
    this.syncCount();
  }

  get conferences(): ConferenceData[] {
    return structuredClone(this._conferences);
  }

  set conferences(value: readonly ConferenceData[] | null | undefined) {
    this._conferences = structuredClone([...(value ?? [])]);
    this.render();
    this.syncCount();
  }

  /** The season's team count, or null when not given (then no upper bound is checked). */
  get teamCount(): number | null {
    const value = this.getAttribute('team-count');
    if (value === null || value.trim() === '') return null;
    const count = Number(value);
    return Number.isFinite(count) ? count : null;
  }

  set teamCount(value: number | null) {
    if (value === null) this.removeAttribute('team-count');
    else this.setAttribute('team-count', String(value));
  }

  get label(): string {
    return this.getAttribute('label') || DEFAULT_LABEL;
  }

  set label(value: string) {
    this.setAttribute('label', value);
  }

  get disabled(): boolean {
    return this.hasAttribute('disabled');
  }

  set disabled(value: boolean) {
    this.toggleAttribute('disabled', value);
  }

  get lockedMessage(): string {
    return this.getAttribute('locked-message') || DEFAULT_LOCKED_MESSAGE;
  }

  set lockedMessage(value: string) {
    this.setAttribute('locked-message', value);
  }

  /** The name a `wact-form` gives `value` in its values. */
  get name(): string {
    return this.getAttribute('name') ?? '';
  }

  set name(value: string) {
    this.setAttribute('name', value);
  }

  /** A host error (from a `wact-form` rule), shown under Playoff Teams. */
  get error(): string {
    return this.getAttribute('error') ?? '';
  }

  set error(value: string) {
    if (value) this.setAttribute('error', value);
    else this.removeAttribute('error');
  }

  /** True when the options pass fbsim-core's rules for this season. */
  checkValidity(): boolean {
    this.upgradeFields();
    return this.countField.checkValidity();
  }

  /** As `checkValidity()`, and shows the reason under Playoff Teams. */
  reportValidity(): boolean {
    this.upgradeFields();
    return this.countField.reportValidity();
  }

  /** Moves focus to the first field. */
  override focus(options?: FocusOptions): void {
    this.upgradeFields();
    this.countField.focus(options);
  }

  private get hasConferences(): boolean {
    return this._conferences.length > 1;
  }

  /** Conference brackets can be chosen: two or more conferences, all the same size. */
  private get bracketsAvailable(): boolean {
    if (!this.hasConferences) return false;
    const [first, ...rest] = this._conferences.map(teamsIn);
    return rest.every((size) => size === first);
  }

  /** The count field edits the per-conference count. */
  private get usesBrackets(): boolean {
    return this.bracketsAvailable && this._value.use_conference_brackets;
  }

  private get countKey(): 'playoff_teams_per_conference' | 'num_playoff_teams' {
    return this.usesBrackets ? 'playoff_teams_per_conference' : 'num_playoff_teams';
  }

  /** Why conference brackets cannot be chosen: each conference's size. */
  private get unequalHelp(): string {
    const sizes = this._conferences.map((conference, index) => {
      const size = teamsIn(conference);
      return `${conference.name} has ${index === 0 ? teams(size) : size}`;
    });
    const list = new Intl.ListFormat('en', { type: 'conjunction' }).format(sizes);
    return `Unavailable: ${list}. Conference brackets need conferences of equal size.`;
  }

  /** The count's upper bounds, from fbsim-core's rules. */
  private readonly countRule = (_text: string, count: number | null): string =>
    count === null ? '' : countIssue(count, this.usesBrackets, this._conferences, this.teamCount);

  /**
   * Upgrades the fields if their classes are defined. Until then a property set on a field
   * would hide its class's accessor, so the fields are driven by attributes, and the
   * validator, the one property, is set once the field is upgraded.
   */
  private upgradeFields(): boolean {
    customElements.upgrade(this.root);
    const count = this.countField;
    const upgraded = count instanceof (customElements.get('wact-form-field') ?? Never);
    if (upgraded && count.validator !== this.countRule) count.validator = this.countRule;
    return upgraded;
  }

  private get countField(): WACTFormField {
    return this.el<WACTFormField>('count');
  }

  private el<T extends HTMLElement = HTMLElement>(id: string): T {
    return this.root.getElementById(id) as T;
  }

  /** Everything but the count's text, which is left alone while the user types. */
  private render(): void {
    this.upgradeFields();
    const disabled = this.disabled;
    const locked = this.el('locked');
    locked.hidden = !disabled;
    locked.textContent = this.lockedMessage;

    const section = this.el<WACTSection>('section');
    section.setAttribute('label', this.label);
    // wact-section checks the level's range.
    section.setAttribute('heading-level', this.getAttribute('heading-level') ?? '2');

    const brackets = this.usesBrackets;
    const count = this.countField;
    count.setAttribute('name', this.countKey);
    count.setAttribute('label', COUNT_LABEL);
    // Two teams make a bracket, league-wide or in each conference.
    count.setAttribute('min', '2');
    if (brackets) count.setAttribute('hint', PER_CONFERENCE_HINT);
    else count.removeAttribute('hint');
    count.toggleAttribute('disabled', disabled);

    const available = this.bracketsAvailable;
    const bracketsBox = this.el<WACTCheckbox>('brackets');
    bracketsBox.hidden = !this.hasConferences;
    bracketsBox.toggleAttribute('checked', brackets);
    bracketsBox.toggleAttribute('disabled', disabled || !available);
    bracketsBox.setAttribute(
      'help',
      available || !this.hasConferences ? BRACKETS_HELP : this.unequalHelp,
    );

    const winners = this.el<WACTCheckbox>('winners');
    winners.hidden = !this.hasConferences;
    winners.toggleAttribute('checked', brackets && this._value.division_winners_guaranteed);
    winners.toggleAttribute('disabled', disabled || !brackets);
    winners.setAttribute('help', brackets ? WINNERS_HELP : WINNERS_UNUSED_HELP);

    this.syncNote();
  }

  /**
   * Shows the count of the bracket in use. A shown error is checked again, since the rules
   * depend on the mode, the conferences and the team count.
   */
  private syncCount(): void {
    const count = this.countField;
    count.setAttribute('value', String(this._value[this.countKey]));
    if (this.upgradeFields() && count.error) count.reportValidity();
    if (this.error) count.setAttribute('error', this.error);
  }

  private syncNote(): void {
    const slot = this.root.querySelector('slot[name="note"]') as HTMLSlotElement;
    this.el('note').hidden = slot.assignedNodes().length === 0;
  }

  private onFieldChange(e: Event): void {
    const target = e.target as HTMLElement;
    let detail: PlayoffOptionsChangeDetail;
    /** Division winners, when turning conference brackets off cleared it. */
    let cleared = false;
    if (target.id === 'count') {
      const key = this.countKey;
      const count = this.countField.valueAsNumber;
      // An empty or unparsable count keeps the last number; the field shows the error.
      if (count !== null) this._value[key] = count;
      detail = { name: key, value: count };
    } else if (target.id === 'brackets') {
      const checked = (target as WACTCheckbox).checked;
      this._value.use_conference_brackets = checked;
      if (!checked && this._value.division_winners_guaranteed) {
        this._value.division_winners_guaranteed = false;
        cleared = true;
      }
      this.render();
      this.syncCount();
      detail = { name: 'use_conference_brackets', value: checked };
    } else if (target.id === 'winners') {
      const checked = (target as WACTCheckbox).checked;
      this._value.division_winners_guaranteed = checked;
      detail = { name: 'division_winners_guaranteed', value: checked };
    } else {
      return;
    }
    this.emitChange(detail);
    if (cleared) this.emitChange({ name: 'division_winners_guaranteed', value: false });
  }

  private emitChange(detail: PlayoffOptionsChangeDetail): void {
    this.dispatchEvent(
      new CustomEvent<PlayoffOptionsChangeDetail>('field-change', {
        detail,
        bubbles: true,
        composed: false,
      }),
    );
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return;
    if (name === 'error') {
      if (newValue) this.countField.setAttribute('error', newValue);
      else this.countField.removeAttribute('error');
      return;
    }
    this.render();
    if (name === 'team-count' && this.upgradeFields() && this.countField.error) {
      this.countField.reportValidity();
    }
  }

  connectedCallback(): void {
    if (!this._initialized) {
      this._initialized = true;
      const slot = this.root.querySelector('slot[name="note"]') as HTMLSlotElement;
      slot.addEventListener('slotchange', () => this.syncNote());
      this._readyPromise ??= new Promise((r) => (this._resolveReady = r));
      this._resolveReady?.();
    }
    this.render();
    this.syncCount();
  }

  whenReady(): Promise<void> {
    if (!this._readyPromise) {
      this._readyPromise = new Promise((resolve) => {
        this._resolveReady = resolve;
      });
    }
    return this._readyPromise;
  }
}

import type { FootballTeam } from '@whatsacomputertho/fbsim-core/web';
import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import type { FormFieldChangeDetail } from './wact-form-field.js';
import type { RatingIndicator } from './wact-rating-field.js';
import { plainCopy, emit, bool, reflect, text } from './shared.js';
import { WACTElement } from './wact-element.js';

/** fbsim-core's three skill groups of a team. */
export type TeamSkills = Pick<FootballTeam, 'offense' | 'defense' | 'coach'>;

/** One of the skill groups, which is also an accordion. */
export type TeamSkillGroup = keyof TeamSkills;

/** The skills as plain numbers by group and skill name: what the component keeps and edits. */
type SkillValues = Record<TeamSkillGroup, Record<string, number>>;

const GROUPS: readonly { key: TeamSkillGroup; label: string }[] = [
  { key: 'offense', label: 'Offense' },
  { key: 'defense', label: 'Defense' },
  { key: 'coach', label: 'Coach' },
];

/**
 * Labels for fbsim-core's skill names, where the name in words is not enough. The skills and
 * their order come from the value itself (fbsim-core's structs), so a skill missing here is
 * still shown, its name in words ("kick_returning" → "Kick Returning").
 */
const LABELS: Record<string, string> = {
  run_pass: 'Run/Pass',
};

const INDICATORS: readonly RatingIndicator[] = ['bar', 'grade', 'both'];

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
      --wact-comp-team-skills-section-gap: var(--wact-sys-spacing-xs);
      --wact-comp-team-skills-field-gap:   var(--wact-sys-spacing-sm);

      /* Typeface */
      --wact-comp-team-skills-error-size:  var(--wact-sys-typeface-body-small-size);

      /* Color palette */
      --wact-comp-team-skills-error-color: var(--wact-sys-color-error);
    }

    :host([hidden]) {
      display: none;
    }

    #sections {
      display: flex;
      flex-direction: column;
      gap: var(--wact-comp-team-skills-section-gap);
    }

    .fields {
      display: flex;
      flex-direction: column;
      gap: var(--wact-comp-team-skills-field-gap);
    }

    #error {
      margin-top: var(--wact-comp-team-skills-field-gap);
      font-size: var(--wact-comp-team-skills-error-size);
      color: var(--wact-comp-team-skills-error-color);
    }

    #error[hidden] {
      display: none;
    }
  </style>
  <div id="sections" part="sections"></div>
  <div id="error" part="error" hidden></div>
`;

/** The form-field API this component reads from each rating field once it is upgraded. */
interface RatingFieldLike extends HTMLElement {
  checkValidity(): boolean;
  reportValidity(): boolean;
}

/**
 * A team's skills: Offense, Defense and Coach accordions, each a column of
 * `wact-rating-field` (0–100), one skill per row.
 *
 * Property `value`: `TeamSkills`, fbsim-core's `offense`, `defense` and `coach` structs (a
 * `FootballTeam` or its JSON can be passed as it is). The rows are the value's skills in
 * fbsim-core's order. Reading `value` gives the fields' numbers, as typed; call
 * `checkValidity()` before using them, since a field may hold a value outside 0–100. Until a
 * value is set the accordions are empty and `value` is null.
 *
 * Attributes:
 * - `indicator`: `bar` (default), `grade` or `both`, passed to every field.
 * - `readonly`: the values as text, the indicator kept (season and league team views).
 * - `disabled`: every field disabled.
 * - `open`: the groups that are open, space-separated (`offense coach`); the user toggles them,
 *   and a new value opens and closes them again.
 * - `heading-level`: the accordions' heading level (default 3).
 * - `name`, `error`: as for a form field, so a `wact-form` can hold it; `error` shows under the
 *   accordions.
 *
 * `checkValidity()` checks every field; `reportValidity()` also shows each error, opens the
 * groups that have one and focuses the first invalid field. `focus()` focuses the first field.
 *
 * Event (bubbles, not composed): `field-change { name, value, valueAsNumber }` from each field,
 * named by group and skill (`offense.passing`).
 */
export class WACTTeamSkills extends WACTElement {
  static readonly tagName = 'wact-team-skills' as const;

  private _value: SkillValues | null = null;
  /** The skill names last rendered, per group, to rebuild only when they change. */
  private _layout = '';

  constructor() {
    super(template);
    // A field's change stays in this shadow root; the host fires it with the skill's name.
    this.root.addEventListener('field-change', (e) => {
      const field = e.target as HTMLElement;
      if (!field.dataset.skill) return;
      e.stopPropagation();
      const detail = (e as CustomEvent<FormFieldChangeDetail>).detail;
      emit<FormFieldChangeDetail>(this, 'field-change', { ...detail, name: field.dataset.skill });
    });
  }

  static readonly observedAttributes = [
    'indicator',
    'readonly',
    'disabled',
    'heading-level',
    'error',
    'open',
  ] as const;

  get value(): TeamSkills | null {
    if (!this._value) return null;
    const values = plainCopy(this._value);
    for (const field of this.fields()) {
      const [group, skill] = (field.dataset.skill ?? '').split('.') as [TeamSkillGroup, string];
      const number = parseNumber(field.getAttribute('value'));
      if (number !== null && values[group] && skill in values[group]) {
        values[group][skill] = number;
      }
    }
    return toSkills(values);
  }

  set value(value: TeamSkills | null | undefined) {
    this._value = value ? toValues(value) : null;
    this.render();
  }

  declare name: string;
  declare readOnly: boolean;
  declare disabled: boolean;

  static {
    reflect(this, {
      name: text('name'),
      readOnly: bool('readonly'),
      disabled: bool('disabled'),
    });
  }

  /** A host error (from a `wact-form` rule), shown under the accordions. */
  get error(): string {
    return this.getAttribute('error') ?? '';
  }

  set error(value: string) {
    if (value) this.setAttribute('error', value);
    else this.removeAttribute('error');
  }

  get indicator(): RatingIndicator {
    const value = this.getAttribute('indicator') as RatingIndicator | null;
    return value && INDICATORS.includes(value) ? value : 'bar';
  }

  set indicator(value: RatingIndicator) {
    this.setAttribute('indicator', value);
  }

  /** True when every field holds a whole number from 0 to 100. */
  checkValidity(): boolean {
    return this.ratingFields().every((field) => field.checkValidity());
  }

  /** As `checkValidity()`; shows the errors, opens their groups and focuses the first. */
  reportValidity(): boolean {
    const invalid = this.ratingFields().filter((field) => !field.reportValidity());
    for (const field of invalid) {
      field.closest('wact-accordion')?.setAttribute('open', '');
    }
    invalid[0]?.focus();
    return invalid.length === 0;
  }

  /** Focuses the first field, opening its group. */
  override focus(options?: FocusOptions): void {
    const [first] = this.ratingFields();
    if (!first) return;
    first.closest('wact-accordion')?.setAttribute('open', '');
    first.focus(options);
  }

  // ── Rendering ───────────────────────────────────────────────────────────

  private fields(): HTMLElement[] {
    return [...this.root.querySelectorAll<HTMLElement>('wact-rating-field')];
  }

  /** The fields, upgraded, so their form-field methods exist. */
  private ratingFields(): RatingFieldLike[] {
    customElements.upgrade(this.root);
    return this.fields().filter(
      (field): field is RatingFieldLike =>
        typeof (field as Partial<RatingFieldLike>).checkValidity === 'function',
    );
  }

  private skillsOf(group: TeamSkillGroup): [string, number][] {
    return Object.entries(this._value?.[group] ?? {});
  }

  private render(): void {
    if (!this._initialized) return;
    const sections = this.el('sections');
    const layout = JSON.stringify(
      GROUPS.map(({ key }) => this.skillsOf(key).map(([skill]) => skill)),
    );
    if (layout !== this._layout || sections.childElementCount === 0) {
      this._layout = layout;
      sections.replaceChildren(...GROUPS.map((group) => this.renderGroup(group)));
    }
    // Only a new value writes the fields' values; attribute changes keep what is typed.
    for (const field of this.fields()) {
      const [group, skill] = (field.dataset.skill ?? '').split('.');
      field.setAttribute('value', String(this._value?.[group as TeamSkillGroup]?.[skill] ?? ''));
    }
    this.sync();
  }

  private renderGroup({ key, label }: { key: TeamSkillGroup; label: string }): HTMLElement {
    const accordion = document.createElement('wact-accordion');
    accordion.setAttribute('label', label);
    accordion.dataset.group = key;
    const open = (this.getAttribute('open') ?? '').split(/\s+/);
    if (open.includes(key)) accordion.setAttribute('open', '');
    const fields = document.createElement('div');
    fields.className = 'fields';
    for (const [skill] of this.skillsOf(key)) {
      const field = document.createElement('wact-rating-field');
      field.dataset.skill = `${key}.${skill}`;
      field.setAttribute('name', `${key}.${skill}`);
      field.setAttribute('label', LABELS[skill] ?? inWords(skill));
      field.setAttribute('min', '0');
      field.setAttribute('max', '100');
      fields.append(field);
    }
    accordion.append(fields);
    return accordion;
  }

  /** Puts the attributes on the accordions and fields. */
  private sync(): void {
    const level = this.getAttribute('heading-level');
    for (const accordion of this.root.querySelectorAll('wact-accordion')) {
      if (level) accordion.setAttribute('heading-level', level);
      else accordion.removeAttribute('heading-level');
    }
    for (const field of this.fields()) {
      field.setAttribute('indicator', this.indicator);
      field.toggleAttribute('readonly', this.readOnly);
      field.toggleAttribute('disabled', this.disabled);
    }
    const error = this.el('error');
    error.textContent = this.error;
    error.hidden = !this.error;
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue || !this._initialized) return;
    if (name === 'open') {
      const open = (newValue ?? '').split(/\s+/);
      for (const accordion of this.root.querySelectorAll<HTMLElement>('wact-accordion')) {
        accordion.toggleAttribute('open', open.includes(accordion.dataset.group ?? ''));
      }
      return;
    }
    this.sync();
  }

  connectedCallback(): void {
    if (!this._initialized) {
      this._initialized = true;
      this.resolveReady();
    }
    this.render();
  }
}

/*
 * The only two casts between fbsim-core's skill types and plain numbers. The core's skill
 * interfaces are merged with their classes, so plain skill data cannot satisfy them
 * (doc/fbsim-core-requests.md, request 1); both casts go through `unknown` until that is fixed.
 */

/**
 * The skills as plain numbers: a core `FootballTeam` object is read through its JSON (its
 * skill getters are camelCase, the JSON keys are the core's names); plain data is copied.
 */
function toValues(value: TeamSkills): SkillValues {
  const data = plainCopy(value) as unknown as Partial<Record<TeamSkillGroup, unknown>>;
  const values = {} as SkillValues;
  for (const { key } of GROUPS) values[key] = numbersOf(data[key]);
  return values;
}

/** The plain numbers in the core's shape, for `value`. */
function toSkills(values: SkillValues): TeamSkills {
  return values as unknown as TeamSkills;
}

/** The numeric entries of one group, in their order. */
function numbersOf(group: unknown): Record<string, number> {
  const numbers: Record<string, number> = {};
  if (group && typeof group === 'object') {
    for (const [skill, value] of Object.entries(group)) {
      if (typeof value === 'number') numbers[skill] = value;
    }
  }
  return numbers;
}

/** "kick_return_defense" → "Kick Return Defense". */
function inWords(name: string): string {
  return name
    .split('_')
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' ');
}

function parseNumber(text: string | null): number | null {
  if (text === null || text.trim() === '') return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

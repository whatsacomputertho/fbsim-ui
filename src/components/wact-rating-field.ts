import { WACTFormField, type FormFieldType } from './wact-form-field.js';

/** A grade band: values at or above `min` (and below the next band up) get `grade`. */
export interface RatingBand {
  grade: string;
  min: number;
}

export type RatingIndicator = 'bar' | 'grade' | 'both';

const DEFAULT_MIN = 0;
const DEFAULT_MAX = 100;
const INDICATORS: readonly RatingIndicator[] = ['bar', 'grade', 'both'];

/** Equal fifths, so the sim's average rating of 50 is a C. */
export const DEFAULT_RATING_BANDS: readonly RatingBand[] = Object.freeze([
  { grade: 'A', min: 80 },
  { grade: 'B', min: 60 },
  { grade: 'C', min: 40 },
  { grade: 'D', min: 20 },
  { grade: 'F', min: 0 },
]);

/** Styles added after wact-form-field's own, so they win at equal specificity. */
const styles = document.createElement('template');
styles.innerHTML = `
  <style>
    :host {
      /* Layout */
      --wact-comp-rating-field-label-width:      var(--wact-ref-layout-px-96);
      --wact-comp-rating-field-input-width:      var(--wact-ref-layout-px-48);
      --wact-comp-rating-field-column-gap:       var(--wact-sys-spacing-sm);
      --wact-comp-rating-field-indicator-gap:    var(--wact-sys-spacing-md);
      --wact-comp-rating-field-bar-height:       var(--wact-ref-layout-px-6);
      --wact-comp-rating-field-grade-size:       var(--wact-ref-layout-px-24);
      --wact-comp-rating-field-grade-border:     var(--wact-ref-layout-px-1);

      /* Typeface */
      --wact-comp-rating-field-grade-label-size: var(--wact-sys-typeface-label-large-size);

      /* Color palette */
      --wact-comp-rating-field-track-color:      var(--wact-sys-color-interactive);
      --wact-comp-rating-field-empty-color:      var(--wact-sys-color-outline-field);
      --wact-comp-rating-field-disabled-color:   var(--wact-sys-color-outline);
      --wact-comp-rating-field-band-color:       var(--wact-sys-color-outline);
      --wact-comp-rating-field-on-band-color:    var(--wact-sys-color-on-surface);

      /* Shape */
      --wact-comp-rating-field-bar-shape:        var(--wact-sys-shape-corner-micro);
      --wact-comp-rating-field-grade-shape:      var(--wact-sys-shape-corner-extra-small);
    }

    /* One row: label, input, then the indicator; help and error line up under the input. */
    #field {
      display: grid;
      grid-template-columns: var(--wact-comp-rating-field-label-width) minmax(0, 1fr);
      column-gap: var(--wact-comp-rating-field-column-gap);
      align-items: center;
    }

    #label-row {
      grid-column: 1;
      margin-bottom: 0;
    }

    #input-row,
    #footer,
    #error {
      grid-column: 2;
    }

    #input-row {
      gap: var(--wact-comp-rating-field-indicator-gap);
    }

    #input {
      flex: none;
      width: var(--wact-comp-rating-field-input-width);
    }

    /* Readonly (wact-team-skills readonly): the value is bold text with no underline. */
    :host([readonly]) #input {
      font-weight: var(--wact-sys-typeface-weight-bold);
    }

    /* Band colours: a grade outside A-F keeps the neutral default. */
    #input-row[data-band="a"] { --wact-comp-rating-field-band-color: var(--wact-sys-color-grade-a); --wact-comp-rating-field-on-band-color: var(--wact-sys-color-on-grade-a); }
    #input-row[data-band="b"] { --wact-comp-rating-field-band-color: var(--wact-sys-color-grade-b); --wact-comp-rating-field-on-band-color: var(--wact-sys-color-on-grade-b); }
    #input-row[data-band="c"] { --wact-comp-rating-field-band-color: var(--wact-sys-color-grade-c); --wact-comp-rating-field-on-band-color: var(--wact-sys-color-on-grade-c); }
    #input-row[data-band="d"] { --wact-comp-rating-field-band-color: var(--wact-sys-color-grade-d); --wact-comp-rating-field-on-band-color: var(--wact-sys-color-on-grade-d); }
    #input-row[data-band="f"] { --wact-comp-rating-field-band-color: var(--wact-sys-color-grade-f); --wact-comp-rating-field-on-band-color: var(--wact-sys-color-on-grade-f); }

    :host([disabled]) #input-row {
      --wact-comp-rating-field-band-color: var(--wact-comp-rating-field-disabled-color);
      --wact-comp-rating-field-on-band-color: var(--wact-sys-color-on-surface-variant);
    }

    /* The bar is a picture of the number, not a slider: aria-hidden and not interactive. */
    #bar {
      flex: 1;
      min-width: 0;
      height: var(--wact-comp-rating-field-bar-height);
      overflow: hidden;
      pointer-events: none;
      background-color: var(--wact-comp-rating-field-track-color);
      border-radius: var(--wact-comp-rating-field-bar-shape);
    }

    /* A block, so its width and height apply (a span is inline by default). */
    #bar-fill {
      display: block;
      width: 0;
      height: 100%;
      background-color: var(--wact-comp-rating-field-band-color);
      border-radius: inherit;
      transition:
        width var(--wact-comp-form-field-duration) var(--wact-comp-form-field-easing),
        background-color var(--wact-comp-form-field-duration) var(--wact-comp-form-field-easing);
    }

    #grade {
      display: flex;
      flex: none;
      align-items: center;
      justify-content: center;
      box-sizing: border-box;
      width: var(--wact-comp-rating-field-grade-size);
      height: var(--wact-comp-rating-field-grade-size);
      font-size: var(--wact-comp-rating-field-grade-label-size);
      font-weight: var(--wact-sys-typeface-weight-bold);
      color: var(--wact-comp-rating-field-on-band-color);
      background-color: var(--wact-comp-rating-field-band-color);
      border: var(--wact-comp-rating-field-grade-border) solid var(--wact-sys-color-transparent);
      border-radius: var(--wact-comp-rating-field-grade-shape);
      pointer-events: none;
      transition:
        background-color var(--wact-comp-form-field-duration) var(--wact-comp-form-field-easing),
        color var(--wact-comp-form-field-duration) var(--wact-comp-form-field-easing);
    }

    /* While the value is invalid: an empty track and a dashed placeholder for the letter. */
    #grade.empty {
      background-color: var(--wact-sys-color-transparent);
      border-style: dashed;
      border-color: var(--wact-comp-rating-field-empty-color);
    }

    :host([disabled]) #bar,
    :host([disabled]) #grade {
      opacity: var(--wact-sys-state-layer-opacity-disabled);
    }
  </style>
`;

/** The indicator, placed after the input on its row. */
const indicator = document.createElement('template');
indicator.innerHTML = `
  <span id="bar" part="bar" aria-hidden="true" hidden><span id="bar-fill" part="bar-fill"></span></span>
  <span id="grade" part="grade" aria-hidden="true" hidden></span>
  <span id="grade-description" hidden></span>
`;

/**
 * A number wact-form-field for team skills (0-100 by default) on one row with its label, with an
 * optional indicator after the input.
 *
 * Everything from a `type="number"` wact-form-field (attributes, `value` and `valueAsNumber`,
 * validation, `field-change`, form association; `type` is always `number`) plus:
 * - `indicator`: `bar` (a bar whose length is the value's share of the range), `grade` (a
 *   letter from F to A), `both` (the bar, then the letter at the end of the row) or absent
 *   (neither; prefer a plain number wact-form-field then).
 * - `bands` property: the grade bands, highest first; defaults to equal fifths (A 80, B 60,
 *   C 40, D 20, F 0).
 *
 * The bar and letter use the band's `--wact-sys-color-grade-*` colour and follow the input as
 * the user types; while the value is invalid they are empty. Colour is never the only signal:
 * the number is always shown, and the letter joins the input's description ("grade B").
 * The bar is aria-hidden and not interactive; the input is the only control.
 */
export class WACTRatingField extends WACTFormField {
  static readonly tagName: string = 'wact-rating-field';

  private _bands: RatingBand[] = [...DEFAULT_RATING_BANDS];

  constructor() {
    super();
    this.root.append(styles.content.cloneNode(true));
    this.root.getElementById('input-row')?.append(indicator.content.cloneNode(true));
    this.input.setAttribute('aria-describedby', 'grade-description hint help error');
  }

  static get observedAttributes(): string[] {
    return [...super.observedAttributes, 'indicator'];
  }

  /** Always a number field. */
  override get type(): FormFieldType {
    return 'number';
  }

  override set type(_value: FormFieldType) {
    // The type is fixed; the attribute is ignored.
  }

  /** The lowest value; 0 unless `min` is set. */
  get min(): number {
    return super.min ?? DEFAULT_MIN;
  }

  set min(value: number | null) {
    super.min = value;
  }

  /** The highest value; 100 unless `max` is set. */
  get max(): number {
    return super.max ?? DEFAULT_MAX;
  }

  set max(value: number | null) {
    super.max = value;
  }

  /** Which indicator follows the input; null when there is none. */
  get indicator(): RatingIndicator | null {
    const value = this.getAttribute('indicator') as RatingIndicator | null;
    return value && INDICATORS.includes(value) ? value : null;
  }

  set indicator(value: RatingIndicator | null) {
    if (value) this.setAttribute('indicator', value);
    else this.removeAttribute('indicator');
  }

  /** The grade bands, highest first. */
  get bands(): RatingBand[] {
    return this._bands.map((band) => ({ ...band }));
  }

  set bands(value: readonly RatingBand[] | null) {
    const bands = value && value.length > 0 ? value : DEFAULT_RATING_BANDS;
    this._bands = [...bands].map((band) => ({ ...band })).sort((a, b) => b.min - a.min);
    this.refresh();
  }

  /** The grade for the current value, or null while the value is empty or invalid. */
  get grade(): string | null {
    const value = this.valueAsNumber;
    if (value === null || this.validationMessage) return null;
    return this._bands.find((band) => value >= band.min)?.grade ?? null;
  }

  attributeChangedCallback(attribute: string, previous: string | null, next: string | null): void {
    if (attribute.toLowerCase() === 'indicator') {
      this.refresh();
      return;
    }
    super.attributeChangedCallback(attribute, previous, next);
  }

  /** Redraws the indicator and the grade description from the value. */
  protected override refresh(): void {
    const el = (id: string): HTMLElement | null => this.root.getElementById(id);
    const row = el('input-row');
    const bar = el('bar');
    const fill = el('bar-fill');
    const letter = el('grade');
    const description = el('grade-description');
    if (!row || !bar || !fill || !letter || !description) return;

    const mode = this.indicator;
    const showBar = mode === 'bar' || mode === 'both';
    const showGrade = mode === 'grade' || mode === 'both';
    bar.hidden = !showBar;
    letter.hidden = !showGrade;

    const grade = this.grade;
    const value = this.valueAsNumber;
    const valid = grade !== null && value !== null;
    const span = this.max - this.min;
    const share = valid && span > 0 ? Math.min(1, Math.max(0, (value - this.min) / span)) : 0;
    fill.style.width = `${(share * 100).toFixed(2)}%`;

    if (valid) row.dataset.band = grade.toLowerCase();
    else delete row.dataset.band;
    letter.textContent = valid ? grade : '';
    letter.classList.toggle('empty', !valid);
    description.textContent = valid && showGrade ? `grade ${grade}` : '';
  }
}

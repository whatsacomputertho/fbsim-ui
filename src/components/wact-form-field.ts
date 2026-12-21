import {
  COLOR_CSS,
  LAYOUT_CSS,
  MOTION_CSS,
  SHAPE_CSS,
  SPACING_CSS,
  STATE_CSS,
  TYPEFACE_CSS,
} from '../styles/index.js';

/** The input types the field supports; anything else falls back to `text`. */
export type FormFieldType = 'text' | 'url' | 'number';

const TYPES: readonly FormFieldType[] = ['text', 'url', 'number'];
/** The default step, as for a native number input. */
const DEFAULT_STEP = 1;
/** PageUp / PageDown move this many steps (WAI-ARIA spinbutton pattern). */
const PAGE_STEPS = 10;
/** Share of `maxlength` left at which the counter starts announcing what is left. */
const NEAR_LIMIT_SHARE = 0.2;

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${LAYOUT_CSS}
    ${MOTION_CSS}
    ${SHAPE_CSS}
    ${SPACING_CSS}
    ${STATE_CSS}
    ${TYPEFACE_CSS}

    :host {
      /* Layout */
      display: block;
      font-family: var(--wact-sys-typeface-font-family);
      --wact-comp-form-field-gap:                  var(--wact-sys-spacing-xs);
      --wact-comp-form-field-row-gap:              var(--wact-sys-spacing-sm);
      --wact-comp-form-field-input-height:         var(--wact-ref-layout-px-32);
      --wact-comp-form-field-input-padding:        var(--wact-sys-spacing-xs);
      --wact-comp-form-field-underline-width:      var(--wact-ref-layout-px-2);

      /* Typeface */
      --wact-comp-form-field-label-size:           var(--wact-sys-typeface-body-small-size);
      --wact-comp-form-field-hint-size:            var(--wact-sys-typeface-label-large-size);
      --wact-comp-form-field-input-size:           var(--wact-sys-typeface-body-large-size);
      --wact-comp-form-field-help-size:            var(--wact-sys-typeface-body-small-size);
      --wact-comp-form-field-counter-size:         var(--wact-sys-typeface-body-small-size);
      --wact-comp-form-field-error-size:           var(--wact-sys-typeface-body-small-size);

      /* Color palette */
      --wact-comp-form-field-label-color:          var(--wact-sys-color-on-surface-variant);
      --wact-comp-form-field-hint-color:           var(--wact-sys-color-on-surface-variant);
      --wact-comp-form-field-input-color:          var(--wact-sys-color-on-surface);
      --wact-comp-form-field-placeholder-color:    var(--wact-sys-color-on-surface-muted);
      --wact-comp-form-field-help-color:           var(--wact-sys-color-on-surface-variant);
      --wact-comp-form-field-counter-color:        var(--wact-sys-color-on-surface-variant);
      --wact-comp-form-field-underline-color:      var(--wact-sys-color-on-surface-variant);
      --wact-comp-form-field-underline-hover:      var(--wact-sys-color-primary);
      --wact-comp-form-field-underline-focus:      var(--wact-sys-color-primary);
      --wact-comp-form-field-underline-disabled:   var(--wact-sys-color-outline);
      --wact-comp-form-field-error-color:          var(--wact-sys-color-error);
      --wact-comp-form-field-error-label-color:    var(--wact-sys-color-error);
      --wact-comp-form-field-error-container-color: var(--wact-sys-color-error-container);

      /* Shape */
      --wact-comp-form-field-error-shape:          var(--wact-sys-shape-corner-medium);

      /* Motion */
      --wact-comp-form-field-duration:             var(--wact-sys-motion-duration-short2);
      --wact-comp-form-field-easing:               var(--wact-sys-motion-easing-standard);
    }

    :host([hidden]) {
      display: none;
    }

    /* The label row: the label at the left, the hint at the right. */
    #label-row {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: var(--wact-comp-form-field-row-gap);
      margin-bottom: var(--wact-comp-form-field-gap);
      line-height: var(--wact-sys-typeface-line-height-body);
    }

    #label {
      min-width: 0;
      font-size: var(--wact-comp-form-field-label-size);
      color: var(--wact-comp-form-field-label-color);
      overflow-wrap: anywhere;
    }

    #hint {
      flex: none;
      font-size: var(--wact-comp-form-field-hint-size);
      color: var(--wact-comp-form-field-hint-color);
    }

    /* The input, and anything a subclass places after it on the same row. */
    #input-row {
      display: flex;
      align-items: center;
      gap: var(--wact-comp-form-field-row-gap);
    }

    #input {
      display: block;
      flex: 1;
      min-width: 0;
      box-sizing: border-box;
      width: 100%;
      height: var(--wact-comp-form-field-input-height);
      margin: 0;
      padding: 0 var(--wact-comp-form-field-input-padding);
      font: inherit;
      font-size: var(--wact-comp-form-field-input-size);
      color: var(--wact-comp-form-field-input-color);
      background-color: var(--wact-sys-color-transparent);
      border: none;
      border-bottom: var(--wact-comp-form-field-underline-width) solid var(--wact-comp-form-field-underline-color);
      border-radius: 0;
      outline: none;
      text-overflow: ellipsis;
      transition: border-color var(--wact-comp-form-field-duration) var(--wact-comp-form-field-easing);
    }

    /* Numbers line up in columns of fields. */
    #input[role="spinbutton"] {
      font-variant-numeric: tabular-nums;
    }

    #input::placeholder {
      color: var(--wact-comp-form-field-placeholder-color);
      opacity: 1;
    }

    #input:hover:not(:disabled):not(:read-only) {
      border-bottom-color: var(--wact-comp-form-field-underline-hover);
    }

    /* Keyboard and pointer focus both show the primary underline (the field's focus indicator). */
    #input:focus:not(:read-only) {
      border-bottom-color: var(--wact-comp-form-field-underline-focus);
    }

    #input[aria-invalid="true"],
    #input[aria-invalid="true"]:hover,
    #input[aria-invalid="true"]:focus {
      border-bottom-color: var(--wact-comp-form-field-error-color);
    }

    #input:disabled {
      cursor: not-allowed;
      border-bottom-style: dashed;
      border-bottom-color: var(--wact-comp-form-field-underline-disabled);
    }

    /* Read-only shows the value as text: no underline. */
    #input:read-only:not(:disabled) {
      border-bottom-color: var(--wact-sys-color-transparent);
    }

    #input:read-only:not(:disabled):focus-visible {
      border-bottom-color: var(--wact-comp-form-field-underline-focus);
    }

    /* Help text at the left, the character counter at the right. */
    #footer {
      display: flex;
      align-items: baseline;
      gap: var(--wact-comp-form-field-row-gap);
      margin-top: var(--wact-comp-form-field-gap);
      line-height: var(--wact-sys-typeface-line-height-body);
    }

    #help {
      flex: 1;
      min-width: 0;
      font-size: var(--wact-comp-form-field-help-size);
      color: var(--wact-comp-form-field-help-color);
    }

    #counter {
      flex: none;
      margin-left: auto;
      font-size: var(--wact-comp-form-field-counter-size);
      font-variant-numeric: tabular-nums;
      color: var(--wact-comp-form-field-counter-color);
    }

    #error {
      margin-top: var(--wact-comp-form-field-gap);
      padding: var(--wact-sys-spacing-xs) var(--wact-sys-spacing-sm);
      font-size: var(--wact-comp-form-field-error-size);
      line-height: var(--wact-sys-typeface-line-height-body);
      color: var(--wact-comp-form-field-error-label-color);
      background-color: var(--wact-comp-form-field-error-container-color);
      border-radius: var(--wact-comp-form-field-error-shape);
    }

    :host([disabled]) #label-row,
    :host([disabled]) #input,
    :host([disabled]) #footer {
      opacity: var(--wact-sys-state-layer-opacity-disabled);
    }

    .visually-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      margin: -1px;
      padding: 0;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
      border: 0;
    }

    [hidden] {
      display: none !important;
    }
  </style>
  <div id="field" part="field">
    <div id="label-row" part="label-row">
      <label id="label" for="input" part="label"><span id="label-text"></span><span
        id="required" part="required" aria-hidden="true" hidden></span></label>
      <span id="hint" part="hint" hidden></span>
    </div>
    <div id="input-row" part="input-row">
      <input id="input" part="input" type="text" autocomplete="off" aria-describedby="hint help error">
    </div>
    <div id="footer" part="footer" hidden>
      <div id="help" part="help" hidden></div>
      <span id="counter" part="counter" aria-hidden="true" hidden></span>
    </div>
    <div id="error" part="error" hidden></div>
    <span id="counter-status" class="visually-hidden" aria-live="polite"></span>
  </div>
`;

export interface FormFieldChangeDetail {
  name: string;
  /** The text as typed. */
  value: string;
  /** The text as a number, or null when it is empty or not a number (and for text types). */
  valueAsNumber: number | null;
}

/**
 * A rule the constraint attributes cannot express; returns a message when the value is invalid.
 * `valueAsNumber` is the value parsed as a number, or null (always null for text types).
 */
export type FormFieldValidator = (
  value: string,
  valueAsNumber: number | null,
) => string | null | undefined;

interface Verdict {
  message: string;
  flags: ValidityStateFlags;
}

/**
 * Single-line input for text, URLs and numbers: a label above (with an optional hint at its
 * right), an underlined input, optional help text and an inline error.
 *
 * The form-field API (doc section 4.4): `name`, `label`, `value`, `help`, `error`, `disabled`,
 * `readonly`, `required`, a `validator` property and a `field-change` event
 * `{ name, value, valueAsNumber }`. Plus `type` (`text` by default, `url` or `number`),
 * `placeholder` and `hint`; for text and URLs `minlength`, `maxlength` (with a counter) and
 * `pattern`; for numbers `min`, `max` and `step` (default 1).
 *
 * As with a native input, `value` is always the text; `valueAsNumber` is that text as a number,
 * or null. The typed text is kept as it is, so an out-of-range or unfinished value can be fixed.
 * Rules (required, then the type's rules, then the validator) are checked when the field loses
 * focus after the user changed it, and by `reportValidity()`; a shown error updates as the user
 * types and clears when the value is valid. A value of only spaces counts as empty.
 *
 * Accessibility: a native input named by the label. The required marker is decorative (the
 * input itself is `required`); the hint, help and error describe the input, and the error sets
 * `aria-invalid`. `readonly` keeps the field focusable and selectable but stops edits;
 * `disabled` takes it out of the tab order and out of the form data.
 * - Text: the visible counter is hidden from assistive technology, and a polite live region
 *   says how many characters are left only once few remain. `type="url"` brings up the URL
 *   keyboard on mobile.
 * - Number: a text input with `role="spinbutton"` and a numeric keyboard, so there are no
 *   native spinner arrows and the wheel never changes the value. Up / Down step by `step`,
 *   PageUp / PageDown by ten steps, and Home / End go to `min` / `max`, clamped to the range;
 *   each fires `field-change`. `aria-valuenow`, `-valuemin` and `-valuemax` follow the value.
 */
export class WACTFormField extends HTMLElement {
  // Typed as string so wact-rating-field can extend this class with its own tag.
  static readonly tagName: string = 'wact-form-field';
  static readonly formAssociated = true;

  readonly root: ShadowRoot;
  /** Validator for rules the attributes cannot express. */
  validator: FormFieldValidator | null = null;

  private readonly _internals: ElementInternals | null;
  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;
  private _defaultValue: string | null = null;
  private _formDisabled = false;
  /** True once the user has edited the field, so leaving it checks the rules. */
  private _dirty = false;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open', delegatesFocus: true });
    this.root.append(template.content.cloneNode(true));
    this._internals = typeof this.attachInternals === 'function' ? this.attachInternals() : null;

    this.input.addEventListener('input', () => this.onInput());
    this.input.addEventListener('keydown', (e) => this.onKeyDown(e));
    this.input.addEventListener('blur', () => this.onBlur());
  }

  static get observedAttributes(): string[] {
    return [
      'name',
      'label',
      'value',
      'type',
      'placeholder',
      'hint',
      'help',
      'error',
      'disabled',
      'readonly',
      'required',
      'minlength',
      'maxlength',
      'pattern',
      'min',
      'max',
      'step',
    ];
  }

  get name(): string {
    return this.getAttribute('name') ?? '';
  }

  set name(value: string) {
    this.setAttribute('name', value);
  }

  get label(): string {
    return this.getAttribute('label') ?? '';
  }

  set label(value: string) {
    this.setAttribute('label', value);
  }

  /** The text as typed; an empty string while the field is empty. */
  get value(): string {
    return this.getAttribute('value') ?? '';
  }

  set value(value: string) {
    if (value) this.setAttribute('value', value);
    else this.removeAttribute('value');
  }

  /** The value as a number, or null while it is empty or not a number. */
  get valueAsNumber(): number | null {
    return WACTFormField.parseNumber(this.value);
  }

  set valueAsNumber(value: number | null) {
    this.value = value === null || !Number.isFinite(value) ? '' : String(value);
  }

  /** `text` (default), `url` or `number`. */
  get type(): FormFieldType {
    const type = this.getAttribute('type') as FormFieldType | null;
    return type && TYPES.includes(type) ? type : 'text';
  }

  set type(value: FormFieldType) {
    this.setAttribute('type', value);
  }

  get placeholder(): string {
    return this.getAttribute('placeholder') ?? '';
  }

  set placeholder(value: string) {
    if (value) this.setAttribute('placeholder', value);
    else this.removeAttribute('placeholder');
  }

  /** Short text at the right of the label, e.g. "per conference". */
  get hint(): string {
    return this.getAttribute('hint') ?? '';
  }

  set hint(value: string) {
    if (value) this.setAttribute('hint', value);
    else this.removeAttribute('hint');
  }

  get help(): string {
    return this.getAttribute('help') ?? '';
  }

  set help(value: string) {
    if (value) this.setAttribute('help', value);
    else this.removeAttribute('help');
  }

  /** The error message shown under the field (set by the host or by `reportValidity()`). */
  get error(): string {
    return this.getAttribute('error') ?? '';
  }

  set error(value: string) {
    if (value) this.setAttribute('error', value);
    else this.removeAttribute('error');
  }

  get disabled(): boolean {
    return this.hasAttribute('disabled');
  }

  set disabled(value: boolean) {
    this.toggleAttribute('disabled', value);
  }

  get readOnly(): boolean {
    return this.hasAttribute('readonly');
  }

  set readOnly(value: boolean) {
    this.toggleAttribute('readonly', value);
  }

  get required(): boolean {
    return this.hasAttribute('required');
  }

  set required(value: boolean) {
    this.toggleAttribute('required', value);
  }

  /** Text types: the fewest characters allowed in a non-empty value, or null. */
  get minLength(): number | null {
    return WACTFormField.parseLength(this.getAttribute('minlength'));
  }

  set minLength(value: number | null) {
    if (value === null) this.removeAttribute('minlength');
    else this.setAttribute('minlength', String(value));
  }

  /** Text types: the most characters allowed, or null for no limit. Shows the counter. */
  get maxLength(): number | null {
    return WACTFormField.parseLength(this.getAttribute('maxlength'));
  }

  set maxLength(value: number | null) {
    if (value === null) this.removeAttribute('maxlength');
    else this.setAttribute('maxlength', String(value));
  }

  /** Text types: a regular expression the whole value must match, as for a native input. */
  get pattern(): string {
    return this.getAttribute('pattern') ?? '';
  }

  set pattern(value: string) {
    if (value) this.setAttribute('pattern', value);
    else this.removeAttribute('pattern');
  }

  /** Numbers: the lowest value, or null. */
  get min(): number | null {
    return WACTFormField.parseNumber(this.getAttribute('min') ?? '');
  }

  set min(value: number | null) {
    if (value === null) this.removeAttribute('min');
    else this.setAttribute('min', String(value));
  }

  /** Numbers: the highest value, or null. */
  get max(): number | null {
    return WACTFormField.parseNumber(this.getAttribute('max') ?? '');
  }

  set max(value: number | null) {
    if (value === null) this.removeAttribute('max');
    else this.setAttribute('max', String(value));
  }

  /** Numbers: the step for the arrow keys and the step rule; a positive number, default 1. */
  get step(): number {
    const step = WACTFormField.parseNumber(this.getAttribute('step') ?? '');
    return step !== null && step > 0 ? step : DEFAULT_STEP;
  }

  set step(value: number) {
    this.setAttribute('step', String(value));
  }

  /** The owning form, when the browser supports form-associated custom elements. */
  get form(): HTMLFormElement | null {
    return this._internals?.form ?? null;
  }

  /** The message for the current text, or an empty string when it is valid. */
  get validationMessage(): string {
    return this.validate().message;
  }

  /** True when the current text passes every rule. */
  checkValidity(): boolean {
    return this.validationMessage === '';
  }

  /** Checks the value and shows the message under the field (or clears it). */
  reportValidity(): boolean {
    const message = this.validationMessage;
    this.error = message;
    return message === '';
  }

  /** Numbers: moves the value by `steps` steps from code, clamped to the range. No event. */
  stepBy(steps: number): void {
    if (this.type !== 'number') return;
    const next = this.stepped(steps);
    if (next !== null) this.valueAsNumber = next;
  }

  /** Parses a field's text: a finite number, or null. */
  private static parseNumber(text: string): number | null {
    const trimmed = text.trim();
    if (trimmed === '') return null;
    const value = Number(trimmed);
    return Number.isFinite(value) ? value : null;
  }

  /** Parses a length attribute: a whole number of zero or more, or null. */
  private static parseLength(text: string | null): number | null {
    if (text === null || text.trim() === '') return null;
    const value = Number(text);
    return Number.isInteger(value) && value >= 0 ? value : null;
  }

  private static characters(n: number): string {
    return n === 1 ? '1 character' : `${n} characters`;
  }

  private static isUrl(text: string): boolean {
    try {
      new URL(text);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Called after the value, constraints or state change, for subclasses that show something
   * derived from them (e.g. wact-rating-field's indicator).
   */
  protected refresh(): void {}

  protected get input(): HTMLInputElement {
    return this.root.getElementById('input') as HTMLInputElement;
  }

  protected get isDisabled(): boolean {
    return this.disabled || this._formDisabled;
  }

  private get isNumber(): boolean {
    return this.type === 'number';
  }

  /** The decimals needed to show values on the step grid without float noise (0.1 + 0.2). */
  private get precision(): number {
    const decimals = (n: number | null): number =>
      n === null ? 0 : (String(n).split('.')[1] ?? '').length;
    return Math.max(decimals(this.step), decimals(this.min));
  }

  private round(value: number): number {
    return Number(value.toFixed(this.precision));
  }

  private clamp(value: number): number {
    const { min, max } = this;
    if (min !== null && value < min) return min;
    if (max !== null && value > max) return max;
    return value;
  }

  private stepped(steps: number): number | null {
    const current = this.valueAsNumber;
    if (current === null) {
      // From an empty field the first step lands on min, or on 0 inside the range.
      return this.clamp(this.min ?? 0);
    }
    return this.round(this.clamp(current + steps * this.step));
  }

  private validate(): Verdict {
    const text = this.input.value;
    if (text.trim() === '') {
      if (this.required) {
        const label = this.label;
        return {
          message: label ? `Enter a value for "${label}".` : 'Enter a value.',
          flags: { valueMissing: true },
        };
      }
    } else {
      const verdict = this.isNumber ? this.numberRules(text) : this.textRules(text);
      if (verdict) return verdict;
    }
    const message = this.validator?.(text, this.isNumber ? WACTFormField.parseNumber(text) : null);
    return { message: message || '', flags: message ? { customError: true } : {} };
  }

  private textRules(text: string): Verdict | null {
    const { minLength, maxLength } = this;
    if (minLength !== null && text.length < minLength) {
      return {
        message: `Must be at least ${WACTFormField.characters(minLength)}`,
        flags: { tooShort: true },
      };
    }
    if (maxLength !== null && text.length > maxLength) {
      return {
        message: `Must be at most ${WACTFormField.characters(maxLength)}`,
        flags: { tooLong: true },
      };
    }
    if (this.type === 'url' && !WACTFormField.isUrl(text.trim())) {
      return {
        message: 'Enter a full URL, like https://example.com',
        flags: { typeMismatch: true },
      };
    }
    const pattern = this.compiledPattern();
    if (pattern && !pattern.test(text)) {
      return { message: 'Use the expected format', flags: { patternMismatch: true } };
    }
    return null;
  }

  private numberRules(text: string): Verdict | null {
    const value = WACTFormField.parseNumber(text);
    if (value === null) {
      return { message: 'Enter a number.', flags: { badInput: true } };
    }
    const { min, max } = this;
    if (min !== null && max !== null && (value < min || value > max)) {
      return {
        message: `Must be between ${min} and ${max}`,
        flags: value < min ? { rangeUnderflow: true } : { rangeOverflow: true },
      };
    }
    if (min !== null && value < min) {
      return { message: `Must be at least ${min}`, flags: { rangeUnderflow: true } };
    }
    if (max !== null && value > max) {
      return { message: `Must be at most ${max}`, flags: { rangeOverflow: true } };
    }
    const base = min ?? 0;
    const steps = (value - base) / this.step;
    if (Math.abs(steps - Math.round(steps)) > 1e-9) {
      return {
        message:
          this.step === 1 && base === Math.trunc(base)
            ? 'Must be a whole number'
            : `Must be in steps of ${this.step}${min !== null ? ` from ${min}` : ''}`,
        flags: { stepMismatch: true },
      };
    }
    return null;
  }

  /** The pattern anchored to the whole value, as natively; an invalid pattern is ignored. */
  private compiledPattern(): RegExp | null {
    const source = this.pattern;
    if (!source) return null;
    try {
      return new RegExp(`^(?:${source})$`, 'u');
    } catch {
      return null;
    }
  }

  private emitChange(): void {
    this.dispatchEvent(
      new CustomEvent<FormFieldChangeDetail>('field-change', {
        detail: {
          name: this.name,
          value: this.value,
          valueAsNumber: this.isNumber ? this.valueAsNumber : null,
        },
        bubbles: true,
        composed: false,
      }),
    );
  }

  private onInput(): void {
    if (this.readOnly || this.isDisabled) return;
    this._dirty = true;
    this.value = this.input.value;
    // A shown error updates as the user types (doc section 4.4).
    if (this.error) this.reportValidity();
    this.announceRemaining();
    this.emitChange();
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (!this.isNumber || this.readOnly || this.isDisabled) return;
    let next: number | null;
    switch (e.key) {
      case 'ArrowUp':
        next = this.stepped(1);
        break;
      case 'ArrowDown':
        next = this.stepped(-1);
        break;
      case 'PageUp':
        next = this.stepped(PAGE_STEPS);
        break;
      case 'PageDown':
        next = this.stepped(-PAGE_STEPS);
        break;
      case 'Home':
        if (this.min === null) return;
        next = this.min;
        break;
      case 'End':
        if (this.max === null) return;
        next = this.max;
        break;
      default:
        return;
    }
    e.preventDefault();
    if (next === null || next === this.valueAsNumber) return;
    this._dirty = true;
    this.valueAsNumber = next;
    if (this.error) this.reportValidity();
    this.emitChange();
  }

  private onBlur(): void {
    if (this._dirty) this.reportValidity();
  }

  private get counterStatus(): HTMLElement {
    return this.root.getElementById('counter-status') as HTMLElement;
  }

  /** Says how many characters are left, once few remain (only for the user's own typing). */
  private announceRemaining(): void {
    const max = this.isNumber ? null : this.maxLength;
    if (max === null) {
      this.counterStatus.textContent = '';
      return;
    }
    const left = Math.max(0, max - this.input.value.length);
    const near = left <= Math.max(1, Math.ceil(max * NEAR_LIMIT_SHARE));
    this.counterStatus.textContent = !near
      ? ''
      : left === 0
        ? 'No characters left'
        : `${WACTFormField.characters(left)} left`;
  }

  private syncText(id: 'label-text' | 'hint' | 'help' | 'error', text: string): void {
    const node = this.root.getElementById(id) as HTMLElement;
    node.textContent = text;
    if (id !== 'label-text') node.hidden = !text;
    if (id === 'help') this.syncFooter();
  }

  private syncValue(): void {
    const input = this.input;
    const value = this.value;
    // Leaves the caret alone while the attribute follows the user's typing.
    if (input.value !== value) input.value = value;
    const number = this.isNumber ? this.valueAsNumber : null;
    if (number === null) input.removeAttribute('aria-valuenow');
    else input.setAttribute('aria-valuenow', String(number));
    this.syncCounter();
    this.syncForm();
  }

  private syncCounter(): void {
    const counter = this.root.getElementById('counter') as HTMLElement;
    const max = this.isNumber ? null : this.maxLength;
    counter.hidden = max === null;
    counter.textContent = max === null ? '' : `${this.input.value.length} / ${max}`;
    this.syncFooter();
  }

  private syncFooter(): void {
    const counter = this.root.getElementById('counter') as HTMLElement;
    (this.root.getElementById('footer') as HTMLElement).hidden = !this.help && counter.hidden;
  }

  /** Applies the type and its constraints to the input. */
  private syncConstraints(): void {
    const input = this.input;
    const type = this.type;
    const set = (attribute: string, value: number | null): void => {
      if (value === null) input.removeAttribute(attribute);
      else input.setAttribute(attribute, String(value));
    };

    // A number is a text input with the spinbutton role: no native spinner, no wheel changes.
    input.type = type === 'url' ? 'url' : 'text';
    input.spellcheck = type === 'text';
    if (type === 'number') {
      const { min, max } = this;
      input.setAttribute('role', 'spinbutton');
      set('aria-valuemin', min);
      set('aria-valuemax', max);
      // Negative or fractional values need a keyboard with a sign or a decimal point.
      const fractional = !Number.isInteger(this.step) || !Number.isInteger(min ?? 0);
      const negative = min === null || min < 0;
      input.inputMode = fractional ? 'decimal' : negative ? 'text' : 'numeric';
      set('minlength', null);
      set('maxlength', null);
    } else {
      input.removeAttribute('role');
      set('aria-valuemin', null);
      set('aria-valuemax', null);
      if (type === 'url') input.inputMode = 'url';
      else input.removeAttribute('inputmode');
      set('minlength', this.minLength);
      set('maxlength', this.maxLength);
    }
    // A new limit or type is not the user's typing: drop any stale announcement.
    this.counterStatus.textContent = '';
    this.syncValue();
  }

  private syncState(): void {
    const input = this.input;
    input.disabled = this.isDisabled;
    input.readOnly = this.readOnly;
    input.required = this.required;
    const marker = this.root.getElementById('required') as HTMLElement;
    marker.hidden = !this.required;
    marker.textContent = this.required ? ' *' : '';
    if (this.readOnly) input.setAttribute('aria-readonly', 'true');
    else input.removeAttribute('aria-readonly');
    if (this.error) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    this.syncForm();
  }

  private syncForm(): void {
    if (this._initialized) this.refresh();
    if (!this._internals) return;
    const text = this.isNumber ? this.input.value.trim() : this.input.value;
    this._internals.setFormValue(text === '' ? null : text);
    const { message, flags } = this.validate();
    if (message) this._internals.setValidity(flags, message, this.input);
    else this._internals.setValidity({});
  }

  attributeChangedCallback(
    attribute: string,
    _previousValue: string | null,
    _newValue: string | null,
  ): void {
    if (!this.root) return;
    switch (attribute.toLowerCase()) {
      case 'label':
        this.syncText('label-text', this.label);
        break;
      case 'hint':
        this.syncText('hint', this.hint);
        break;
      case 'help':
        this.syncText('help', this.help);
        break;
      case 'error':
        this.syncText('error', this.error);
        this.syncState();
        break;
      case 'value':
        this.syncValue();
        break;
      case 'placeholder':
        this.input.placeholder = this.placeholder;
        break;
      case 'type':
      case 'minlength':
      case 'maxlength':
      case 'min':
      case 'max':
      case 'step':
        this.syncConstraints();
        break;
      case 'pattern':
        this.syncForm();
        break;
      default:
        this.syncState();
    }
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;
    this._defaultValue = this.getAttribute('value');

    this.syncText('label-text', this.label);
    this.syncText('hint', this.hint);
    this.syncText('help', this.help);
    this.syncText('error', this.error);
    this.input.placeholder = this.placeholder;
    this.syncConstraints();
    this.syncState();
    this.refresh();

    if (!this._readyPromise) {
      this._readyPromise = new Promise((r) => (this._resolveReady = r));
    }
    this._resolveReady?.();
  }

  /** Form reset: back to the value the element started with, and no error. */
  formResetCallback(): void {
    this._dirty = false;
    if (this._defaultValue === null) this.removeAttribute('value');
    else this.setAttribute('value', this._defaultValue);
    this.error = '';
    this.counterStatus.textContent = '';
  }

  /** A disabled ancestor `<fieldset>` disables the field too. */
  formDisabledCallback(disabled: boolean): void {
    this._formDisabled = disabled;
    this.syncState();
  }

  /** Restores the text the browser saved (back/forward navigation, autofill). */
  formStateRestoreCallback(state: string | File | FormData | null): void {
    if (typeof state === 'string') this.value = state;
    else this.removeAttribute('value');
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

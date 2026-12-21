import {
  COLOR_CSS,
  LAYOUT_CSS,
  MOTION_CSS,
  SHAPE_CSS,
  SPACING_CSS,
  STATE_CSS,
  TYPEFACE_CSS,
} from '../styles/index.js';

/** The default step, as for a native number input. */
const DEFAULT_STEP = 1;
/** PageUp / PageDown move this many steps (WAI-ARIA spinbutton pattern). */
const PAGE_STEPS = 10;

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
      --wact-comp-number-field-gap:                  var(--wact-sys-spacing-xs);
      --wact-comp-number-field-label-gap:            var(--wact-sys-spacing-sm);
      --wact-comp-number-field-input-height:         var(--wact-ref-layout-px-32);
      --wact-comp-number-field-input-padding:        var(--wact-sys-spacing-xs);
      --wact-comp-number-field-underline-width:      var(--wact-ref-layout-px-2);

      /* Typeface */
      --wact-comp-number-field-label-size:           var(--wact-sys-typeface-body-small-size);
      --wact-comp-number-field-hint-size:            var(--wact-sys-typeface-label-large-size);
      --wact-comp-number-field-input-size:           var(--wact-sys-typeface-body-large-size);
      --wact-comp-number-field-help-size:            var(--wact-sys-typeface-body-small-size);
      --wact-comp-number-field-error-size:           var(--wact-sys-typeface-body-small-size);

      /* Color palette */
      --wact-comp-number-field-label-color:          var(--wact-sys-color-on-surface-variant);
      --wact-comp-number-field-hint-color:           var(--wact-sys-color-on-surface-variant);
      --wact-comp-number-field-input-color:          var(--wact-sys-color-on-surface);
      --wact-comp-number-field-help-color:           var(--wact-sys-color-on-surface-variant);
      --wact-comp-number-field-underline-color:      var(--wact-sys-color-on-surface-variant);
      --wact-comp-number-field-underline-hover:      var(--wact-sys-color-primary);
      --wact-comp-number-field-underline-focus:      var(--wact-sys-color-primary);
      --wact-comp-number-field-underline-disabled:   var(--wact-sys-color-outline);
      --wact-comp-number-field-error-color:          var(--wact-sys-color-error);
      --wact-comp-number-field-error-label-color:    var(--wact-sys-color-error);
      --wact-comp-number-field-error-container-color: var(--wact-sys-color-error-container);

      /* Shape */
      --wact-comp-number-field-error-shape:          var(--wact-sys-shape-corner-medium);

      /* Motion */
      --wact-comp-number-field-duration:             var(--wact-sys-motion-duration-short2);
      --wact-comp-number-field-easing:               var(--wact-sys-motion-easing-standard);
    }

    :host([hidden]) {
      display: none;
    }

    /* The label row: the label at the left, the hint at the right. */
    #label-row {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: var(--wact-comp-number-field-label-gap);
      margin-bottom: var(--wact-comp-number-field-gap);
      line-height: var(--wact-sys-typeface-line-height-body);
    }

    #label {
      min-width: 0;
      font-size: var(--wact-comp-number-field-label-size);
      color: var(--wact-comp-number-field-label-color);
      overflow-wrap: anywhere;
    }

    #hint {
      flex: none;
      font-size: var(--wact-comp-number-field-hint-size);
      color: var(--wact-comp-number-field-hint-color);
    }

    /* The input, and anything a subclass places after it on the same row. */
    #input-row {
      display: flex;
      align-items: center;
      gap: var(--wact-comp-number-field-label-gap);
    }

    #input {
      display: block;
      flex: 1;
      min-width: 0;
      box-sizing: border-box;
      width: 100%;
      height: var(--wact-comp-number-field-input-height);
      margin: 0;
      padding: 0 var(--wact-comp-number-field-input-padding);
      font: inherit;
      font-size: var(--wact-comp-number-field-input-size);
      font-variant-numeric: tabular-nums;
      color: var(--wact-comp-number-field-input-color);
      background-color: var(--wact-sys-color-transparent);
      border: none;
      border-bottom: var(--wact-comp-number-field-underline-width) solid var(--wact-comp-number-field-underline-color);
      border-radius: 0;
      outline: none;
      transition: border-color var(--wact-comp-number-field-duration) var(--wact-comp-number-field-easing);
    }

    #input:hover:not(:disabled):not(:read-only) {
      border-bottom-color: var(--wact-comp-number-field-underline-hover);
    }

    /* Keyboard and pointer focus both show the primary underline (the field's focus indicator). */
    #input:focus:not(:read-only) {
      border-bottom-color: var(--wact-comp-number-field-underline-focus);
    }

    #input[aria-invalid="true"],
    #input[aria-invalid="true"]:hover,
    #input[aria-invalid="true"]:focus {
      border-bottom-color: var(--wact-comp-number-field-error-color);
    }

    #input:disabled {
      cursor: not-allowed;
      border-bottom-style: dashed;
      border-bottom-color: var(--wact-comp-number-field-underline-disabled);
    }

    /* Read-only shows the value as text: no underline. */
    #input:read-only:not(:disabled) {
      border-bottom-color: var(--wact-sys-color-transparent);
    }

    #input:read-only:not(:disabled):focus-visible {
      border-bottom-color: var(--wact-comp-number-field-underline-focus);
    }

    #help {
      margin-top: var(--wact-comp-number-field-gap);
      font-size: var(--wact-comp-number-field-help-size);
      color: var(--wact-comp-number-field-help-color);
      line-height: var(--wact-sys-typeface-line-height-body);
    }

    #error {
      margin-top: var(--wact-comp-number-field-gap);
      padding: var(--wact-sys-spacing-xs) var(--wact-sys-spacing-sm);
      font-size: var(--wact-comp-number-field-error-size);
      line-height: var(--wact-sys-typeface-line-height-body);
      color: var(--wact-comp-number-field-error-label-color);
      background-color: var(--wact-comp-number-field-error-container-color);
      border-radius: var(--wact-comp-number-field-error-shape);
    }

    :host([disabled]) #label-row,
    :host([disabled]) #input {
      opacity: var(--wact-sys-state-layer-opacity-disabled);
    }

    [hidden] {
      display: none !important;
    }
  </style>
  <div id="field" part="field">
    <div id="label-row" part="label-row">
      <label id="label" for="input" part="label"></label>
      <span id="hint" part="hint" hidden></span>
    </div>
    <div id="input-row" part="input-row">
      <input id="input" part="input" type="text" inputmode="numeric" role="spinbutton"
        autocomplete="off" spellcheck="false" aria-describedby="hint help error">
    </div>
    <div id="help" part="help" hidden></div>
    <div id="error" part="error" hidden></div>
  </div>
`;

export interface NumberFieldChangeDetail {
  name: string;
  value: number | null;
}

/** A rule the constraint attributes cannot express; returns a message when the value is invalid. */
export type NumberFieldValidator = (value: number | null) => string | null | undefined;

/**
 * Number input with a label, an optional hint at the right of the label ("per conference"),
 * help text and an inline error.
 *
 * Shares the form-field API (doc section 4.4): `name`, `label`, `value`, `help`, `error`,
 * `disabled`, `readonly`, `required`, a `validator` property and a `field-change` event
 * `{ name, value }`; plus `min`, `max`, `step` (default 1) and `hint`. `value` is a number, or
 * `null` while the field is empty or does not hold a number.
 *
 * The typed text is kept as it is, so an out-of-range or unfinished value can be fixed. Rules
 * (required, a number, min / max, step, then the validator) are checked when the field loses
 * focus after the user changed it, and by `reportValidity()`; a shown error updates as the user
 * types and clears when the value is valid.
 *
 * Accessibility: a text input with `role="spinbutton"` and `inputmode="numeric"`, so there are
 * no native spinner arrows and the wheel never changes the value. Up / Down step by `step`,
 * PageUp / PageDown by ten steps, and Home / End go to `min` / `max`, clamped to the range; each
 * fires `field-change`. `aria-valuenow`, `-valuemin` and `-valuemax` follow the value. The label
 * names it; the hint, help and error describe it. `readonly` keeps it focusable but stops edits.
 */
export class WACTNumberField extends HTMLElement {
  // Typed as string so wact-rating-field can extend this class with its own tag.
  static readonly tagName: string = 'wact-number-field';
  static readonly formAssociated = true;

  readonly root: ShadowRoot;
  /** Validator for rules the attributes cannot express. */
  validator: NumberFieldValidator | null = null;

  private readonly _internals: ElementInternals | null;
  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;
  private _defaultValue: string | null = null;
  private _formDisabled = false;
  /** True once the user has edited the field, so leaving it checks the rules. */
  private _dirty = false;
  /** Set while the component writes `value` itself, so the input's text is left as typed. */
  private _fromInput = false;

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
      'hint',
      'help',
      'error',
      'disabled',
      'readonly',
      'required',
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

  /** The value as a number, or `null` while the field is empty or not a number. */
  get value(): number | null {
    return WACTNumberField.parse(this.getAttribute('value') ?? '');
  }

  set value(value: number | null) {
    if (value === null || Number.isNaN(value)) this.removeAttribute('value');
    else this.setAttribute('value', String(value));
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

  get min(): number | null {
    return WACTNumberField.parse(this.getAttribute('min') ?? '');
  }

  set min(value: number | null) {
    if (value === null) this.removeAttribute('min');
    else this.setAttribute('min', String(value));
  }

  get max(): number | null {
    return WACTNumberField.parse(this.getAttribute('max') ?? '');
  }

  set max(value: number | null) {
    if (value === null) this.removeAttribute('max');
    else this.setAttribute('max', String(value));
  }

  /** The step for the arrow keys and the step rule; a positive number, default 1. */
  get step(): number {
    const step = WACTNumberField.parse(this.getAttribute('step') ?? '');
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

  /** Moves the value by `steps` steps from code, clamped to the range. Fires no event. */
  stepBy(steps: number): void {
    const next = this.stepped(steps);
    if (next !== null) this.value = next;
  }

  /** Parses a field's text: a finite number, or null. */
  private static parse(text: string): number | null {
    const trimmed = text.trim();
    if (trimmed === '') return null;
    const value = Number(trimmed);
    return Number.isFinite(value) ? value : null;
  }

  /**
   * Called after the value, range or state changes, for subclasses that show something derived
   * from them (e.g. wact-rating-field's indicator).
   */
  protected refresh(): void {}

  protected get input(): HTMLInputElement {
    return this.root.getElementById('input') as HTMLInputElement;
  }

  protected get isDisabled(): boolean {
    return this.disabled || this._formDisabled;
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
    const current = this.value;
    if (current === null) {
      // From an empty field the first step lands on min, or on 0 inside the range.
      return this.clamp(this.min ?? 0);
    }
    return this.round(this.clamp(current + steps * this.step));
  }

  private validate(): { message: string; flags: ValidityStateFlags } {
    const text = this.input.value.trim();
    const label = this.label;
    if (text === '') {
      if (!this.required) return this.customRule(null);
      return {
        message: label ? `Enter a value for "${label}".` : 'Enter a value.',
        flags: { valueMissing: true },
      };
    }
    const value = WACTNumberField.parse(text);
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
    return this.customRule(value);
  }

  private customRule(value: number | null): { message: string; flags: ValidityStateFlags } {
    const message = this.validator?.(value) || '';
    return { message, flags: message ? { customError: true } : {} };
  }

  private emitChange(): void {
    this.dispatchEvent(
      new CustomEvent<NumberFieldChangeDetail>('field-change', {
        detail: { name: this.name, value: this.value },
        bubbles: true,
        composed: false,
      }),
    );
  }

  /** Writes `value` from the input's text, keeping the text as typed. */
  private commitText(): void {
    const text = this.input.value;
    this._fromInput = true;
    if (text.trim() === '') this.removeAttribute('value');
    else this.setAttribute('value', text.trim());
    this._fromInput = false;
  }

  private onInput(): void {
    if (this.readOnly || this.isDisabled) return;
    this._dirty = true;
    this.commitText();
    // A shown error updates as the user types (doc section 4.4).
    if (this.error) this.reportValidity();
    this.emitChange();
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (this.readOnly || this.isDisabled) return;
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
    if (next === null || next === this.value) return;
    this._dirty = true;
    this.value = next;
    if (this.error) this.reportValidity();
    this.emitChange();
  }

  private onBlur(): void {
    if (this._dirty) this.reportValidity();
  }

  private syncText(id: 'label' | 'hint' | 'help' | 'error', text: string): void {
    const node = this.root.getElementById(id) as HTMLElement;
    node.textContent = text;
    if (id !== 'label') node.hidden = !text;
  }

  private syncValue(): void {
    const input = this.input;
    if (!this._fromInput) input.value = this.getAttribute('value') ?? '';
    const value = this.value;
    if (value === null) input.removeAttribute('aria-valuenow');
    else input.setAttribute('aria-valuenow', String(value));
    this.syncForm();
  }

  private syncRange(): void {
    const input = this.input;
    const { min, max } = this;
    if (min === null) input.removeAttribute('aria-valuemin');
    else input.setAttribute('aria-valuemin', String(min));
    if (max === null) input.removeAttribute('aria-valuemax');
    else input.setAttribute('aria-valuemax', String(max));
    // Negative or fractional values need a keyboard with a sign or a decimal point.
    const fractional = !Number.isInteger(this.step) || !Number.isInteger(min ?? 0);
    const negative = min === null || min < 0;
    input.inputMode = fractional ? 'decimal' : negative ? 'text' : 'numeric';
    this.syncForm();
  }

  private syncState(): void {
    const input = this.input;
    input.disabled = this.isDisabled;
    input.readOnly = this.readOnly;
    input.required = this.required;
    if (this.readOnly) input.setAttribute('aria-readonly', 'true');
    else input.removeAttribute('aria-readonly');
    if (this.error) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    this.syncForm();
  }

  private syncForm(): void {
    if (this._initialized) this.refresh();
    if (!this._internals) return;
    const text = this.input.value.trim();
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
        this.syncText('label', this.label);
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
      case 'min':
      case 'max':
      case 'step':
        this.syncRange();
        break;
      default:
        this.syncState();
    }
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;
    this._defaultValue = this.getAttribute('value');

    this.syncText('label', this.label);
    this.syncText('hint', this.hint);
    this.syncText('help', this.help);
    this.syncText('error', this.error);
    this.syncValue();
    this.syncRange();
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
  }

  /** A disabled ancestor `<fieldset>` disables the field too. */
  formDisabledCallback(disabled: boolean): void {
    this._formDisabled = disabled;
    this.syncState();
  }

  /** Restores the text the browser saved (back/forward navigation, autofill). */
  formStateRestoreCallback(state: string | File | FormData | null): void {
    if (typeof state === 'string') this.setAttribute('value', state);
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

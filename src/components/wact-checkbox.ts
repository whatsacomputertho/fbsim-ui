import {
  COLOR_CSS,
  LAYOUT_CSS,
  MOTION_CSS,
  SHAPE_CSS,
  SPACING_CSS,
  STATE_CSS,
  TYPEFACE_CSS,
} from '../styles/index.js';

/** The value a checked checkbox submits in a plain `<form>`, as a native checkbox does. */
const SUBMIT_VALUE = 'on';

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
      --wact-comp-checkbox-row-min-height:       var(--wact-sys-layout-min-target-size);
      --wact-comp-checkbox-gap:                  var(--wact-sys-spacing-sm);
      --wact-comp-checkbox-box-size:             var(--wact-ref-layout-px-20);
      --wact-comp-checkbox-box-border-width:     var(--wact-ref-layout-px-2);
      --wact-comp-checkbox-focus-width:          var(--wact-ref-layout-px-2);
      --wact-comp-checkbox-focus-offset:         var(--wact-ref-layout-px-2);

      /* Typeface */
      --wact-comp-checkbox-label-size:           var(--wact-sys-typeface-body-large-size);
      --wact-comp-checkbox-help-size:            var(--wact-sys-typeface-body-small-size);
      --wact-comp-checkbox-error-size:           var(--wact-sys-typeface-body-small-size);

      /* Color palette */
      --wact-comp-checkbox-label-color:          var(--wact-sys-color-on-surface);
      --wact-comp-checkbox-help-color:           var(--wact-sys-color-on-surface-variant);
      --wact-comp-checkbox-box-color:            var(--wact-sys-color-transparent);
      --wact-comp-checkbox-box-outline-color:    var(--wact-sys-color-on-surface-variant);
      --wact-comp-checkbox-box-outline-hover:    var(--wact-sys-color-primary);
      --wact-comp-checkbox-checked-color:        var(--wact-sys-color-primary);
      --wact-comp-checkbox-checked-color-hover:  var(--wact-sys-color-primary-hover);
      --wact-comp-checkbox-mark-color:           var(--wact-sys-color-on-primary);
      --wact-comp-checkbox-focus-color:          var(--wact-sys-color-primary);
      --wact-comp-checkbox-error-color:          var(--wact-sys-color-error);
      --wact-comp-checkbox-error-label-color:    var(--wact-sys-color-error);
      --wact-comp-checkbox-error-container-color: var(--wact-sys-color-error-container);

      /* Shape */
      --wact-comp-checkbox-box-shape:            var(--wact-sys-shape-corner-micro);
      --wact-comp-checkbox-error-shape:          var(--wact-sys-shape-corner-medium);

      /* Motion */
      --wact-comp-checkbox-duration:             var(--wact-sys-motion-duration-short1);
      --wact-comp-checkbox-easing:               var(--wact-sys-motion-easing-standard);
    }

    :host([hidden]) {
      display: none;
    }

    /* The whole label row is the click target, at least 48 px tall (spec 3.3). */
    #row {
      display: flex;
      align-items: center;
      gap: var(--wact-comp-checkbox-gap);
      min-height: var(--wact-comp-checkbox-row-min-height);
      cursor: pointer;
      user-select: none;
    }

    #box {
      position: relative;
      flex: none;
      width: var(--wact-comp-checkbox-box-size);
      height: var(--wact-comp-checkbox-box-size);
    }

    #input {
      appearance: none;
      box-sizing: border-box;
      width: 100%;
      height: 100%;
      margin: 0;
      cursor: inherit;
      background-color: var(--wact-comp-checkbox-box-color);
      border: var(--wact-comp-checkbox-box-border-width) solid var(--wact-comp-checkbox-box-outline-color);
      border-radius: var(--wact-comp-checkbox-box-shape);
      transition:
        background-color var(--wact-comp-checkbox-duration) var(--wact-comp-checkbox-easing),
        border-color var(--wact-comp-checkbox-duration) var(--wact-comp-checkbox-easing);
    }

    #input:checked {
      background-color: var(--wact-comp-checkbox-checked-color);
      border-color: var(--wact-comp-checkbox-checked-color);
    }

    #row:hover #input:not(:disabled):not([aria-readonly="true"]) {
      border-color: var(--wact-comp-checkbox-box-outline-hover);
    }

    #row:hover #input:checked:not(:disabled):not([aria-readonly="true"]) {
      background-color: var(--wact-comp-checkbox-checked-color-hover);
      border-color: var(--wact-comp-checkbox-checked-color-hover);
    }

    #input:focus-visible {
      outline: var(--wact-comp-checkbox-focus-width) solid var(--wact-comp-checkbox-focus-color);
      outline-offset: var(--wact-comp-checkbox-focus-offset);
    }

    #input[aria-invalid="true"]:not(:checked) {
      border-color: var(--wact-comp-checkbox-error-color);
    }

    #mark {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      color: var(--wact-comp-checkbox-mark-color);
      pointer-events: none;
      opacity: 0;
      transition: opacity var(--wact-comp-checkbox-duration) var(--wact-comp-checkbox-easing);
    }

    #input:checked + #mark {
      opacity: 1;
    }

    #label {
      min-width: 0;
      font-size: var(--wact-comp-checkbox-label-size);
      color: var(--wact-comp-checkbox-label-color);
      line-height: var(--wact-sys-typeface-line-height-body);
      overflow-wrap: anywhere;
    }

    /* Help and error line up under the label text. */
    #help,
    #error {
      margin-inline-start: calc(var(--wact-comp-checkbox-box-size) + var(--wact-comp-checkbox-gap));
    }

    #help {
      font-size: var(--wact-comp-checkbox-help-size);
      color: var(--wact-comp-checkbox-help-color);
      line-height: var(--wact-sys-typeface-line-height-body);
    }

    #error {
      margin-top: var(--wact-sys-spacing-xs);
      padding: var(--wact-sys-spacing-xs) var(--wact-sys-spacing-sm);
      font-size: var(--wact-comp-checkbox-error-size);
      color: var(--wact-comp-checkbox-error-label-color);
      background-color: var(--wact-comp-checkbox-error-container-color);
      border-radius: var(--wact-comp-checkbox-error-shape);
    }

    :host([disabled]) #row,
    :host([readonly]) #row {
      cursor: default;
    }

    :host([disabled]) #row {
      cursor: not-allowed;
    }

    :host([disabled]) #box,
    :host([disabled]) #label {
      opacity: var(--wact-sys-state-layer-opacity-disabled);
    }

    [hidden] {
      display: none !important;
    }
  </style>
  <div id="field">
    <label id="row" part="row">
      <span id="box">
        <input id="input" part="input" type="checkbox" aria-describedby="help error">
        <svg id="mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
      </span>
      <span id="label" part="label"></span>
    </label>
    <div id="help" part="help" hidden></div>
    <div id="error" part="error" hidden></div>
  </div>
`;

export interface CheckboxFieldChangeDetail {
  name: string;
  value: boolean;
}

/** A rule the constraint attributes cannot express; returns a message when the value is invalid. */
export type CheckboxValidator = (value: boolean) => string | null | undefined;

/**
 * Checkbox with a label and optional help text, built on a native `<input type="checkbox">`.
 *
 * Shares the form-field API (doc section 4.4): `name`, `label`, `value`, `help`, `error`,
 * `disabled`, `readonly`, `required`, a `validator` property and a `field-change` event.
 * For a checkbox `value` is the checked state (a boolean, the same as `checked`); in a plain
 * `<form>` a checked box submits "on" under its name, as a native checkbox does.
 *
 * Form-associated through `ElementInternals` where the browser supports it, so it works in
 * `wact-form` and in a plain `<form>` (reset, fieldset disabled, validity).
 *
 * Accessibility: the native checkbox gives the role and Space to toggle; the whole label is the
 * click target and names it; help and error describe it. `readonly` keeps it focusable but
 * stops changes (`aria-readonly`). Focus on the host moves to the checkbox.
 */
export class WACTCheckbox extends HTMLElement {
  static readonly tagName = 'wact-checkbox' as const;
  static readonly formAssociated = true;

  readonly root: ShadowRoot;
  /** Validator for rules the attributes cannot express. */
  validator: CheckboxValidator | null = null;

  private readonly _internals: ElementInternals | null;
  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;
  private _defaultChecked = false;
  private _formDisabled = false;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open', delegatesFocus: true });
    this.root.append(template.content.cloneNode(true));
    this._internals = typeof this.attachInternals === 'function' ? this.attachInternals() : null;

    this.input.addEventListener('click', (e) => this.onInputClick(e));
    this.input.addEventListener('change', () => this.onInputChange());
  }

  static get observedAttributes(): string[] {
    return ['name', 'label', 'checked', 'help', 'error', 'disabled', 'readonly', 'required'];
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

  get checked(): boolean {
    return this.hasAttribute('checked');
  }

  set checked(value: boolean) {
    this.toggleAttribute('checked', value);
  }

  /** The field value: the checked state. */
  get value(): boolean {
    return this.checked;
  }

  set value(value: boolean) {
    this.checked = value;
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

  /** The owning form, when the browser supports form-associated custom elements. */
  get form(): HTMLFormElement | null {
    return this._internals?.form ?? null;
  }

  /** The message for the current value, or an empty string when it is valid. */
  get validationMessage(): string {
    if (this.required && !this.checked) {
      return this.label ? `Check "${this.label}" to continue.` : 'Check this box to continue.';
    }
    return this.validator?.(this.checked) || '';
  }

  /** True when the current value passes `required` and the `validator`. */
  checkValidity(): boolean {
    return this.validationMessage === '';
  }

  /** Checks the value and shows the message under the field (or clears it). */
  reportValidity(): boolean {
    const message = this.validationMessage;
    this.error = message;
    return message === '';
  }

  /** Toggles from code. Does not fire `field-change`. */
  toggle(force?: boolean): void {
    this.checked = force ?? !this.checked;
  }

  private get input(): HTMLInputElement {
    return this.root.getElementById('input') as HTMLInputElement;
  }

  private get isDisabled(): boolean {
    return this.disabled || this._formDisabled;
  }

  private onInputClick(e: MouseEvent): void {
    // A native checkbox has no readonly state, so cancel the toggle here.
    if (this.readOnly) e.preventDefault();
  }

  private onInputChange(): void {
    if (this.readOnly || this.isDisabled) {
      this.input.checked = this.checked;
      return;
    }
    this.checked = this.input.checked;
    // A shown error updates as the user changes the value (doc section 4.4).
    if (this.error) this.reportValidity();
    this.dispatchEvent(
      new CustomEvent<CheckboxFieldChangeDetail>('field-change', {
        detail: { name: this.name, value: this.checked },
        bubbles: true,
        composed: false,
      }),
    );
  }

  private syncText(id: 'label' | 'help' | 'error', text: string): void {
    const node = this.root.getElementById(id) as HTMLElement;
    node.textContent = text;
    if (id !== 'label') node.hidden = !text;
  }

  private syncState(): void {
    const input = this.input;
    input.checked = this.checked;
    input.disabled = this.isDisabled;
    input.required = this.required;
    if (this.readOnly) input.setAttribute('aria-readonly', 'true');
    else input.removeAttribute('aria-readonly');
    if (this.error) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    this.syncForm();
  }

  private syncForm(): void {
    if (!this._internals) return;
    this._internals.setFormValue(this.checked ? SUBMIT_VALUE : null, String(this.checked));
    const message = this.validationMessage;
    if (message) {
      const flags: ValidityStateFlags =
        this.required && !this.checked ? { valueMissing: true } : { customError: true };
      this._internals.setValidity(flags, message, this.input);
    } else {
      this._internals.setValidity({});
    }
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
      case 'help':
        this.syncText('help', this.help);
        break;
      case 'error':
        this.syncText('error', this.error);
        this.syncState();
        break;
      default:
        this.syncState();
    }
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;
    this._defaultChecked = this.checked;

    this.syncText('label', this.label);
    this.syncText('help', this.help);
    this.syncText('error', this.error);
    this.syncState();

    if (!this._readyPromise) {
      this._readyPromise = new Promise((r) => (this._resolveReady = r));
    }
    this._resolveReady?.();
  }

  /** Form reset: back to the checked state the element started with, and no error. */
  formResetCallback(): void {
    this.checked = this._defaultChecked;
    this.error = '';
  }

  /** A disabled ancestor `<fieldset>` disables the checkbox too. */
  formDisabledCallback(disabled: boolean): void {
    this._formDisabled = disabled;
    this.syncState();
  }

  /** Restores the state the browser saved (back/forward navigation, autofill). */
  formStateRestoreCallback(state: string | File | FormData | null): void {
    this.checked = state === 'true';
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

import { COLOR_CSS, LAYOUT_CSS, SHAPE_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import type { WACTButton } from './wact-button.js';

const DEFAULT_SUBMIT_LABEL = 'Submit';
const DEFAULT_CANCEL_LABEL = 'Cancel';
/** Input types where Enter submits, as for a native form's implicit submission. */
const SINGLE_LINE_TYPES = new Set(['text', 'url', 'number', 'email', 'search', 'tel', 'password']);

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${LAYOUT_CSS}
    ${SHAPE_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}

    :host {
      /* Layout */
      display: block;
      font-family: var(--wact-sys-typeface-font-family);
      --wact-comp-form-fields-gap:           var(--wact-sys-spacing-lg);
      --wact-comp-form-actions-margin:       var(--wact-sys-spacing-lg);
      --wact-comp-form-actions-gap:          var(--wact-sys-spacing-sm);
      --wact-comp-form-button-min-width:     var(--wact-ref-layout-px-128);
      --wact-comp-form-error-padding-block:  var(--wact-sys-spacing-sm);
      --wact-comp-form-error-padding-inline: var(--wact-sys-spacing-md);

      /* Typeface */
      --wact-comp-form-error-size:           var(--wact-sys-typeface-body-small-size);
      --wact-comp-form-hint-size:            var(--wact-sys-typeface-body-small-size);

      /* Color palette */
      --wact-comp-form-error-color:          var(--wact-sys-color-error);
      --wact-comp-form-error-container-color: var(--wact-sys-color-error-container);
      --wact-comp-form-hint-color:           var(--wact-sys-color-on-surface-variant);

      /* Shape */
      --wact-comp-form-error-shape:          var(--wact-sys-shape-corner-medium);
    }

    :host([hidden]) {
      display: none;
    }

    /* The slotted fields stack with one gap; the slot itself takes no box. */
    #fields {
      display: flex;
      flex-direction: column;
      gap: var(--wact-comp-form-fields-gap);
    }

    /* The host error (spec 1.5): below the fields, above the buttons. */
    #error {
      margin-top: var(--wact-comp-form-actions-margin);
      padding: var(--wact-comp-form-error-padding-block) var(--wact-comp-form-error-padding-inline);
      font-size: var(--wact-comp-form-error-size);
      line-height: var(--wact-sys-typeface-line-height-body);
      color: var(--wact-comp-form-error-color);
      background-color: var(--wact-comp-form-error-container-color);
      border-radius: var(--wact-comp-form-error-shape);
      overflow-wrap: anywhere;
    }

    #actions {
      display: flex;
      justify-content: flex-end;
      gap: var(--wact-comp-form-actions-gap);
      margin-top: var(--wact-comp-form-actions-margin);
    }

    #actions > wact-button {
      min-width: var(--wact-comp-form-button-min-width);
    }

    #hint {
      margin-top: var(--wact-sys-spacing-xs);
      font-size: var(--wact-comp-form-hint-size);
      line-height: var(--wact-sys-typeface-line-height-body);
      color: var(--wact-comp-form-hint-color);
      text-align: end;
    }

    /* Compact screens (spec 1.4 breakpoint): the buttons share the width. */
    @media (max-width: 599px) {
      #actions > wact-button {
        flex: 1;
        min-width: 0;
      }

      #hint {
        text-align: start;
      }
    }

    [hidden] {
      display: none !important;
    }
  </style>
  <div id="form" part="form" aria-busy="false">
    <div id="fields" part="fields"><slot></slot></div>
    <div id="error" part="error" role="alert" hidden></div>
    <div id="actions" part="actions">
      <wact-button id="cancel" part="cancel"></wact-button>
      <wact-button id="submit" part="submit" variant="primary"></wact-button>
    </div>
    <div id="hint" part="hint" hidden></div>
  </div>
`;

/** What wact-form needs from a field: the form-field API (doc section 4.4). */
export interface FormControl extends HTMLElement {
  name: string;
  value: unknown;
  error: string;
  disabled: boolean;
  readOnly?: boolean;
  type?: string;
  valueAsNumber?: number | null;
  checkValidity(): boolean;
  reportValidity(): boolean;
}

/** `{ name: value }` from each named field; number fields give `valueAsNumber`. */
export type FormValues = Record<string, unknown>;

/** Rules across fields: messages keyed by field name; a missing or empty message means valid. */
export type FormValidator = (values: FormValues) => Record<string, string | null | undefined>;

export interface FormSubmitDetail {
  values: FormValues;
}

export interface FormValidityChangeDetail {
  valid: boolean;
}

/**
 * Wraps slotted fields and renders the action row: Cancel (secondary) and submit (primary),
 * right-aligned at 600 px and wider, sharing the width below that.
 *
 * Attributes: `submit-label` ("Submit"), `cancel-label` ("Cancel"), `busy`, `submit-when`
 * (`valid` to enable submit only while the form is valid), `submit-hint` (why submit is
 * disabled), `no-submit` (Cancel only, e.g. Back on a locked form), `error` (a host error).
 * Property `validator`: rules across fields, `(values) => ({ [name]: message })`; each message
 * shows on its field once that field's own rules pass.
 * Events (bubble, not composed): `form-submit { values }`, `form-cancel`,
 * `validity-change { valid }`.
 *
 * Fields are the descendants with the form-field API (wact-form-field, wact-checkbox, ...).
 * Each field checks its own rules when it loses focus after a change; the form adds its
 * `validator` then, for the fields the user has touched. On submit every field is checked, the
 * form's rules run on all of them, and the first invalid field takes focus; when everything
 * passes the form fires `form-submit`. Once an error shows it updates as the user types and
 * clears when the value is valid. Disabled fields are skipped and left out of `values`, as
 * natively; read-only fields are not checked but are included.
 *
 * Enter in a single-line field submits. Submit stays enabled by default, so pressing it can
 * explain what is missing; with `submit-when="valid"` it is enabled only while `valid`, and
 * `submit-hint` is shown under it and joins its description. `error` shows in an alert
 * container above the buttons and clears on the next submit. While `busy`, submit shows the
 * button spinner, both buttons and every field are disabled, and the form is `aria-busy`.
 */
export class WACTForm extends HTMLElement {
  static readonly tagName = 'wact-form' as const;

  readonly root: ShadowRoot;
  /** Rules across fields. */
  validator: FormValidator | null = null;

  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;
  private _valid = true;
  /** True after the first submit: from then on the form's rules show on every field. */
  private _submitted = false;
  /** Fields the user has changed. */
  private readonly _touched = new WeakSet<Element>();
  /** Fields that showed an error just before the user's latest edit. */
  private readonly _hadError = new WeakSet<Element>();
  /** Fields whose shown error came from the form's validator. */
  private readonly _formErrors = new Set<FormControl>();
  /** Fields the form disabled while busy, to enable again afterwards. */
  private readonly _busyDisabled = new Set<FormControl>();
  private readonly _observer: MutationObserver;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));

    // A disabled wact-button can still see a click on its host; ignore it.
    const onClick = (id: 'submit' | 'cancel', action: () => void): void =>
      this.button(id).addEventListener('click', () => {
        if (!this.button(id).hasAttribute('disabled')) action();
      });
    onClick('submit', () => this.requestSubmit());
    onClick('cancel', () => this.cancel());
    // Capture: record a field's error before its own handlers update it.
    this.addEventListener('input', (e) => this.beforeEdit(e), true);
    this.addEventListener('keydown', (e) => this.beforeEdit(e), true);
    this.addEventListener('keydown', (e) => this.onKeyDown(e));
    this.addEventListener('field-change', (e) => this.onFieldChange(e));
    this.addEventListener('focusout', (e) => this.onFocusOut(e));
    this._observer = new MutationObserver(() => this.updateValidity());
  }

  static get observedAttributes(): string[] {
    return [
      'submit-label',
      'cancel-label',
      'busy',
      'submit-when',
      'submit-hint',
      'no-submit',
      'error',
    ];
  }

  get busy(): boolean {
    return this.hasAttribute('busy');
  }

  set busy(value: boolean) {
    this.toggleAttribute('busy', value);
  }

  /** The error shown above the buttons (set by the host when submitting failed). */
  get error(): string {
    return this.getAttribute('error') ?? '';
  }

  set error(value: string) {
    if (value) this.setAttribute('error', value);
    else this.removeAttribute('error');
  }

  /** True when every field passes its own rules and the form's `validator`. */
  get valid(): boolean {
    return this._valid;
  }

  /** The descendants with the form-field API, in document order. */
  get fields(): FormControl[] {
    return [...this.querySelectorAll('*')].filter(WACTForm.isControl);
  }

  /** `{ name: value }` from each named, enabled field; number fields give `valueAsNumber`. */
  get values(): FormValues {
    const values: FormValues = {};
    for (const field of this.fields) {
      if (!field.name || this.isSkipped(field)) continue;
      values[field.name] =
        field.type === 'number' && 'valueAsNumber' in field ? field.valueAsNumber : field.value;
    }
    return values;
  }

  /** Recomputes `valid` (e.g. after the host changed values from code); fires on change. */
  checkValidity(): boolean {
    this.updateValidity();
    return this._valid;
  }

  /** Submits as the submit button does: checks every field, then fires `form-submit`. */
  requestSubmit(): void {
    if (this.busy || this.hasAttribute('no-submit')) return;
    this.error = '';
    this._submitted = true;

    const fields = this.fields.filter((field) => !this.isSkipped(field) && !field.readOnly);
    for (const field of fields) field.reportValidity();
    this.applyFormRules(() => true);
    this.updateValidity();

    const invalid = fields.find((field) => field.error);
    if (invalid) {
      invalid.focus();
      return;
    }
    this.dispatchEvent(
      new CustomEvent<FormSubmitDetail>('form-submit', {
        detail: { values: this.values },
        bubbles: true,
        composed: false,
      }),
    );
  }

  private static isControl(el: Element): el is FormControl {
    const field = el as Partial<FormControl>;
    return (
      'error' in el &&
      typeof field.checkValidity === 'function' &&
      typeof field.reportValidity === 'function'
    );
  }

  private get submitWhenValid(): boolean {
    return this.getAttribute('submit-when') === 'valid';
  }

  private button(id: 'submit' | 'cancel'): WACTButton {
    return this.root.getElementById(id) as WACTButton;
  }

  /** Disabled fields are out of validation and values, unless the form disabled them. */
  private isSkipped(field: FormControl): boolean {
    return field.disabled && !this._busyDisabled.has(field);
  }

  /** The field an event came from: the innermost field of ours on its composed path. */
  private fieldOf(e: Event): FormControl | null {
    for (const node of e.composedPath()) {
      if (node === this) break;
      if (node instanceof Element && WACTForm.isControl(node) && this.contains(node)) return node;
    }
    return null;
  }

  private cancel(): void {
    if (this.busy) return;
    this.dispatchEvent(new CustomEvent('form-cancel', { bubbles: true, composed: false }));
  }

  /**
   * The form's rules. Messages update or clear on fields that already show one from the form;
   * a new message shows only where `show` allows it.
   */
  private applyFormRules(show: (control: FormControl) => boolean): void {
    const messages = this.validator?.(this.values) ?? {};
    for (const control of this.fields) {
      if (!control.name || this.isSkipped(control)) continue;
      const fromForm = this._formErrors.has(control);
      // The field's own rules come first; its own handlers show those.
      if (!control.checkValidity()) {
        this._formErrors.delete(control);
        continue;
      }
      const message = messages[control.name] || '';
      if (message && (fromForm || show(control))) {
        control.error = message;
        this._formErrors.add(control);
      } else if (!message && fromForm) {
        control.error = '';
        this._formErrors.delete(control);
      }
    }
  }

  private formRulesPass(): boolean {
    const messages = this.validator?.(this.values) ?? {};
    return Object.values(messages).every((message) => !message);
  }

  private updateValidity(): void {
    const valid =
      this.fields.every(
        (field) => this.isSkipped(field) || !!field.readOnly || field.checkValidity(),
      ) && this.formRulesPass();
    const changed = valid !== this._valid;
    this._valid = valid;
    this.syncSubmit();
    if (changed && this._initialized) {
      this.dispatchEvent(
        new CustomEvent<FormValidityChangeDetail>('validity-change', {
          detail: { valid },
          bubbles: true,
          composed: false,
        }),
      );
    }
  }

  private beforeEdit(e: Event): void {
    const field = this.fieldOf(e);
    if (!field) return;
    if (field.error) this._hadError.add(field);
    else this._hadError.delete(field);
  }

  private onFieldChange(e: Event): void {
    const field = this.fieldOf(e);
    if (field) this._touched.add(field);
    // Quiet while typing, except that a field whose error was showing gets the form's
    // message at once when that rule fails.
    const showing = field !== null && this._hadError.has(field);
    this.applyFormRules((control) => showing && control === field);
    this.updateValidity();
  }

  private onFocusOut(e: FocusEvent): void {
    const field = this.fieldOf(e);
    if (!field || !this._touched.has(field)) return;
    // After a submit every field's form rules show; before it, only on fields the user touched.
    this.applyFormRules((control) => this._submitted || this._touched.has(control));
    this.updateValidity();
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (e.key !== 'Enter' || e.defaultPrevented || e.isComposing) return;
    const origin = e.composedPath()[0];
    if (!(origin instanceof HTMLInputElement) || !SINGLE_LINE_TYPES.has(origin.type)) return;
    e.preventDefault();
    this.requestSubmit();
  }

  private syncLabels(): void {
    this.button('submit').textContent = this.getAttribute('submit-label') || DEFAULT_SUBMIT_LABEL;
    this.button('cancel').textContent = this.getAttribute('cancel-label') || DEFAULT_CANCEL_LABEL;
  }

  private syncError(): void {
    const error = this.root.getElementById('error') as HTMLElement;
    error.textContent = this.error;
    error.hidden = !this.error;
  }

  /** Submit: hidden with `no-submit`, disabled while busy or (opt-in) while invalid. */
  private syncSubmit(): void {
    const submit = this.button('submit');
    const hint = this.root.getElementById('hint') as HTMLElement;
    const noSubmit = this.hasAttribute('no-submit');
    const blocked = this.submitWhenValid && !this._valid;
    const hintText = blocked ? (this.getAttribute('submit-hint') ?? '') : '';
    submit.hidden = noSubmit;
    submit.toggleAttribute('disabled', this.busy || blocked);
    hint.textContent = hintText;
    hint.hidden = noSubmit || !hintText;
    if (hintText) submit.setAttribute('description', hintText);
    else submit.removeAttribute('description');
  }

  private syncBusy(): void {
    const busy = this.busy;
    (this.root.getElementById('form') as HTMLElement).setAttribute('aria-busy', String(busy));
    this.button('cancel').toggleAttribute('disabled', busy);
    if (busy) {
      for (const field of this.fields) {
        if (field.disabled) continue;
        field.disabled = true;
        this._busyDisabled.add(field);
      }
    } else {
      for (const field of this._busyDisabled) field.disabled = false;
      this._busyDisabled.clear();
    }
    // The spinner comes from wact-button's loading API when the element is upgraded.
    const submit = this.button('submit');
    if (typeof submit.startLoading === 'function') {
      if (busy) submit.startLoading();
      else submit.reset();
    }
    this.syncSubmit();
  }

  attributeChangedCallback(
    attribute: string,
    _previousValue: string | null,
    _newValue: string | null,
  ): void {
    if (!this.root || !this._initialized) return;
    switch (attribute.toLowerCase()) {
      case 'submit-label':
      case 'cancel-label':
        this.syncLabels();
        break;
      case 'busy':
        this.syncBusy();
        break;
      case 'error':
        this.syncError();
        break;
      default:
        this.syncSubmit();
    }
  }

  connectedCallback(): void {
    this._observer.observe(this, { childList: true, subtree: true });
    if (this._initialized) {
      this.updateValidity();
      return;
    }
    this._initialized = true;

    this.syncLabels();
    this.syncError();
    this.updateValidity();
    if (this.busy) this.syncBusy();

    if (!this._readyPromise) {
      this._readyPromise = new Promise((r) => (this._resolveReady = r));
    }
    this._resolveReady?.();
  }

  disconnectedCallback(): void {
    this._observer.disconnect();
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

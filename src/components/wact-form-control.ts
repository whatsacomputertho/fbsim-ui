import { WACTElement } from './wact-element.js';

/** Sets an ARIA state attribute to "true", or removes it. */
export function setAria(el: Element, name: string, on: boolean): void {
  if (on) el.setAttribute(name, 'true');
  else el.removeAttribute(name);
}

/**
 * The base of the form controls (`wact-form-field`, `wact-select`, `wact-checkbox`): a
 * form-associated element with the parts every control shares.
 *
 * - `error`, the message shown under the control (set by the host or by `reportValidity()`);
 * - `form`, `checkValidity()` and `reportValidity()`, from the control's `validationMessage`;
 * - `isDisabled`: its own `disabled`, or a disabled ancestor `<fieldset>`;
 * - `reportToForm()`, which gives the owning form the value and the validity.
 *
 * The shadow root delegates focus, so focusing the host focuses the control inside it.
 */
export abstract class WACTFormControl extends WACTElement {
  static readonly formAssociated = true;

  protected readonly _internals: ElementInternals | null;
  private _formDisabled = false;

  constructor(template: HTMLTemplateElement) {
    super(template, { delegatesFocus: true });
    this._internals = typeof this.attachInternals === 'function' ? this.attachInternals() : null;
  }

  /** The message for the current value, or an empty string when it is valid. */
  abstract get validationMessage(): string;

  abstract get disabled(): boolean;

  /** Applies the disabled, required and error states to the control inside. */
  protected abstract syncState(): void;

  /** The error message shown under the control (set by the host or by `reportValidity()`). */
  get error(): string {
    return this.getAttribute('error') ?? '';
  }

  set error(value: string) {
    if (value) this.setAttribute('error', value);
    else this.removeAttribute('error');
  }

  /** The owning form, when the browser supports form-associated custom elements. */
  get form(): HTMLFormElement | null {
    return this._internals?.form ?? null;
  }

  /** True when the current value passes every rule. */
  checkValidity(): boolean {
    return this.validationMessage === '';
  }

  /** Checks the value and shows the message under the control (or clears it). */
  reportValidity(): boolean {
    const message = this.validationMessage;
    this.error = message;
    return message === '';
  }

  /** A disabled ancestor `<fieldset>` disables the control too. */
  formDisabledCallback(disabled: boolean): void {
    this._formDisabled = disabled;
    this.syncState();
  }

  protected get isDisabled(): boolean {
    return this.disabled || this._formDisabled;
  }

  /**
   * Gives the owning form the value to submit (and the state to restore) and the validity:
   * `message` empty is valid; otherwise `flags` say why and `anchor` is where the browser
   * points when it reports the error.
   */
  protected reportToForm(
    value: string | null,
    state: string | null,
    message: string,
    flags: ValidityStateFlags,
    anchor: HTMLElement,
  ): void {
    if (!this._internals) return;
    if (state === null) this._internals.setFormValue(value);
    else this._internals.setFormValue(value, state);
    if (message) this._internals.setValidity(flags, message, anchor);
    else this._internals.setValidity({});
  }
}

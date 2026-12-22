import {
  COLOR_CSS,
  ELEVATION_CSS,
  LAYOUT_CSS,
  MOTION_CSS,
  SHAPE_CSS,
  SPACING_CSS,
  STATE_CSS,
  TYPEFACE_CSS,
} from '../styles/index.js';
import { WACTOption } from './wact-option.js';

const OPTION_SELECTOR = 'wact-option';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${ELEVATION_CSS}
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
      --wact-comp-select-gap:                    var(--wact-sys-spacing-xs);
      --wact-comp-select-trigger-height:         var(--wact-ref-layout-px-32);
      --wact-comp-select-trigger-padding:        var(--wact-sys-spacing-xs);
      --wact-comp-select-underline-width:        var(--wact-ref-layout-px-2);
      --wact-comp-select-chevron-size:           var(--wact-ref-layout-px-20);
      --wact-comp-select-listbox-offset:         var(--wact-sys-spacing-xs);
      --wact-comp-select-listbox-padding:        var(--wact-sys-spacing-xs);
      --wact-comp-select-listbox-max-height:     var(--wact-ref-layout-px-320);
      --wact-comp-select-listbox-layer:          var(--wact-sys-zindex-dropdown);

      /* Typeface */
      --wact-comp-select-label-size:             var(--wact-sys-typeface-body-small-size);
      --wact-comp-select-value-size:             var(--wact-sys-typeface-body-large-size);
      --wact-comp-select-help-size:              var(--wact-sys-typeface-body-small-size);
      --wact-comp-select-error-size:             var(--wact-sys-typeface-body-small-size);
      --wact-comp-select-empty-size:             var(--wact-sys-typeface-body-medium-size);

      /* Color palette */
      --wact-comp-select-label-color:            var(--wact-sys-color-on-surface-variant);
      --wact-comp-select-value-color:            var(--wact-sys-color-on-surface);
      --wact-comp-select-placeholder-color:      var(--wact-sys-color-on-surface-muted);
      --wact-comp-select-chevron-color:          var(--wact-sys-color-on-surface-variant);
      --wact-comp-select-help-color:             var(--wact-sys-color-on-surface-variant);
      --wact-comp-select-underline-color:        var(--wact-sys-color-on-surface-variant);
      --wact-comp-select-underline-hover:        var(--wact-sys-color-primary);
      --wact-comp-select-underline-focus:        var(--wact-sys-color-primary);
      --wact-comp-select-underline-disabled:     var(--wact-sys-color-outline);
      --wact-comp-select-error-color:            var(--wact-sys-color-error);
      --wact-comp-select-error-label-color:      var(--wact-sys-color-error);
      --wact-comp-select-error-container-color:  var(--wact-sys-color-error-container);
      --wact-comp-select-listbox-color:          var(--wact-sys-color-surface);
      --wact-comp-select-empty-color:            var(--wact-sys-color-on-surface-variant);

      /* Elevation */
      --wact-comp-select-listbox-elevation:      var(--wact-sys-elevation-level1);

      /* Shape */
      --wact-comp-select-listbox-shape:          var(--wact-sys-shape-corner-small);
      --wact-comp-select-error-shape:            var(--wact-sys-shape-corner-medium);

      /* Motion */
      --wact-comp-select-duration:               var(--wact-sys-motion-duration-short1);
      --wact-comp-select-easing:                 var(--wact-sys-motion-easing-standard);
    }

    :host([hidden]) {
      display: none;
    }

    #label-row {
      margin-bottom: var(--wact-comp-select-gap);
      line-height: var(--wact-sys-typeface-line-height-body);
    }

    #label {
      font-size: var(--wact-comp-select-label-size);
      color: var(--wact-comp-select-label-color);
      overflow-wrap: anywhere;
    }

    #anchor {
      position: relative;
    }

    /* The trigger looks like the form field's underlined input. */
    #trigger {
      display: flex;
      align-items: center;
      gap: var(--wact-comp-select-gap);
      box-sizing: border-box;
      height: var(--wact-comp-select-trigger-height);
      padding: 0 var(--wact-comp-select-trigger-padding);
      font-size: var(--wact-comp-select-value-size);
      color: var(--wact-comp-select-value-color);
      border-bottom: var(--wact-comp-select-underline-width) solid var(--wact-comp-select-underline-color);
      outline: none;
      cursor: pointer;
      transition: border-color var(--wact-comp-select-duration) var(--wact-comp-select-easing);
    }

    #value {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }

    #value.placeholder {
      color: var(--wact-comp-select-placeholder-color);
    }

    /* Without a visible label (a view picker), the value carries the weight. */
    :host([hide-label]) #value:not(.placeholder) {
      font-weight: var(--wact-sys-typeface-weight-bold);
    }

    #chevron {
      flex: none;
      display: inline-flex;
      color: var(--wact-comp-select-chevron-color);
      --wact-comp-icon-size: var(--wact-comp-select-chevron-size);
      transition: transform var(--wact-comp-select-duration) var(--wact-comp-select-easing);
    }

    :host([open]) #chevron {
      transform: rotate(180deg);
    }

    #trigger:not([aria-disabled="true"]):hover {
      border-bottom-color: var(--wact-comp-select-underline-hover);
    }

    /* Keyboard and pointer focus both show the primary underline, as on the form field. */
    #trigger:focus,
    :host([open]) #trigger {
      border-bottom-color: var(--wact-comp-select-underline-focus);
    }

    #trigger[aria-invalid="true"],
    #trigger[aria-invalid="true"]:hover,
    #trigger[aria-invalid="true"]:focus {
      border-bottom-color: var(--wact-comp-select-error-color);
    }

    #trigger[aria-disabled="true"] {
      cursor: not-allowed;
      border-bottom-style: dashed;
      border-bottom-color: var(--wact-comp-select-underline-disabled);
    }

    /*
     * Below the trigger and as wide as it. The list stays rendered while closed, hidden with
     * visibility (so its options are neither focusable nor read) and faded, as the menu is.
     */
    #listbox {
      /* Layout */
      position: absolute;
      top: calc(100% + var(--wact-comp-select-listbox-offset));
      left: 0;
      right: 0;
      z-index: var(--wact-comp-select-listbox-layer);
      box-sizing: border-box;
      max-height: var(--wact-comp-select-listbox-max-height);
      overflow-y: auto;
      padding: var(--wact-comp-select-listbox-padding);
      outline: none;

      /* Color palette */
      background-color: var(--wact-comp-select-listbox-color);

      /* Elevation */
      box-shadow: var(--wact-comp-select-listbox-elevation);

      /* Shape */
      border-radius: var(--wact-comp-select-listbox-shape);

      /* Motion */
      visibility: hidden;
      opacity: 0;
      transform: translateY(calc(-1 * var(--wact-comp-select-listbox-offset)));
      transition:
        opacity var(--wact-comp-select-duration) var(--wact-comp-select-easing),
        transform var(--wact-comp-select-duration) var(--wact-comp-select-easing),
        visibility 0s linear var(--wact-comp-select-duration);
    }

    #listbox.up {
      top: auto;
      bottom: calc(100% + var(--wact-comp-select-listbox-offset));
      transform: translateY(var(--wact-comp-select-listbox-offset));
    }

    :host([open]) #listbox {
      visibility: visible;
      opacity: 1;
      transform: none;
      transition:
        opacity var(--wact-comp-select-duration) var(--wact-comp-select-easing),
        transform var(--wact-comp-select-duration) var(--wact-comp-select-easing),
        visibility 0s;
    }

    /* Shown when there are no ordinary options; not selectable. */
    #empty {
      display: flex;
      align-items: center;
      box-sizing: border-box;
      min-height: var(--wact-sys-layout-min-target-size);
      padding: var(--wact-sys-spacing-xs) var(--wact-sys-spacing-md);
      font-size: var(--wact-comp-select-empty-size);
      line-height: var(--wact-sys-typeface-line-height-body);
      color: var(--wact-comp-select-empty-color);
    }

    #help {
      margin-top: var(--wact-comp-select-gap);
      font-size: var(--wact-comp-select-help-size);
      line-height: var(--wact-sys-typeface-line-height-body);
      color: var(--wact-comp-select-help-color);
    }

    #error {
      margin-top: var(--wact-comp-select-gap);
      padding: var(--wact-sys-spacing-xs) var(--wact-sys-spacing-sm);
      font-size: var(--wact-comp-select-error-size);
      line-height: var(--wact-sys-typeface-line-height-body);
      color: var(--wact-comp-select-error-label-color);
      background-color: var(--wact-comp-select-error-container-color);
      border-radius: var(--wact-comp-select-error-shape);
    }

    #field.disabled #label-row,
    #field.disabled #trigger,
    #field.disabled #help {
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
      <span id="label" part="label"><span id="label-text"></span><span
        id="required" part="required" aria-hidden="true" hidden></span></span>
    </div>
    <div id="anchor">
      <div id="trigger" part="trigger" role="combobox" tabindex="0" aria-haspopup="listbox"
        aria-expanded="false" aria-controls="listbox" aria-labelledby="label"
        aria-describedby="help error">
        <span id="value" part="value"></span>
        <span id="chevron" part="chevron" aria-hidden="true"><wact-icon icon="chevron-down"></wact-icon></span>
      </div>
      <div id="listbox" part="listbox" role="listbox" tabindex="-1" aria-labelledby="label">
        <div id="empty" part="empty" role="option" aria-disabled="true" hidden></div>
        <slot></slot>
      </div>
    </div>
    <div id="help" part="help" hidden></div>
    <div id="error" part="error" hidden></div>
  </div>
`;

export interface SelectChangeDetail {
  name: string;
  value: string;
}

export interface SelectActionDetail {
  value: string;
}

/** A rule `required` cannot express; returns a message when the value is invalid. */
export type SelectValidator = (value: string) => string | null | undefined;

/**
 * A dropdown written like `<select>`: `wact-option` children, optionally grouped by
 * `wact-optgroup`. It has the form-field look (label above, an underlined trigger, help text and
 * an inline error) and API (doc section 4.4).
 *
 * Attributes: `name`, `label`, `placeholder` (shown in muted text while nothing is selected),
 * `help`, `error`, `disabled`, `required`, `open`, `empty-label` (shown in the list when there
 * are no ordinary options) and `hide-label` (the label names the select but is not shown; the
 * value is bold). Property `validator` for rules `required` cannot express.
 *
 * Selection works as for `<select>`: `value` is the selected option's value, or "" when none is
 * selected; setting it selects the matching option. Without a placeholder the first enabled
 * option is selected when no option is. An unknown value selects nothing (with a placeholder) or
 * that first option. Changing `value` from code fires no events.
 *
 * Keyboard: on the trigger, Enter, Space, ↓ or ↑ open the list; a letter selects the next option
 * starting with it, without opening. In the list, focus starts on the selected option; ↑ / ↓ move
 * (without wrapping), Home / End jump, a letter jumps ahead, Enter or Space chooses and Escape
 * closes without a change; disabled options and group labels are skipped. Tab closes and moves
 * on. An outside click closes.
 *
 * Choosing an ordinary option changes the value and fires `field-change` and `change`
 * `{ name, value }`; choosing an `action` option fires `select-action { value }` and keeps the
 * value. Either way the list closes and focus returns to the trigger. All events bubble and are
 * not composed.
 *
 * Accessibility: the trigger is `role="combobox"` (`aria-haspopup="listbox"`,
 * `aria-expanded`), named by the label and described by the help and error; the list is
 * `role="listbox"` and focus moves onto its options, so each is announced with its state. The
 * error sets `aria-invalid`; `required` sets `aria-required`. A native `<select>` is not used
 * because its open list can only be restyled in Chromium.
 */
export class WACTSelect extends HTMLElement {
  static readonly tagName = 'wact-select' as const;
  static readonly formAssociated = true;

  readonly root: ShadowRoot;
  /** Validator for rules `required` cannot express. */
  validator: SelectValidator | null = null;

  private readonly _internals: ElementInternals | null;
  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;
  private _formDisabled = false;
  /** The value to go back to on form reset, taken once there are options. */
  private _defaultValue: string | null = null;
  /** True once the user has chosen an option, so leaving the select checks the rules. */
  private _dirty = false;
  private _current: Element | null = null;
  private readonly _observer = new MutationObserver((records) => this.onMutations(records));
  private readonly _onOutsidePointer = (e: PointerEvent): void => this.onOutsidePointer(e);

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open', delegatesFocus: true });
    this.root.append(template.content.cloneNode(true));
    this._internals = typeof this.attachInternals === 'function' ? this.attachInternals() : null;

    // On the host, so events from slotted options count wherever they are dispatched.
    this.addEventListener('click', (e) => this.onClick(e));
    this.addEventListener('keydown', (e) => this.onKeyDown(e));
    this.addEventListener('focusout', (e) => this.onFocusOut(e));
  }

  static get observedAttributes(): string[] {
    return [
      'name',
      'label',
      'placeholder',
      'help',
      'error',
      'disabled',
      'required',
      'open',
      'empty-label',
      'hide-label',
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

  get placeholder(): string {
    return this.getAttribute('placeholder') ?? '';
  }

  set placeholder(value: string) {
    if (value) this.setAttribute('placeholder', value);
    else this.removeAttribute('placeholder');
  }

  get emptyLabel(): string {
    return this.getAttribute('empty-label') ?? '';
  }

  set emptyLabel(value: string) {
    if (value) this.setAttribute('empty-label', value);
    else this.removeAttribute('empty-label');
  }

  get hideLabel(): boolean {
    return this.hasAttribute('hide-label');
  }

  set hideLabel(value: boolean) {
    this.toggleAttribute('hide-label', value);
  }

  get help(): string {
    return this.getAttribute('help') ?? '';
  }

  set help(value: string) {
    if (value) this.setAttribute('help', value);
    else this.removeAttribute('help');
  }

  /** The error message shown under the select (set by the host or by `reportValidity()`). */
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

  get required(): boolean {
    return this.hasAttribute('required');
  }

  set required(value: boolean) {
    this.toggleAttribute('required', value);
  }

  get open(): boolean {
    return this.hasAttribute('open');
  }

  set open(value: boolean) {
    this.toggleAttribute('open', value);
  }

  /** The selected option's value, or "" when none is selected. */
  get value(): string {
    return this._current ? WACTSelect.valueOf(this._current) : '';
  }

  set value(value: string) {
    const match = this.ordinaryOptions.find((option) => WACTSelect.valueOf(option) === value);
    this.select(match ?? null);
  }

  /** The selected option, or null. */
  get selectedOption(): WACTOption | null {
    return this._current as WACTOption | null;
  }

  /** This select's options, in order, including those in groups. */
  get options(): WACTOption[] {
    return Array.from(this.querySelectorAll<WACTOption>(OPTION_SELECTOR)).filter(
      (option) => option.closest('wact-select') === this,
    );
  }

  /** The owning form, when the browser supports form-associated custom elements. */
  get form(): HTMLFormElement | null {
    return this._internals?.form ?? null;
  }

  /** The message for the current value, or an empty string when it is valid. */
  get validationMessage(): string {
    if (this.required && this.value === '') {
      return this.label ? `Choose an option for "${this.label}".` : 'Choose an option.';
    }
    return this.validator?.(this.value) || '';
  }

  /** True when the current value passes `required` and the `validator`. */
  checkValidity(): boolean {
    return this.validationMessage === '';
  }

  /** Checks the value and shows the message under the select (or clears it). */
  reportValidity(): boolean {
    const message = this.validationMessage;
    this.error = message;
    return message === '';
  }

  /** Opens the list and focuses the selected option. */
  show(): void {
    if (!this.isDisabled) this.open = true;
  }

  /** Closes the list. With `returnFocus`, focus goes back to the trigger. */
  close(returnFocus = true): void {
    if (!this.open) return;
    this.open = false;
    if (returnFocus) this.trigger.focus();
  }

  private static valueOf(option: Element): string {
    return option.getAttribute('value') ?? WACTOption.labelOf(option);
  }

  private static isAction(option: Element): boolean {
    return option.hasAttribute('action');
  }

  private static isFocusable(option: Element): boolean {
    return !option.hasAttribute('disabled') && !(option as HTMLElement).hidden;
  }

  private el(id: string): HTMLElement {
    return this.root.getElementById(id) as HTMLElement;
  }

  private get trigger(): HTMLElement {
    return this.el('trigger');
  }

  private get isDisabled(): boolean {
    return this.disabled || this._formDisabled;
  }

  private get ordinaryOptions(): WACTOption[] {
    return this.options.filter((option) => !WACTSelect.isAction(option));
  }

  private get focusableOptions(): WACTOption[] {
    return this.options.filter(WACTSelect.isFocusable);
  }

  /** Makes `option` the only selected option (or selects none), then shows it. */
  private select(option: Element | null): void {
    for (const each of this.ordinaryOptions) each.toggleAttribute('selected', each === option);
    this.sync();
  }

  /**
   * An option that was just marked selected, or added already selected, becomes the selection,
   * as setting `option.selected` does natively; other changes only refresh it.
   */
  private onMutations(records: MutationRecord[]): void {
    let chosen: Element | null = null;
    for (const record of records) {
      if (record.type === 'attributes' && record.attributeName === 'selected') {
        const target = record.target as Element;
        if (target.hasAttribute('selected')) chosen = target;
      } else if (record.type === 'childList') {
        for (const node of record.addedNodes) {
          if (!(node instanceof Element)) continue;
          const added = [node, ...node.querySelectorAll(OPTION_SELECTOR)].filter(
            (each) => each.localName === OPTION_SELECTOR && each.hasAttribute('selected'),
          );
          if (added.length > 0) chosen = added[added.length - 1];
        }
      }
    }
    const ours = chosen !== null && (this.ordinaryOptions as Element[]).includes(chosen);
    if (ours && chosen !== this._current) this.select(chosen);
    else this.sync();
  }

  /**
   * Keeps exactly one ordinary option selected (the last one marked, as natively; or the first
   * enabled one when there is no placeholder), marks actions that need a separator, and shows
   * the selection.
   */
  private sync(): void {
    const options = this.options;
    const ordinary = options.filter((option) => !WACTSelect.isAction(option));
    let current: Element | null =
      [...ordinary].reverse().find((option) => option.hasAttribute('selected')) ?? null;
    if (!current && !this.placeholder) current = ordinary.find(WACTSelect.isFocusable) ?? null;
    // toggleAttribute leaves an unchanged attribute alone, so this does not wake the observer.
    for (const option of options) {
      option.toggleAttribute('selected', option === current);
    }
    this._current = current;
    if (this._defaultValue === null && ordinary.length > 0) this._defaultValue = this.value;

    const empty = this.el('empty');
    const showEmpty = ordinary.length === 0 && !!this.emptyLabel;
    empty.textContent = this.emptyLabel;
    empty.hidden = !showEmpty;

    // An action is set apart from whatever ordinary entry comes before it.
    let afterOrdinary = showEmpty;
    for (const option of options) {
      if (WACTSelect.isAction(option)) {
        option.toggleAttribute('separator', afterOrdinary);
        afterOrdinary = false;
      } else {
        option.toggleAttribute('separator', false);
        afterOrdinary = true;
      }
    }

    const value = this.el('value');
    value.textContent = current ? WACTOption.labelOf(current) : this.placeholder;
    value.classList.toggle('placeholder', !current);
    this.syncForm();
  }

  private syncText(id: 'label-text' | 'help' | 'error', text: string): void {
    const node = this.el(id);
    node.textContent = text;
    if (id !== 'label-text') node.hidden = !text;
  }

  private syncState(): void {
    const trigger = this.trigger;
    const disabled = this.isDisabled;
    if (disabled) {
      trigger.setAttribute('aria-disabled', 'true');
      trigger.removeAttribute('tabindex');
      this.close(false);
    } else {
      trigger.removeAttribute('aria-disabled');
      trigger.setAttribute('tabindex', '0');
    }
    this.el('field').classList.toggle('disabled', disabled);
    const marker = this.el('required');
    marker.hidden = !this.required;
    marker.textContent = this.required ? ' *' : '';
    if (this.required) trigger.setAttribute('aria-required', 'true');
    else trigger.removeAttribute('aria-required');
    if (this.error) trigger.setAttribute('aria-invalid', 'true');
    else trigger.removeAttribute('aria-invalid');
    this.el('label-row').classList.toggle('visually-hidden', this.hideLabel);
    this.syncForm();
  }

  private syncForm(): void {
    if (!this._internals) return;
    this._internals.setFormValue(this._current ? this.value : null);
    const message = this.validationMessage;
    if (message) {
      const flags =
        this.required && this.value === '' ? { valueMissing: true } : { customError: true };
      this._internals.setValidity(flags, message, this.trigger);
    } else {
      this._internals.setValidity({});
    }
  }

  private emitChange(): void {
    const detail = { name: this.name, value: this.value };
    for (const type of ['field-change', 'change']) {
      this.dispatchEvent(
        new CustomEvent<SelectChangeDetail>(type, {
          detail: { ...detail },
          bubbles: true,
          composed: false,
        }),
      );
    }
  }

  private onOpenChange(): void {
    this.trigger.setAttribute('aria-expanded', String(this.open));
    if (this.open) {
      this.place();
      document.addEventListener('pointerdown', this._onOutsidePointer, true);
      const focusable = this.focusableOptions;
      const current = this._current;
      const target = current && focusable.includes(current as WACTOption) ? current : focusable[0];
      // With nothing to focus, the list itself takes focus so Escape still closes it.
      ((target as HTMLElement | undefined) ?? this.el('listbox')).focus();
    } else {
      document.removeEventListener('pointerdown', this._onOutsidePointer, true);
    }
  }

  /** Flips the list above the trigger when there is no room below and more above. */
  private place(): void {
    const listbox = this.el('listbox');
    listbox.classList.remove('up');
    const anchor = this.trigger.getBoundingClientRect();
    const popup = listbox.getBoundingClientRect();
    const below = window.innerHeight - anchor.bottom;
    if (popup.height > below && anchor.top > below) listbox.classList.add('up');
  }

  /** The option of ours on an event's path, if any. */
  private optionOf(e: Event): WACTOption | null {
    for (const node of e.composedPath()) {
      if (node === this) break;
      if (node instanceof Element && node.localName === OPTION_SELECTOR) {
        return node.closest('wact-select') === this ? (node as WACTOption) : null;
      }
    }
    return null;
  }

  private onClick(e: MouseEvent): void {
    const path = e.composedPath();
    if (path.includes(this.el('label'))) {
      if (!this.isDisabled) this.trigger.focus();
      return;
    }
    if (path.includes(this.trigger)) {
      if (this.isDisabled) return;
      if (this.open) this.close();
      else this.show();
      return;
    }
    const option = this.optionOf(e);
    if (option && this.open) this.choose(option);
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (this.isDisabled || e.ctrlKey || e.metaKey) return;
    if (e.composedPath().includes(this.trigger)) {
      this.onTriggerKeyDown(e);
    } else if (this.open) {
      this.onListKeyDown(e);
    }
  }

  private onTriggerKeyDown(e: KeyboardEvent): void {
    switch (e.key) {
      case 'Enter':
      case ' ':
      case 'ArrowDown':
      case 'ArrowUp':
        e.preventDefault();
        if (this.open) this.onOpenChange();
        else this.show();
        return;
      default:
        if (e.altKey || !WACTSelect.isLetter(e.key)) return;
    }
    // A letter selects the next option starting with it, as a closed native select does.
    const choices = this.ordinaryOptions.filter(WACTSelect.isFocusable);
    const next = WACTSelect.matchLetter(
      choices,
      choices.indexOf(this._current as WACTOption),
      e.key,
    );
    if (!next) return;
    e.preventDefault();
    if (next !== this._current) this.change(next);
  }

  private onListKeyDown(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      e.preventDefault();
      // The list closes; an enclosing dialog stays open.
      e.stopPropagation();
      this.close();
      return;
    }
    if (e.key === 'Tab') {
      // Focus returns to the trigger and the Tab carries on from there.
      this.close();
      return;
    }
    if (e.altKey) return;
    const options = this.focusableOptions;
    const active = document.activeElement;
    const index = options.findIndex((option) => option === active);
    let next: WACTOption | undefined;
    switch (e.key) {
      case 'Enter':
      case ' ': {
        e.preventDefault();
        if (index >= 0) this.choose(options[index]);
        return;
      }
      case 'ArrowDown':
        next = options[index < 0 ? 0 : Math.min(index + 1, options.length - 1)];
        break;
      case 'ArrowUp':
        next = options[index < 0 ? options.length - 1 : Math.max(index - 1, 0)];
        break;
      case 'Home':
        next = options[0];
        break;
      case 'End':
        next = options[options.length - 1];
        break;
      default:
        if (WACTSelect.isLetter(e.key)) next = WACTSelect.matchLetter(options, index, e.key);
        if (!next) return;
    }
    e.preventDefault();
    next?.focus();
  }

  private static isLetter(key: string): boolean {
    return key.length === 1 && key.trim() !== '';
  }

  /** The next option after `index` whose label starts with `letter`, wrapping around. */
  private static matchLetter(
    options: WACTOption[],
    index: number,
    letter: string,
  ): WACTOption | undefined {
    const wanted = letter.toLocaleLowerCase();
    for (let step = 1; step <= options.length; step++) {
      const option = options[(index + step + options.length) % options.length];
      if (WACTOption.labelOf(option).toLocaleLowerCase().startsWith(wanted)) return option;
    }
    return undefined;
  }

  private choose(option: WACTOption): void {
    if (!WACTSelect.isFocusable(option)) return;
    this.close();
    if (WACTSelect.isAction(option)) {
      this.dispatchEvent(
        new CustomEvent<SelectActionDetail>('select-action', {
          detail: { value: WACTSelect.valueOf(option) },
          bubbles: true,
          composed: false,
        }),
      );
      return;
    }
    if (option !== this._current) this.change(option);
  }

  /** A change made by the user: select, update a shown error, and tell listeners. */
  private change(option: WACTOption): void {
    this._dirty = true;
    this.select(option);
    if (this.error) this.reportValidity();
    this.emitChange();
  }

  /** Leaving the select (not moving within it) closes the list and checks a changed value. */
  private onFocusOut(e: FocusEvent): void {
    const next = e.relatedTarget as Node | null;
    if (next && (next === this || this.contains(next) || this.root.contains(next))) return;
    this.close(false);
    if (this._dirty) this.reportValidity();
  }

  private onOutsidePointer(e: PointerEvent): void {
    if (e.composedPath().includes(this)) return;
    const active = document.activeElement;
    // Focus in the shadow tree (the list itself) shows as the host.
    const hadFocus = !!active && (active === this || this.contains(active));
    this.close(false);
    if (!hadFocus) return;
    // Return focus to the trigger only if the click did not focus something else.
    setTimeout(() => {
      const now = document.activeElement;
      if (!now || now === document.body || this.contains(now)) this.trigger.focus();
    }, 0);
  }

  attributeChangedCallback(
    attribute: string,
    previousValue: string | null,
    newValue: string | null,
  ): void {
    if (!this.root) return;
    switch (attribute) {
      case 'label':
        this.syncText('label-text', this.label);
        this.syncForm();
        break;
      case 'help':
        this.syncText('help', this.help);
        break;
      case 'error':
        this.syncText('error', this.error);
        this.syncState();
        break;
      case 'placeholder':
      case 'empty-label':
        this.sync();
        break;
      case 'open':
        if (!this.isConnected || (previousValue === null) === (newValue === null)) return;
        if (this.open && this.isDisabled) {
          this.open = false;
          return;
        }
        this.onOpenChange();
        break;
      case 'name':
        break;
      default:
        this.syncState();
    }
  }

  connectedCallback(): void {
    this._observer.observe(this, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['selected', 'disabled', 'action', 'value', 'hidden'],
    });
    if (!this._initialized) {
      this._initialized = true;
      this.syncText('label-text', this.label);
      this.syncText('help', this.help);
      this.syncText('error', this.error);
    }
    this.sync();
    this.syncState();
    if (this.open) this.onOpenChange();

    if (!this._readyPromise) {
      this._readyPromise = new Promise((r) => (this._resolveReady = r));
    }
    this._resolveReady?.();
  }

  disconnectedCallback(): void {
    this._observer.disconnect();
    document.removeEventListener('pointerdown', this._onOutsidePointer, true);
  }

  /** Form reset: back to the value the select started with, and no error. */
  formResetCallback(): void {
    this._dirty = false;
    this.value = this._defaultValue ?? '';
    this.error = '';
  }

  /** A disabled ancestor `<fieldset>` disables the select too. */
  formDisabledCallback(disabled: boolean): void {
    this._formDisabled = disabled;
    this.syncState();
  }

  /** Restores the value the browser saved (back/forward navigation). */
  formStateRestoreCallback(state: string | File | FormData | null): void {
    this.value = typeof state === 'string' ? state : '';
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

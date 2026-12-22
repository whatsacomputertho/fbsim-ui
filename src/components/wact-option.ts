import {
  COLOR_CSS,
  LAYOUT_CSS,
  MOTION_CSS,
  SHAPE_CSS,
  SPACING_CSS,
  TYPEFACE_CSS,
} from '../styles/index.js';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${LAYOUT_CSS}
    ${MOTION_CSS}
    ${SHAPE_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}

    :host {
      /* Layout */
      display: block;
      outline: none;
      font-family: var(--wact-sys-typeface-font-family);
      line-height: var(--wact-sys-typeface-line-height-body);
      --wact-comp-option-padding-block:          var(--wact-sys-spacing-xs);
      --wact-comp-option-padding-inline:         var(--wact-sys-spacing-md);
      --wact-comp-option-gap:                    var(--wact-sys-spacing-sm);
      --wact-comp-option-target-size:            var(--wact-sys-layout-min-target-size);
      --wact-comp-option-check-size:             var(--wact-ref-layout-px-16);
      --wact-comp-option-focus-width:            var(--wact-ref-layout-px-2);
      --wact-comp-option-focus-offset:           var(--wact-ref-layout-px-1);
      --wact-comp-option-separator-width:        var(--wact-ref-layout-px-1);
      --wact-comp-option-separator-gap:          var(--wact-sys-spacing-xs);

      /* Typeface */
      --wact-comp-option-label-size:             var(--wact-sys-typeface-body-medium-size);

      /* Color palette */
      --wact-comp-option-container-color:        transparent;
      --wact-comp-option-container-color-hover:  var(--wact-sys-color-surface-container-hover);
      --wact-comp-option-container-color-active: var(--wact-sys-color-surface-container-pressed);
      --wact-comp-option-label-color:            var(--wact-sys-color-on-surface);
      --wact-comp-option-action-label-color:     var(--wact-sys-color-on-surface-variant);
      --wact-comp-option-disabled-label-color:   var(--wact-sys-color-on-surface-muted);
      --wact-comp-option-focus-color:            var(--wact-sys-color-primary);
      --wact-comp-option-separator-color:        var(--wact-sys-color-outline);

      /* Shape */
      --wact-comp-option-container-shape:        var(--wact-sys-shape-corner-extra-small);

      /* Motion */
      --wact-comp-option-duration:               var(--wact-sys-motion-duration-short1);
      --wact-comp-option-easing:                 var(--wact-sys-motion-easing-standard);
    }

    :host([hidden]) {
      display: none;
    }

    /* Set by the select on an action that follows ordinary options. */
    :host([separator]) {
      margin-top: var(--wact-comp-option-separator-gap);
      padding-top: var(--wact-comp-option-separator-gap);
      border-top: var(--wact-comp-option-separator-width) solid var(--wact-comp-option-separator-color);
    }

    #option {
      /* Layout */
      display: flex;
      align-items: center;
      gap: var(--wact-comp-option-gap);
      box-sizing: border-box;
      min-height: var(--wact-comp-option-target-size);
      padding: var(--wact-comp-option-padding-block) var(--wact-comp-option-padding-inline);
      cursor: pointer;

      /* Typeface: long labels wrap and the row grows, rather than truncating */
      font-size: var(--wact-comp-option-label-size);
      overflow-wrap: anywhere;

      /* Color palette */
      background-color: var(--wact-comp-option-container-color);
      color: var(--wact-comp-option-label-color);

      /* Shape */
      border-radius: var(--wact-comp-option-container-shape);

      /* Motion */
      transition: background-color var(--wact-comp-option-duration) var(--wact-comp-option-easing);
    }

    #label {
      flex: 1;
      min-width: 0;
    }

    /* The check keeps its space when hidden, so every label starts at the same place. */
    #check {
      flex: none;
      display: inline-flex;
      visibility: hidden;
      --wact-comp-icon-size: var(--wact-comp-option-check-size);
    }

    :host([selected]:not([action])) #label {
      font-weight: var(--wact-sys-typeface-weight-bold);
    }

    :host([selected]:not([action])) #check {
      visibility: visible;
    }

    :host([action]) #option {
      font-weight: var(--wact-sys-typeface-weight-bold);
      color: var(--wact-comp-option-action-label-color);
    }

    /* Hover highlights without moving focus; the focused option is highlighted too. */
    :host(:not([disabled]):hover) #option,
    :host(:not([disabled]):focus) #option {
      background-color: var(--wact-comp-option-container-color-hover);
    }

    :host(:not([disabled]):active) #option {
      background-color: var(--wact-comp-option-container-color-active);
    }

    :host(:focus-visible) #option {
      outline: var(--wact-comp-option-focus-width) solid var(--wact-comp-option-focus-color);
      outline-offset: var(--wact-comp-option-focus-offset);
    }

    :host([disabled]) #option {
      color: var(--wact-comp-option-disabled-label-color);
      cursor: not-allowed;
    }
  </style>
  <div id="option" part="option">
    <span id="label" part="label"><slot></slot></span>
    <span id="check" part="check" aria-hidden="true"><wact-icon icon="check"></wact-icon></span>
  </div>
`;

/**
 * One choice of a `wact-select`, written like `<option>`. The host is the `role="option"`
 * element and takes focus itself (`tabindex="-1"`); the select moves focus between options,
 * skips disabled ones and handles choosing, so the option fires no events of its own.
 *
 * Attributes:
 * - `value`: what the select's `value` becomes; defaults to the text, as for `<option>`.
 * - `selected`: the chosen option (bold, with a check, `aria-selected="true"`). The select keeps
 *   it on exactly one ordinary option.
 * - `disabled`: shown dimmed (`aria-disabled`) and skipped by the arrow keys; cannot be chosen.
 * - `action`: an entry such as "+ Add Conference" that fires the select's `select-action`
 *   instead of becoming its value. Bold and muted; never selected.
 * - `separator`: set by the select on an action that follows ordinary options.
 *
 * Slot: default (the label; it wraps rather than truncating).
 */
export class WACTOption extends HTMLElement {
  static readonly tagName = 'wact-option' as const;

  readonly root: ShadowRoot;

  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));
  }

  static get observedAttributes(): string[] {
    return ['selected', 'disabled', 'action'];
  }

  /** The text, with runs of white space collapsed. */
  get label(): string {
    return WACTOption.labelOf(this);
  }

  get value(): string {
    return this.getAttribute('value') ?? this.label;
  }

  set value(value: string) {
    this.setAttribute('value', value);
  }

  get selected(): boolean {
    return this.hasAttribute('selected');
  }

  set selected(value: boolean) {
    this.toggleAttribute('selected', value);
  }

  get disabled(): boolean {
    return this.hasAttribute('disabled');
  }

  set disabled(value: boolean) {
    this.toggleAttribute('disabled', value);
  }

  get action(): boolean {
    return this.hasAttribute('action');
  }

  set action(value: boolean) {
    this.toggleAttribute('action', value);
  }

  /** An option's text, also before it is upgraded. */
  static labelOf(option: Element): string {
    return (option.textContent ?? '').replace(/\s+/g, ' ').trim();
  }

  private syncState(): void {
    if (this.action) this.removeAttribute('aria-selected');
    else this.setAttribute('aria-selected', String(this.selected));
    if (this.disabled) this.setAttribute('aria-disabled', 'true');
    else this.removeAttribute('aria-disabled');
  }

  attributeChangedCallback(
    _attribute: string,
    _previousValue: string | null,
    _newValue: string | null,
  ): void {
    if (!this.root) return;
    this.syncState();
  }

  connectedCallback(): void {
    if (!this.hasAttribute('role')) this.setAttribute('role', 'option');
    if (!this.hasAttribute('tabindex')) this.setAttribute('tabindex', '-1');
    this.syncState();
    if (this._initialized) return;
    this._initialized = true;

    if (!this._readyPromise) {
      this._readyPromise = new Promise((r) => (this._resolveReady = r));
    }
    this._resolveReady?.();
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

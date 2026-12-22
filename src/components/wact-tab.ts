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
      min-width: 0;
      outline: none;
      font-family: var(--wact-sys-typeface-font-family);
      line-height: var(--wact-sys-typeface-line-height-body);
      --wact-comp-tab-padding-block:          var(--wact-sys-spacing-xs);
      --wact-comp-tab-padding-inline:         var(--wact-sys-spacing-md);
      --wact-comp-tab-target-size:            var(--wact-sys-layout-min-target-size);
      --wact-comp-tab-focus-width:            var(--wact-ref-layout-px-2);
      --wact-comp-tab-focus-offset:           var(--wact-ref-layout-px-1);
      --wact-comp-tab-underline-offset:       var(--wact-ref-layout-px-2);

      /* Typeface */
      --wact-comp-tab-label-size:             var(--wact-sys-typeface-body-medium-size);

      /* Color palette */
      --wact-comp-tab-container-color:        transparent;
      --wact-comp-tab-label-color:            var(--wact-sys-color-on-surface-variant);
      --wact-comp-tab-label-color-hover:      var(--wact-sys-color-on-surface);
      --wact-comp-tab-selected-container-color: var(--wact-sys-color-primary);
      --wact-comp-tab-on-selected-color:      var(--wact-sys-color-on-primary);
      --wact-comp-tab-focus-color:            var(--wact-sys-color-primary);

      /* Shape */
      --wact-comp-tab-container-shape:        var(--wact-sys-shape-corner-extra-small);

      /* Motion */
      --wact-comp-tab-duration:               var(--wact-sys-motion-duration-short2);
      --wact-comp-tab-easing:                 var(--wact-sys-motion-easing-standard);
    }

    :host([hidden]) {
      display: none;
    }

    #tab {
      /* Layout */
      display: flex;
      align-items: center;
      justify-content: center;
      box-sizing: border-box;
      height: 100%;
      min-height: var(--wact-comp-tab-target-size);
      padding: var(--wact-comp-tab-padding-block) var(--wact-comp-tab-padding-inline);
      cursor: pointer;

      /* Typeface: long labels wrap and the bar grows, rather than truncating */
      font-size: var(--wact-comp-tab-label-size);
      text-align: center;
      overflow-wrap: anywhere;
      text-underline-offset: var(--wact-comp-tab-underline-offset);

      /* Color palette */
      background-color: var(--wact-comp-tab-container-color);
      color: var(--wact-comp-tab-label-color);

      /* Shape */
      border-radius: var(--wact-comp-tab-container-shape);

      /* Motion: selection fades between tabs rather than jumping */
      transition:
        background-color var(--wact-comp-tab-duration) var(--wact-comp-tab-easing),
        color var(--wact-comp-tab-duration) var(--wact-comp-tab-easing);
    }

    /*
     * The label reserves the width of its bold form (a hidden bold copy of the text under it),
     * so selecting a tab never changes the width of the bar.
     */
    #label {
      display: inline-flex;
      flex-direction: column;
      align-items: center;
    }

    #label::after {
      content: attr(data-text);
      height: 0;
      overflow: hidden;
      visibility: hidden;
      font-weight: var(--wact-sys-typeface-weight-bold);
      user-select: none;
      pointer-events: none;
    }

    :host(:not([selected]):hover) #tab {
      color: var(--wact-comp-tab-label-color-hover);
      text-decoration: underline;
    }

    :host([selected]) #tab {
      background-color: var(--wact-comp-tab-selected-container-color);
      color: var(--wact-comp-tab-on-selected-color);
      font-weight: var(--wact-sys-typeface-weight-bold);
      cursor: default;
    }

    :host(:focus-visible) #tab {
      outline: var(--wact-comp-tab-focus-width) solid var(--wact-comp-tab-focus-color);
      outline-offset: var(--wact-comp-tab-focus-offset);
    }

    /* Forced colours drop the fill, so the selected tab keeps a system highlight. */
    @media (forced-colors: active) {
      :host([selected]) #tab {
        forced-color-adjust: none;
        background-color: Highlight;
        color: HighlightText;
      }
    }
  </style>
  <div id="tab" part="tab"><span id="label" part="label"><slot></slot></span></div>
`;

let nextId = 0;

/**
 * One tab of a `wact-tabs` bar. The host is the `role="tab"` element and takes focus itself;
 * the bar sets `selected`, `aria-selected` and `tabindex`, moves focus and handles choosing, so
 * the tab fires no events of its own.
 *
 * Attributes:
 * - `value`: what the bar's `selected` becomes; defaults to the text, as for `<option>`.
 * - `controls`: the `id` of the panel this tab shows (`aria-controls`). Several tabs may show
 *   the same panel, for a view that redraws one panel per tab.
 * - `selected`: set by the bar on the selected tab (filled, bold, `aria-selected="true"`).
 *
 * The tab gets an `id` when it has none, so its panel can be named by it.
 *
 * Slot: default (the label; it wraps rather than truncating).
 */
export class WACTTab extends HTMLElement {
  static readonly tagName = 'wact-tab' as const;

  readonly root: ShadowRoot;

  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;
  private readonly _textObserver = new MutationObserver(() => this.syncLabel());

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));
  }

  static get observedAttributes(): string[] {
    return ['selected', 'controls'];
  }

  /** The text, with runs of white space collapsed. */
  get label(): string {
    return WACTTab.labelOf(this);
  }

  get value(): string {
    return this.getAttribute('value') ?? this.label;
  }

  set value(value: string) {
    this.setAttribute('value', value);
  }

  get controls(): string {
    return this.getAttribute('controls') ?? '';
  }

  set controls(value: string) {
    if (value) this.setAttribute('controls', value);
    else this.removeAttribute('controls');
  }

  get selected(): boolean {
    return this.hasAttribute('selected');
  }

  set selected(value: boolean) {
    this.toggleAttribute('selected', value);
  }

  /** A tab's text, also before it is upgraded. */
  static labelOf(tab: Element): string {
    return (tab.textContent ?? '').replace(/\s+/g, ' ').trim();
  }

  /** A tab's value, also before it is upgraded. */
  static valueOf(tab: Element): string {
    return tab.getAttribute('value') ?? WACTTab.labelOf(tab);
  }

  /** Gives a tab an `id` when it has none, also before it is upgraded. */
  static ensureId(tab: Element): void {
    if (!tab.id) tab.id = `wact-tab-${++nextId}`;
  }

  private syncState(): void {
    this.setAttribute('aria-selected', String(this.selected));
    if (this.controls) this.setAttribute('aria-controls', this.controls);
    else this.removeAttribute('aria-controls');
  }

  private syncLabel(): void {
    this.root.getElementById('label')?.setAttribute('data-text', this.label);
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
    if (!this.hasAttribute('role')) this.setAttribute('role', 'tab');
    if (!this.hasAttribute('tabindex')) this.setAttribute('tabindex', '-1');
    WACTTab.ensureId(this);
    this.syncState();
    this.syncLabel();
    this._textObserver.observe(this, { childList: true, characterData: true, subtree: true });
    if (this._initialized) return;
    this._initialized = true;

    if (!this._readyPromise) {
      this._readyPromise = new Promise((r) => (this._resolveReady = r));
    }
    this._resolveReady?.();
  }

  disconnectedCallback(): void {
    this._textObserver.disconnect();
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

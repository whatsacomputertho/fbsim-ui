import {
  COLOR_CSS,
  LAYOUT_CSS,
  MOTION_CSS,
  SHAPE_CSS,
  SPACING_CSS,
  STATE_CSS,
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
    ${STATE_CSS}
    ${TYPEFACE_CSS}

    :host {
      /* Layout */
      display: block;
      font-family: var(--wact-sys-typeface-font-family);
      line-height: var(--wact-sys-typeface-line-height-body);
      --wact-comp-list-item-padding-block:          var(--wact-sys-spacing-sm);
      --wact-comp-list-item-padding-inline:         var(--wact-sys-spacing-md);
      --wact-comp-list-item-gap:                    var(--wact-sys-spacing-md);
      --wact-comp-list-item-leading-gap:            var(--wact-sys-spacing-sm);
      --wact-comp-list-item-leading-min-width:      var(--wact-ref-layout-px-20);
      --wact-comp-list-item-image-size:             var(--wact-ref-layout-px-24);
      --wact-comp-list-item-target-size:            var(--wact-sys-layout-min-target-size);
      --wact-comp-list-item-chevron-size:           var(--wact-ref-layout-px-20);
      --wact-comp-list-item-focus-width:            var(--wact-ref-layout-px-2);

      /* Typeface */
      --wact-comp-list-item-title-size:             var(--wact-sys-typeface-body-large-size);
      --wact-comp-list-item-leading-size:           var(--wact-sys-typeface-body-medium-size);
      --wact-comp-list-item-supporting-size:        var(--wact-sys-typeface-body-small-size);
      --wact-comp-list-item-trailing-size:          var(--wact-sys-typeface-body-small-size);

      /* Color palette */
      --wact-comp-list-item-container-color:        transparent;
      --wact-comp-list-item-container-color-hover:  var(--wact-sys-color-surface-container-hover);
      --wact-comp-list-item-container-color-active: var(--wact-sys-color-surface-container-pressed);
      --wact-comp-list-item-title-color:            var(--wact-sys-color-on-surface);
      --wact-comp-list-item-supporting-color:       var(--wact-sys-color-on-surface-variant);
      --wact-comp-list-item-trailing-color:         var(--wact-sys-color-on-surface-variant);
      --wact-comp-list-item-chevron-color:          var(--wact-sys-color-on-surface-muted);
      --wact-comp-list-item-muted-label-color:      var(--wact-sys-color-on-surface-variant);
      --wact-comp-list-item-disabled-label-color:   var(--wact-sys-color-on-surface-muted);
      --wact-comp-list-item-focus-color:            var(--wact-sys-color-primary);

      /* Shape */
      --wact-comp-list-item-image-shape:            var(--wact-sys-shape-corner-extra-small);

      /* Motion */
      --wact-comp-list-item-duration:               var(--wact-sys-motion-duration-short1);
      --wact-comp-list-item-easing:                 var(--wact-sys-motion-easing-standard);
    }

    :host([hidden]) {
      display: none;
    }

    #row {
      /* Layout */
      display: flex;
      align-items: center;
      gap: var(--wact-comp-list-item-gap);
      box-sizing: border-box;
      padding: var(--wact-comp-list-item-padding-block) var(--wact-comp-list-item-padding-inline);

      /* Color palette */
      background-color: var(--wact-comp-list-item-container-color);
      color: var(--wact-comp-list-item-title-color);

      /* Shape: the host's corners, which a list sets on its first and last rows */
      border-radius: inherit;

      /* Motion */
      transition: background-color var(--wact-comp-list-item-duration) var(--wact-comp-list-item-easing);
    }

    /* An interactive row is a whole target, so it meets the minimum target size. */
    #row[role] {
      min-height: var(--wact-comp-list-item-target-size);
    }

    #row.enabled {
      cursor: pointer;
    }

    #row.enabled:hover {
      background-color: var(--wact-comp-list-item-container-color-hover);
    }

    #row.enabled:active,
    #row.enabled.pressed {
      background-color: var(--wact-comp-list-item-container-color-active);
    }

    #row[aria-disabled="true"] {
      cursor: not-allowed;
    }

    /* Inset, so the ring stays inside the list's bounds and is not clipped by it. */
    #row:focus-visible {
      outline: var(--wact-comp-list-item-focus-width) solid var(--wact-comp-list-item-focus-color);
      outline-offset: calc(-1 * var(--wact-comp-list-item-focus-width));
    }

    /*
     * Muted: lower emphasis for an item that is still available. Secondary text, but unlike
     * disabled it keeps hover, pressed and the pointer cursor.
     */
    #row.muted {
      --wact-comp-list-item-title-color:            var(--wact-comp-list-item-muted-label-color);
    }

    #row.disabled {
      --wact-comp-list-item-title-color:            var(--wact-comp-list-item-disabled-label-color);
      --wact-comp-list-item-supporting-color:       var(--wact-comp-list-item-disabled-label-color);
      --wact-comp-list-item-trailing-color:         var(--wact-comp-list-item-disabled-label-color);
    }

    #leading {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      gap: var(--wact-comp-list-item-leading-gap);
      font-size: var(--wact-comp-list-item-leading-size);
      font-weight: var(--wact-sys-typeface-weight-bold);
      font-variant-numeric: tabular-nums;
      color: var(--wact-comp-list-item-title-color);
    }

    /* Text in the leading slot (a rank) takes a fixed column, so titles line up across rows. */
    #leading ::slotted(:not(img)) {
      min-width: var(--wact-comp-list-item-leading-min-width);
    }

    #leading ::slotted(img) {
      display: block;
      width: var(--wact-comp-list-item-image-size);
      height: var(--wact-comp-list-item-image-size);
      object-fit: contain;
      border-radius: var(--wact-comp-list-item-image-shape);
    }

    #body {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    #title,
    #supporting {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    #title {
      font-size: var(--wact-comp-list-item-title-size);
      font-weight: var(--wact-sys-typeface-weight-bold);
      color: var(--wact-comp-list-item-title-color);
    }

    #supporting {
      font-size: var(--wact-comp-list-item-supporting-size);
      color: var(--wact-comp-list-item-supporting-color);
    }

    #trailing {
      flex-shrink: 0;
      font-size: var(--wact-comp-list-item-trailing-size);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      color: var(--wact-comp-list-item-trailing-color);
    }

    #chevron {
      flex-shrink: 0;
      display: flex;
      color: var(--wact-comp-list-item-chevron-color);
      --wact-comp-icon-size: var(--wact-comp-list-item-chevron-size);
    }

    #row.muted #chevron,
    #row.disabled #chevron {
      opacity: var(--wact-sys-state-layer-opacity-inactive);
    }

    [hidden] {
      display: none !important;
    }
  </style>
  <div id="row" part="row">
    <span id="leading" part="leading" hidden><slot name="leading"></slot></span>
    <span id="body">
      <span id="title" part="title"><slot></slot></span>
      <span id="supporting" part="supporting" hidden><slot name="supporting"></slot></span>
    </span>
    <span id="trailing" part="trailing" hidden><slot name="trailing"></slot></span>
    <span id="chevron" aria-hidden="true" hidden><wact-icon icon="arrow-right"></wact-icon></span>
  </div>
`;

/**
 * One row of a list: `leading` (a rank, a logo), a title, a `supporting` line, `trailing`
 * (a record, a status) and an optional chevron. The host is `role="listitem"`; the list that
 * contains it owns `role="list"`, the dividers and arrow-key focus movement.
 *
 * Attributes:
 * - `interactive`: the whole row is one target. `interactive="link"` gives `role="link"`
 *   (it navigates; Enter activates); any other value gives `role="button"` (Enter or Space).
 * - `chevron`: trailing arrow on an interactive row.
 * - `muted`: lower emphasis for an item that is still available. Secondary title text; it
 *   still hovers and activates. Pair it with text that says why (e.g. "Eliminated").
 * - `disabled`: `aria-disabled`, not focusable, no hover, and no `item-activate`.
 *
 * Slots: `leading`, default (the title), `supporting`, `trailing`. The title and supporting
 * line truncate with an ellipsis and show their full text as a tooltip; the trailing content
 * never shrinks. Decorative logos in `leading` should have `alt=""`. No buttons or links
 * inside an interactive row.
 *
 * Event (bubbles, not composed): `item-activate`.
 */
export class WACTListItem extends HTMLElement {
  static readonly tagName = 'wact-list-item' as const;

  readonly root: ShadowRoot;

  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;
  private _tabStop = true;
  private _resizeObserver: ResizeObserver | null = null;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));

    const row = this.el('row');
    // On the host, so clicks on slotted content count wherever the events are dispatched.
    this.addEventListener('click', () => this.activate());
    row.addEventListener('keydown', (e) => this.onKeyDown(e));
    row.addEventListener('keyup', (e) => this.onKeyUp(e));
    row.addEventListener('focusout', () => this.setPressed(false));
    for (const slot of this.root.querySelectorAll('slot')) {
      slot.addEventListener('slotchange', () => this.syncSlots());
    }
    if (typeof ResizeObserver === 'function') {
      this._resizeObserver = new ResizeObserver(() => this.syncTooltips());
      this._resizeObserver.observe(this.el('title'));
      this._resizeObserver.observe(this.el('supporting'));
    }
  }

  static get observedAttributes(): string[] {
    return ['interactive', 'chevron', 'muted', 'disabled'];
  }

  get interactive(): boolean {
    return this.hasAttribute('interactive');
  }

  set interactive(value: boolean) {
    this.toggleAttribute('interactive', value);
  }

  get chevron(): boolean {
    return this.hasAttribute('chevron');
  }

  set chevron(value: boolean) {
    this.toggleAttribute('chevron', value);
  }

  /** Lower emphasis for an item that is still available, such as an eliminated team. */
  get muted(): boolean {
    return this.hasAttribute('muted');
  }

  set muted(value: boolean) {
    this.toggleAttribute('muted', value);
  }

  get disabled(): boolean {
    return this.hasAttribute('disabled');
  }

  set disabled(value: boolean) {
    this.toggleAttribute('disabled', value);
  }

  /** True when activating the row fires `item-activate`. A list skips the others. */
  get enabled(): boolean {
    return this.interactive && !this.disabled;
  }

  /**
   * Whether the row is in the Tab order (default true). A list with roving focus clears it on
   * every item but the one Tab should enter on; the row can still be focused with `focus()`.
   */
  get tabStop(): boolean {
    return this._tabStop;
  }

  set tabStop(value: boolean) {
    this._tabStop = value;
    this.render();
  }

  /** Focuses the row when it is interactive and enabled. */
  override focus(options?: FocusOptions): void {
    if (this.enabled) this.el('row').focus(options);
  }

  private el<T extends HTMLElement = HTMLElement>(id: string): T {
    return this.root.getElementById(id) as T;
  }

  private slotNamed(name: string): HTMLSlotElement {
    const selector = name ? `slot[name="${name}"]` : 'slot:not([name])';
    return this.root.querySelector(selector) as HTMLSlotElement;
  }

  /** The text of a slot's content, with runs of white space collapsed. */
  private slotText(name: string): string {
    return this.slotNamed(name)
      .assignedNodes({ flatten: true })
      .map((node) => node.textContent ?? '')
      .join('')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private hasContent(name: string): boolean {
    return this.slotNamed(name)
      .assignedNodes({ flatten: true })
      .some((node) => node.nodeType === Node.ELEMENT_NODE || node.textContent?.trim());
  }

  private render(): void {
    if (!this.root) return;
    const row = this.el('row');
    const interactive = this.interactive;

    for (const attr of ['role', 'tabindex', 'aria-disabled']) row.removeAttribute(attr);
    if (interactive) {
      row.setAttribute('role', this.getAttribute('interactive') === 'link' ? 'link' : 'button');
      if (this.disabled) {
        row.setAttribute('aria-disabled', 'true');
      } else {
        row.setAttribute('tabindex', this._tabStop ? '0' : '-1');
      }
    }

    row.classList.toggle('enabled', this.enabled);
    row.classList.toggle('disabled', this.disabled);
    // Disabled takes precedence over muted.
    row.classList.toggle('muted', this.muted && !this.disabled);
    if (!this.enabled) this.setPressed(false);

    this.el('chevron').hidden = !(this.chevron && interactive);
  }

  /** Shows only the slot wrappers that have content, so empty ones add no gap. */
  private syncSlots(): void {
    this.el('leading').hidden = !this.hasContent('leading');
    this.el('supporting').hidden = !this.hasContent('supporting');
    this.el('trailing').hidden = !this.hasContent('trailing');
    this.syncTooltips();
  }

  /** A truncated title or supporting line shows its full text as a tooltip. */
  private syncTooltips(): void {
    for (const [id, name] of [
      ['title', ''],
      ['supporting', 'supporting'],
    ] as const) {
      const box = this.el(id);
      const truncated = !box.hidden && box.scrollWidth > box.clientWidth;
      const text = truncated ? this.slotText(name) : '';
      if (text) {
        box.setAttribute('title', text);
      } else {
        box.removeAttribute('title');
      }
    }
  }

  private setPressed(pressed: boolean): void {
    this.el('row').classList.toggle('pressed', pressed);
  }

  private fromRow(e: KeyboardEvent): boolean {
    return e.composedPath()[0] === this.el('row');
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (!this.enabled || !this.fromRow(e)) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      this.activate();
    } else if (e.key === ' ' && this.el('row').getAttribute('role') === 'button') {
      // Space activates a button on release, as a native button does; stop the page scrolling.
      e.preventDefault();
      this.setPressed(true);
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    if (e.key !== ' ' || !this.fromRow(e)) return;
    const wasPressed = this.el('row').classList.contains('pressed');
    this.setPressed(false);
    if (wasPressed && this.enabled) this.activate();
  }

  private activate(): void {
    if (!this.enabled) return;
    this.dispatchEvent(new CustomEvent('item-activate', { bubbles: true, composed: false }));
  }

  attributeChangedCallback(
    _attribute: string,
    _previousValue: string | null,
    _newValue: string | null,
  ): void {
    this.render();
  }

  connectedCallback(): void {
    // The list owns role="list"; each item is one of its entries.
    if (!this.hasAttribute('role')) this.setAttribute('role', 'listitem');
    if (this._initialized) return;
    this._initialized = true;

    this.render();
    this.syncSlots();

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

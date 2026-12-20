import {
  COLOR_CSS,
  LAYOUT_CSS,
  MOTION_CSS,
  SHAPE_CSS,
  SPACING_CSS,
  STATE_CSS,
  TYPEFACE_CSS,
} from '../styles/index.js';

const DEFAULT_HEADING_LEVEL = 3;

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
      --wact-comp-accordion-header-min-height:    var(--wact-sys-layout-min-target-size);
      --wact-comp-accordion-header-gap:           var(--wact-sys-spacing-sm);
      --wact-comp-accordion-content-gap:          var(--wact-sys-spacing-xs);
      --wact-comp-accordion-focus-width:          var(--wact-ref-layout-px-2);
      --wact-comp-accordion-focus-offset:         var(--wact-ref-layout-px-2);
      --wact-comp-accordion-focus-clearance:      var(--wact-ref-layout-px-4);

      /* Typeface */
      --wact-comp-accordion-label-size:           var(--wact-sys-typeface-body-large-size);
      --wact-comp-accordion-label-weight:         var(--wact-sys-typeface-weight-bold);
      --wact-comp-accordion-chevron-size:         var(--wact-sys-typeface-label-small-size);

      /* Color palette */
      --wact-comp-accordion-label-color:          var(--wact-sys-color-on-surface);
      --wact-comp-accordion-label-color-hover:    var(--wact-sys-color-primary);
      --wact-comp-accordion-label-color-active:   var(--wact-sys-color-primary-active);
      --wact-comp-accordion-focus-color:          var(--wact-sys-color-primary);

      /* Shape */
      --wact-comp-accordion-focus-shape:          var(--wact-sys-shape-corner-extra-small);

      /* Motion */
      --wact-comp-accordion-duration:             var(--wact-sys-motion-duration-short2);
      --wact-comp-accordion-easing:               var(--wact-sys-motion-easing-standard);
    }

    .accordion__heading {
      margin: 0;
      font-size: inherit;
      font-weight: inherit;
    }

    #header {
      /* Layout */
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--wact-comp-accordion-header-gap);
      box-sizing: border-box;
      width: var(--wact-sys-layout-fit-container);
      min-height: var(--wact-comp-accordion-header-min-height);
      margin: 0;
      padding: 0;
      cursor: pointer;
      user-select: none;
      text-align: start;

      /* Color palette */
      color: var(--wact-comp-accordion-label-color);
      background: none;

      /* Typeface */
      font: inherit;
      font-size: var(--wact-comp-accordion-label-size);
      font-weight: var(--wact-comp-accordion-label-weight);
      line-height: var(--wact-sys-typeface-line-height-body);

      /* Shape */
      border: none;
      border-radius: var(--wact-comp-accordion-focus-shape);

      /* Motion */
      transition: color var(--wact-comp-accordion-duration) var(--wact-comp-accordion-easing);
    }

    #header:hover:not(:disabled) {
      color: var(--wact-comp-accordion-label-color-hover);
    }

    #header:active:not(:disabled) {
      color: var(--wact-comp-accordion-label-color-active);
    }

    #header:focus-visible {
      outline: var(--wact-comp-accordion-focus-width) solid var(--wact-comp-accordion-focus-color);
      outline-offset: var(--wact-comp-accordion-focus-offset);
    }

    #header:disabled {
      cursor: not-allowed;
      opacity: var(--wact-sys-state-layer-opacity-disabled);
    }

    #label {
      overflow-wrap: anywhere;
    }

    #chevron {
      flex: none;
      font-size: var(--wact-comp-accordion-chevron-size);
      transform: rotate(-90deg);
      transition: transform var(--wact-comp-accordion-duration) var(--wact-comp-accordion-easing);
    }

    :host([open]) #chevron {
      transform: none;
    }

    /*
     * The panel animates to its real height by moving a one-row grid from 0fr to 1fr.
     * When it closes, visibility switches to hidden after the height transition, which also
     * takes the slotted content out of the tab order and the accessibility tree.
     */
    #region {
      display: grid;
      grid-template-rows: 0fr;
      visibility: hidden;
      transition:
        grid-template-rows var(--wact-comp-accordion-duration) var(--wact-comp-accordion-easing),
        visibility 0s linear var(--wact-comp-accordion-duration);
    }

    :host([open]) #region {
      grid-template-rows: 1fr;
      visibility: visible;
      transition:
        grid-template-rows var(--wact-comp-accordion-duration) var(--wact-comp-accordion-easing),
        visibility 0s linear 0s;
    }

    #content {
      min-height: 0;
      overflow: hidden;
      overflow: clip;
      overflow-clip-margin: var(--wact-comp-accordion-focus-clearance);
    }

    :host([open]) #content {
      padding-top: var(--wact-comp-accordion-content-gap);
    }
  </style>
  <h3 class="accordion__heading" part="heading">
    <button id="header" part="header" type="button" aria-expanded="false" aria-controls="region">
      <span id="label"></span>
      <span id="chevron" aria-hidden="true">&#9660;</span>
    </button>
  </h3>
  <div id="region" part="region" role="region" aria-labelledby="header">
    <div id="content"><slot></slot></div>
  </div>
`;

export interface AccordionToggleDetail {
  open: boolean;
}

/**
 * Expandable section with a bold header button and a chevron on the right.
 *
 * Attributes: `label`, `open`, `disabled`, `heading-level` (1–6, default 3).
 * Slot: default (the section content).
 * Event: `accordion-toggle` with `{ open }`, fired when the user toggles the section
 * (not when `open` is set from code); bubbles, not composed.
 *
 * Accessibility: the header is a native `<button>` with `aria-expanded` and `aria-controls`,
 * inside a heading at `heading-level`; the panel is a region labelled by the header.
 * Tab reaches the header, Enter or Space toggles. A disabled accordion is not focusable.
 */
export class WACTAccordion extends HTMLElement {
  static readonly tagName = 'wact-accordion' as const;

  readonly root: ShadowRoot;

  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));
    this.header.addEventListener('click', () => this.onHeaderClick());
  }

  static get observedAttributes(): string[] {
    return ['label', 'open', 'disabled', 'heading-level'];
  }

  get label(): string {
    return this.getAttribute('label') ?? '';
  }

  set label(value: string) {
    this.setAttribute('label', value);
  }

  get open(): boolean {
    return this.hasAttribute('open');
  }

  set open(value: boolean) {
    this.toggleAttribute('open', value);
  }

  get disabled(): boolean {
    return this.hasAttribute('disabled');
  }

  set disabled(value: boolean) {
    this.toggleAttribute('disabled', value);
  }

  /** The heading level of the header, 1–6. Invalid or missing values fall back to 3. */
  get headingLevel(): number {
    const level = Number(this.getAttribute('heading-level'));
    return Number.isInteger(level) && level >= 1 && level <= 6 ? level : DEFAULT_HEADING_LEVEL;
  }

  set headingLevel(value: number) {
    this.setAttribute('heading-level', String(value));
  }

  private get header(): HTMLButtonElement {
    return this.root.getElementById('header') as HTMLButtonElement;
  }

  private onHeaderClick(): void {
    if (this.disabled) return;
    this.open = !this.open;
    this.dispatchEvent(
      new CustomEvent<AccordionToggleDetail>('accordion-toggle', {
        detail: { open: this.open },
        bubbles: true,
        composed: false,
      }),
    );
  }

  private syncLabel(): void {
    (this.root.getElementById('label') as HTMLSpanElement).textContent = this.label;
  }

  private syncOpen(): void {
    this.header.setAttribute('aria-expanded', String(this.open));
  }

  private syncDisabled(): void {
    this.header.disabled = this.disabled;
  }

  /** Swaps the heading element so its tag matches `heading-level` (spec §3.4). */
  private syncHeadingLevel(): void {
    const current = this.root.querySelector('.accordion__heading') as HTMLHeadingElement;
    const tag = `H${this.headingLevel}`;
    if (current.tagName === tag) return;
    const heading = document.createElement(tag);
    heading.className = current.className;
    heading.setAttribute('part', 'heading');
    heading.append(...current.childNodes);
    current.replaceWith(heading);
  }

  attributeChangedCallback(
    attribute: string,
    _previousValue: string | null,
    _newValue: string | null,
  ): void {
    if (!this.root) return;
    switch (attribute.toLowerCase()) {
      case 'label':
        this.syncLabel();
        break;
      case 'open':
        this.syncOpen();
        break;
      case 'disabled':
        this.syncDisabled();
        break;
      case 'heading-level':
        this.syncHeadingLevel();
        break;
    }
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;

    this.syncLabel();
    this.syncOpen();
    this.syncDisabled();
    this.syncHeadingLevel();

    if (!this._readyPromise) {
      this._readyPromise = new Promise((r) => (this._resolveReady = r));
    }
    this._resolveReady?.();
  }

  /** Toggles the section from code. Does not fire `accordion-toggle`. */
  toggle(force?: boolean): void {
    this.open = force ?? !this.open;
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

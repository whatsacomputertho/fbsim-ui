import { COLOR_CSS, SHAPE_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';

export type SectionHeadingLevel = 2 | 3 | 4 | 5 | 6;

const DEFAULT_HEADING_LEVEL: SectionHeadingLevel = 2;

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${SHAPE_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}

    :host {
      /* Layout */
      display: block;
      font-family: var(--wact-sys-typeface-font-family);
      line-height: var(--wact-sys-typeface-line-height-body);
      --wact-comp-section-header-gap:     var(--wact-sys-spacing-md);
      --wact-comp-section-content-gap:    var(--wact-sys-spacing-sm);

      /* Typeface */
      --wact-comp-section-label-size:     var(--wact-sys-typeface-body-small-size);
      --wact-comp-section-meta-size:      var(--wact-sys-typeface-body-small-size);

      /* Color palette */
      --wact-comp-section-label-color:    var(--wact-sys-color-on-surface-variant);
      --wact-comp-section-meta-color:     var(--wact-sys-color-on-surface-variant);
      --wact-comp-section-link-color:     var(--wact-sys-color-link);
      --wact-comp-section-focus-color:    var(--wact-sys-color-primary);
    }

    :host([hidden]) {
      display: none;
    }

    #header {
      display: flex;
      align-items: center;
      gap: var(--wact-comp-section-header-gap);
      margin-bottom: var(--wact-comp-section-content-gap);
    }

    /* The level changes the semantics only, never the size. */
    #heading {
      flex: 1;
      min-width: 0;
      margin: 0;
      overflow-wrap: anywhere;
      font-size: var(--wact-comp-section-label-size);
      font-weight: var(--wact-sys-typeface-weight-bold);
      color: var(--wact-comp-section-label-color);
      /* The source text keeps its case, so screen readers read words rather than letters. */
      text-transform: uppercase;
    }

    #meta {
      flex-shrink: 0;
      font-size: var(--wact-comp-section-meta-size);
      color: var(--wact-comp-section-meta-color);
    }

    #action {
      flex-shrink: 0;
      display: flex;
      align-items: center;
    }

    /* A link action sits at the meta's text size, so the header keeps its plain-text height. */
    #action ::slotted(a) {
      font-size: var(--wact-comp-section-meta-size);
      color: var(--wact-comp-section-link-color);
      text-decoration: underline;
      text-underline-offset: 2px;
      border-radius: var(--wact-sys-shape-corner-extra-small);
    }

    #action ::slotted(a:focus-visible) {
      outline: 2px solid var(--wact-comp-section-focus-color);
      outline-offset: 2px;
    }

    [hidden] {
      display: none !important;
    }
  </style>
  <section id="section" part="section">
    <div id="header" part="header">
      <h2 id="heading" part="heading"></h2>
      <span id="meta" part="meta" hidden><slot name="meta"></slot></span>
      <span id="action" part="action" hidden><slot name="action"></slot></span>
    </div>
    <div id="content" part="content"><slot></slot></div>
  </section>
`;

/**
 * A titled block of a view: a small, bold, muted heading with optional trailing `meta` and
 * `action`, then the content. It is a `<section>` named by its heading, so each one is a
 * labelled region, and the heading is a real `h2`–`h6` for heading navigation.
 *
 * Attributes:
 * - `label`: the heading text. Without it there is no heading and the section is unnamed.
 * - `heading-level`: 2 (default) to 6. Nest sections one level apart; the page `h1` belongs to
 *   the page header, and levels must not be skipped (spec §3.4). The level never changes the
 *   size. Values outside 2–6 fall back to the nearest valid level.
 *
 * Slots: `meta` (a short summary, e.g. "7 of 9 complete"), `action` (one link or button,
 * after the meta; a link keeps the header at its plain-text height), default (the content).
 */
export class WACTSection extends HTMLElement {
  static readonly tagName = 'wact-section' as const;

  readonly root: ShadowRoot;

  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));
    for (const name of ['meta', 'action']) {
      this.slotNamed(name).addEventListener('slotchange', () => this.syncSlots());
    }
  }

  static get observedAttributes(): string[] {
    return ['label', 'heading-level'];
  }

  get label(): string {
    return this.getAttribute('label') ?? '';
  }

  set label(value: string) {
    this.setAttribute('label', value);
  }

  get headingLevel(): SectionHeadingLevel {
    const value = this.getAttribute('heading-level');
    if (value === null) return DEFAULT_HEADING_LEVEL;
    const level = Math.round(Number(value));
    if (!Number.isFinite(level)) return DEFAULT_HEADING_LEVEL;
    return Math.min(6, Math.max(2, level)) as SectionHeadingLevel;
  }

  set headingLevel(value: SectionHeadingLevel) {
    this.setAttribute('heading-level', String(value));
  }

  private slotNamed(name: string): HTMLSlotElement {
    return this.root.querySelector(`slot[name="${name}"]`) as HTMLSlotElement;
  }

  private el(id: string): HTMLElement {
    return this.root.getElementById(id) as HTMLElement;
  }

  private hasContent(name: string): boolean {
    return this.slotNamed(name)
      .assignedNodes({ flatten: true })
      .some((node) => node.nodeType === Node.ELEMENT_NODE || node.textContent?.trim());
  }

  /** Renders the heading at the current level, replacing the element when the level changes. */
  private syncHeading(): void {
    let heading = this.el('heading');
    const tag = `h${this.headingLevel}`;
    if (heading.localName !== tag) {
      const next = document.createElement(tag);
      next.id = 'heading';
      next.setAttribute('part', 'heading');
      heading.replaceWith(next);
      heading = next;
    }
    heading.textContent = this.label;
    heading.hidden = !this.label;

    const section = this.el('section');
    if (this.label) {
      section.setAttribute('aria-labelledby', 'heading');
    } else {
      section.removeAttribute('aria-labelledby');
    }
    this.syncHeader();
  }

  private syncSlots(): void {
    this.el('meta').hidden = !this.hasContent('meta');
    this.el('action').hidden = !this.hasContent('action');
    this.syncHeader();
  }

  /** With nothing to show, the header takes no space. */
  private syncHeader(): void {
    this.el('header').hidden = !this.label && this.el('meta').hidden && this.el('action').hidden;
  }

  attributeChangedCallback(
    _attribute: string,
    _previousValue: string | null,
    _newValue: string | null,
  ): void {
    if (!this.root) return;
    this.syncHeading();
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;

    this.syncHeading();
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

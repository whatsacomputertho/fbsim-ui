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
      display: inline-flex;
      align-items: center;
      min-width: 0;
      font-family: var(--wact-sys-typeface-font-family);
      line-height: var(--wact-sys-typeface-line-height-body);
      --wact-comp-breadcrumb-target-size:        var(--wact-sys-layout-min-target-size);
      --wact-comp-breadcrumb-separator-width:    var(--wact-sys-spacing-md);
      --wact-comp-breadcrumb-label-max-width:    var(--wact-ref-layout-px-160);
      --wact-comp-breadcrumb-label-padding:      var(--wact-ref-layout-px-2);
      --wact-comp-breadcrumb-focus-width:        var(--wact-ref-layout-px-2);
      --wact-comp-breadcrumb-focus-offset:       var(--wact-ref-layout-px-1);

      /* Typeface */
      --wact-comp-breadcrumb-label-size:         var(--wact-sys-typeface-body-small-size);

      /* Color palette */
      --wact-comp-breadcrumb-link-color:         var(--wact-sys-color-on-surface-variant);
      --wact-comp-breadcrumb-link-color-hover:   var(--wact-sys-color-on-surface);
      --wact-comp-breadcrumb-pressed-color:      var(--wact-sys-color-surface-container-pressed);
      --wact-comp-breadcrumb-text-color:         var(--wact-sys-color-on-surface-subtle);
      --wact-comp-breadcrumb-separator-color:    var(--wact-sys-color-on-surface-muted);
      --wact-comp-breadcrumb-focus-color:        var(--wact-sys-color-primary);

      /* Shape */
      --wact-comp-breadcrumb-label-shape:        var(--wact-sys-shape-corner-micro);

      /* Motion */
      --wact-comp-breadcrumb-duration:           var(--wact-sys-motion-duration-short1);
      --wact-comp-breadcrumb-easing:             var(--wact-sys-motion-easing-standard);

      font-size: var(--wact-comp-breadcrumb-label-size);
    }

    :host([hidden]) {
      display: none;
    }

    /* Decorative "/" before every crumb but the first. */
    #separator {
      flex: none;
      width: var(--wact-comp-breadcrumb-separator-width);
      text-align: center;
      color: var(--wact-comp-breadcrumb-separator-color);
    }

    #separator[hidden] {
      display: none;
    }

    /* The crumb: a 48 x 48 px target (spec 3.3) with the label centred in it. */
    #crumb {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      box-sizing: border-box;
      min-width: var(--wact-comp-breadcrumb-target-size);
      min-height: var(--wact-comp-breadcrumb-target-size);
      color: var(--wact-comp-breadcrumb-text-color);
      text-decoration: none;
      outline: none;
    }

    #crumb.link {
      color: var(--wact-comp-breadcrumb-link-color);
      cursor: pointer;
      transition: color var(--wact-comp-breadcrumb-duration) var(--wact-comp-breadcrumb-easing);
    }

    /* Long labels end in an ellipsis; the full text stays the accessible name and the tooltip. */
    #label {
      display: block;
      max-width: var(--wact-comp-breadcrumb-label-max-width);
      padding: 0 var(--wact-comp-breadcrumb-label-padding);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      border-radius: var(--wact-comp-breadcrumb-label-shape);
      transition: background-color var(--wact-comp-breadcrumb-duration) var(--wact-comp-breadcrumb-easing);
    }

    #crumb.link:hover {
      color: var(--wact-comp-breadcrumb-link-color-hover);
    }

    #crumb.link:hover #label {
      text-decoration: underline;
    }

    #crumb.link:active #label {
      background-color: var(--wact-comp-breadcrumb-pressed-color);
    }

    /* The ring hugs the label rather than the whole target. */
    #crumb.link:focus-visible #label {
      outline: var(--wact-comp-breadcrumb-focus-width) solid var(--wact-comp-breadcrumb-focus-color);
      outline-offset: var(--wact-comp-breadcrumb-focus-offset);
    }

    @media (forced-colors: active) {
      #crumb.link {
        color: LinkText;
      }
    }
  </style>
  <span id="separator" part="separator" aria-hidden="true">/</span>
  <span id="crumb" part="crumb"><span id="label" part="label"><slot></slot></span></span>
`;

/**
 * One step of a breadcrumb trail, written like a link: `href` holds the destination and the
 * text is the label. Place the crumbs in order inside an element with `role="list"` in a
 * `<nav aria-label="Breadcrumb">`; each crumb is a `role="listitem"`.
 *
 * With `href` the crumb is a link. Without it the label is plain text: the last crumb is then
 * the current page (`aria-current="page"`), and an earlier one names a level with no page of
 * its own. A decorative "/" separator comes before every crumb but the first.
 *
 * The crumb fires no event of its own: its link's click is composed, so a container can cancel
 * it and route in place.
 *
 * Attribute: `href`.
 * Slot: default (the label).
 *
 * Accessibility: each link is a 48 x 48 px target. A label wider than 160 px ends in an
 * ellipsis and shows its full text as a tooltip; the accessible name is always the full text.
 */
export class WACTBreadcrumb extends HTMLElement {
  static readonly tagName = 'wact-breadcrumb' as const;

  readonly root: ShadowRoot;

  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;
  private _resizeObserver: ResizeObserver | null = null;
  private readonly _siblingObserver = new MutationObserver(() => this.syncPosition());
  private readonly _textObserver = new MutationObserver(() => this.syncTooltip());

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));
  }

  static get observedAttributes(): string[] {
    return ['href'];
  }

  get href(): string {
    return this.getAttribute('href') ?? '';
  }

  set href(value: string) {
    this.setAttribute('href', value);
  }

  /** True when no crumb comes before this one. */
  get first(): boolean {
    return this.sibling('previousElementSibling') === null;
  }

  /** True when no crumb comes after this one. */
  get last(): boolean {
    return this.sibling('nextElementSibling') === null;
  }

  /** True for the current page: the last crumb, without `href`. */
  get current(): boolean {
    return this.last && !this.hasAttribute('href');
  }

  /** The label text, trimmed. */
  get label(): string {
    return (this.textContent ?? '').trim();
  }

  /** Focuses the link; a crumb without `href` has nothing to focus. */
  override focus(options?: FocusOptions): void {
    const crumb = this.root.getElementById('crumb');
    if (crumb instanceof HTMLAnchorElement) crumb.focus(options);
  }

  private sibling(direction: 'previousElementSibling' | 'nextElementSibling'): Element | null {
    let node = this[direction];
    while (node && node.localName !== WACTBreadcrumb.tagName) node = node[direction];
    return node;
  }

  private el<T extends HTMLElement = HTMLElement>(id: string): T {
    return this.root.getElementById(id) as T;
  }

  /** Renders a link with `href`, or plain text without it. */
  private syncHref(): void {
    const old = this.el('crumb');
    const href = this.getAttribute('href');
    const tag = href === null ? 'span' : 'a';
    let crumb = old;
    if (old.localName !== tag) {
      crumb = document.createElement(tag);
      crumb.id = 'crumb';
      crumb.setAttribute('part', 'crumb');
      crumb.append(...old.childNodes);
      old.replaceWith(crumb);
    }
    crumb.classList.toggle('link', href !== null);
    if (href !== null) crumb.setAttribute('href', href);
    this.syncPosition();
    this.syncTooltip();
  }

  /** Separator for all but the first crumb; aria-current on the current page. */
  private syncPosition(): void {
    if (!this.hasAttribute('role')) this.setAttribute('role', 'listitem');
    this.el('separator').hidden = this.first;
    if (this.current) this.setAttribute('aria-current', 'page');
    else this.removeAttribute('aria-current');
  }

  /** A tooltip with the full label, only while it is cut short. */
  private syncTooltip(): void {
    const label = this.el('label');
    const crumb = this.el('crumb');
    const truncated = label.scrollWidth > label.clientWidth;
    if (truncated && this.label) crumb.setAttribute('title', this.label);
    else crumb.removeAttribute('title');
  }

  /** Watches the parent, so adding or removing a crumb updates first and last. */
  private watchSiblings(): void {
    this._siblingObserver.disconnect();
    const parent = this.parentElement;
    if (parent) this._siblingObserver.observe(parent, { childList: true });
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return;
    if (name === 'href') this.syncHref();
  }

  connectedCallback(): void {
    this.watchSiblings();
    this._textObserver.observe(this, { childList: true, characterData: true, subtree: true });
    if (typeof ResizeObserver === 'function') {
      this._resizeObserver ??= new ResizeObserver(() => this.syncTooltip());
      this._resizeObserver.observe(this.el('label'));
    }
    this.syncPosition();
    this.syncTooltip();
    if (this._initialized) return;
    this._initialized = true;
    this._readyPromise ??= new Promise((r) => (this._resolveReady = r));
    this._resolveReady?.();
  }

  disconnectedCallback(): void {
    this._siblingObserver.disconnect();
    this._textObserver.disconnect();
    this._resizeObserver?.disconnect();
    // The crumbs left behind see the removal through their own sibling observers.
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

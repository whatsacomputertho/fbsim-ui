import {
  COLOR_CSS,
  LAYOUT_CSS,
  MOTION_CSS,
  SHAPE_CSS,
  SPACING_CSS,
  TYPEFACE_CSS,
} from '../styles/index.js';
import { WACTBreadcrumb } from './wact-breadcrumb.js';

/** The fewest crumbs worth collapsing: the first and the last two stay, so at least one hides. */
const COLLAPSE_MIN_CRUMBS = 4;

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
      font-family: var(--wact-sys-typeface-font-family);
      line-height: var(--wact-sys-typeface-line-height-body);
      --wact-comp-page-header-target-size:        var(--wact-sys-layout-min-target-size);
      --wact-comp-page-header-back-gap:           var(--wact-sys-spacing-sm);
      --wact-comp-page-header-actions-gap:        var(--wact-sys-spacing-sm);
      --wact-comp-page-header-column-gap:         var(--wact-sys-spacing-md);
      --wact-comp-page-header-subheading-gap:     var(--wact-sys-spacing-xs);
      --wact-comp-page-header-separator-width:    var(--wact-sys-spacing-md);
      --wact-comp-page-header-icon-size:          var(--wact-ref-layout-px-16);
      --wact-comp-page-header-more-padding:       var(--wact-ref-layout-px-4);
      --wact-comp-page-header-focus-width:        var(--wact-ref-layout-px-2);
      --wact-comp-page-header-focus-offset:       var(--wact-ref-layout-px-1);

      /* Typeface */
      --wact-comp-page-header-trail-size:         var(--wact-sys-typeface-body-small-size);
      --wact-comp-page-header-heading-size:       var(--wact-sys-typeface-title-large-size);
      --wact-comp-page-header-subheading-size:    var(--wact-sys-typeface-body-small-size);

      /* Color palette */
      --wact-comp-page-header-heading-color:      var(--wact-sys-color-on-surface);
      --wact-comp-page-header-subheading-color:   var(--wact-sys-color-on-surface-subtle);
      --wact-comp-page-header-link-color:         var(--wact-sys-color-on-surface-variant);
      --wact-comp-page-header-link-color-hover:   var(--wact-sys-color-on-surface);
      --wact-comp-page-header-separator-color:    var(--wact-sys-color-on-surface-muted);
      --wact-comp-page-header-more-color:         var(--wact-sys-color-surface-container-hover);
      --wact-comp-page-header-more-color-hover:   var(--wact-sys-color-surface-container-pressed);
      --wact-comp-page-header-focus-color:        var(--wact-sys-color-primary);

      /* Shape */
      --wact-comp-page-header-more-shape:         var(--wact-sys-shape-corner-micro);

      /* Motion */
      --wact-comp-page-header-duration:           var(--wact-sys-motion-duration-short1);
      --wact-comp-page-header-easing:             var(--wact-sys-motion-easing-standard);
    }

    :host([hidden]) {
      display: none;
    }

    [hidden] {
      display: none !important;
    }

    /* Trail across the top; the title with the actions at its right; the subtitle under it. */
    #header {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      column-gap: var(--wact-comp-page-header-column-gap);
      align-items: start;
    }

    #trail {
      grid-column: 1 / -1;
      grid-row: 1;
      display: flex;
      /* The back link stays level with the first row when the trail wraps. */
      align-items: flex-start;
      min-width: 0;
    }

    /*
     * One line: when the crumbs are too wide, their labels shorten (each keeps its tooltip)
     * rather than wrapping, since a wrapped row would sit a whole 48 px target below the first.
     * Only a trail the reader has expanded with "..." wraps.
     */
    #list {
      display: flex;
      flex-wrap: nowrap;
      align-items: center;
      min-width: 0;
    }

    /*
     * The current page (the last crumb) gives up its width first; the others shorten only once
     * it is down to its 48 px target.
     */
    #list ::slotted(wact-breadcrumb:last-of-type) {
      flex-shrink: 1000;
    }

    #list.expanded {
      flex-wrap: wrap;
    }

    /* While measuring, crumbs keep their natural width so an overflow shows. */
    #list.measuring {
      overflow: hidden;
    }

    #list.measuring ::slotted(wact-breadcrumb:last-of-type),
    #list.measuring ::slotted(*) {
      flex-shrink: 0;
    }

    /* The back link and the "..." button: 48 x 48 px targets (spec 3.3). */
    .target {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex: none;
      box-sizing: border-box;
      min-width: var(--wact-comp-page-header-target-size);
      min-height: var(--wact-comp-page-header-target-size);
      padding: 0;
      border: none;
      background: none;
      color: var(--wact-comp-page-header-link-color);
      font: inherit;
      text-decoration: none;
      cursor: pointer;
      outline: none;
      transition: color var(--wact-comp-page-header-duration) var(--wact-comp-page-header-easing);
    }

    .target:hover {
      color: var(--wact-comp-page-header-link-color-hover);
    }

    /* The ring hugs the visible mark, as on the crumbs. */
    .target:focus-visible .mark {
      outline: var(--wact-comp-page-header-focus-width) solid var(--wact-comp-page-header-focus-color);
      outline-offset: var(--wact-comp-page-header-focus-offset);
    }

    #back {
      margin-inline-end: var(--wact-comp-page-header-back-gap);
      --wact-comp-icon-size: var(--wact-comp-page-header-icon-size);
    }

    #back .mark {
      display: inline-flex;
    }

    :host(:dir(rtl)) #back wact-icon {
      transform: scaleX(-1);
    }

    /* Crumbs size their own text; the sizes are em-based, so it is not set on the trail. */
    #more {
      display: inline-flex;
      align-items: center;
      font-size: var(--wact-comp-page-header-trail-size);
    }

    .separator {
      flex: none;
      width: var(--wact-comp-page-header-separator-width);
      text-align: center;
      color: var(--wact-comp-page-header-separator-color);
    }

    #more-button .mark {
      padding: 0 var(--wact-comp-page-header-more-padding);
      border-radius: var(--wact-comp-page-header-more-shape);
      background-color: var(--wact-comp-page-header-more-color);
      transition: background-color var(--wact-comp-page-header-duration) var(--wact-comp-page-header-easing);
    }

    #more-button:hover .mark,
    #more-button:active .mark {
      background-color: var(--wact-comp-page-header-more-color-hover);
    }

    #heading {
      grid-column: 1;
      grid-row: 2;
      margin: 0;
      font-size: var(--wact-comp-page-header-heading-size);
      font-weight: var(--wact-sys-typeface-weight-bold);
      color: var(--wact-comp-page-header-heading-color);
      overflow-wrap: anywhere;
    }

    #actions {
      grid-column: 2;
      grid-row: 2;
      display: flex;
      align-items: center;
      gap: var(--wact-comp-page-header-actions-gap);
    }

    #subheading {
      grid-column: 1;
      grid-row: 3;
      margin: var(--wact-comp-page-header-subheading-gap) 0 0;
      font-size: var(--wact-comp-page-header-subheading-size);
      color: var(--wact-comp-page-header-subheading-color);
      overflow-wrap: anywhere;
    }

    @media (forced-colors: active) {
      #back {
        color: LinkText;
      }

      #more-button .mark {
        border: 1px solid ButtonText;
      }
    }
  </style>
  <div id="header" part="header">
    <nav id="trail" part="trail" aria-label="Breadcrumb" hidden>
      <a id="back" class="target" part="back-link" hidden>
        <span class="mark"><wact-icon icon="arrow-left" aria-hidden="true"></wact-icon></span>
      </a>
      <div id="list" part="list" role="list">
        <slot id="first-crumb"></slot>
        <span id="more" role="listitem" hidden>
          <span class="separator" aria-hidden="true">/</span>
          <button id="more-button" class="target" part="more-button" type="button" aria-expanded="false">
            <span class="mark">…</span>
          </button>
        </span>
        <slot id="other-crumbs"></slot>
      </div>
    </nav>
    <h1 id="heading" part="heading"></h1>
    <div id="actions" part="actions" hidden><slot id="actions-slot"></slot></div>
    <p id="subheading" part="subheading" hidden></p>
  </div>
`;

export interface BreadcrumbNavigateDetail {
  /** The chosen crumb's `href`, an opaque route string. */
  route: string;
}

/**
 * The top of every view: a breadcrumb trail, the page `h1`, a subtitle line and actions at the
 * top right.
 *
 * Breadcrumbs are `wact-breadcrumb` children, written like links; the last one has no `href`
 * and is the current page. The header wraps them in `<nav aria-label="Breadcrumb">` with a
 * list, and puts a back link (←) before them to the nearest earlier crumb with an `href`.
 * The trail stays on one line. When it does not fit, the header keeps the first and the last two
 * crumbs and puts the rest behind a "…" button, and labels that are still too wide shorten with
 * an ellipsis. Pressing "…" shows the whole trail (wrapping) and focuses the
 * first crumb that was hidden. The trail stays expanded until its crumbs change. With no
 * crumbs, the trail is not rendered.
 *
 * Activating a crumb link or the back link (click or Enter, with or without modifier keys) is
 * cancelled and becomes `breadcrumb-navigate { route }`, so routes never become page URLs.
 * The event is composed, so it reaches a router outside the view that holds the header.
 *
 * Attributes: `heading` (the h1), `subheading`.
 * Slots: default (`wact-breadcrumb` children), `actions` (elements with `slot="actions"`).
 * Other children are not rendered.
 * Event (bubbles, composed, not cancelable): `breadcrumb-navigate` with `{ route }`.
 *
 * Accessibility: the heading is the page's only h1. Tab order is the back link, the crumb
 * links, then the actions. The "…" button says how many crumbs it hides and carries the full
 * trail as its tooltip.
 */
export class WACTPageHeader extends HTMLElement {
  static readonly tagName = 'wact-page-header' as const;

  readonly root: ShadowRoot;

  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;
  private _expanded = false;
  private _crumbs: WACTBreadcrumb[] = [];
  private _resizeObserver: ResizeObserver | null = null;
  private readonly _observer = new MutationObserver(() => this.sync());

  constructor() {
    super();
    // Manual slots, so the "…" item can sit between the first crumb and the rest.
    this.root = this.attachShadow({ mode: 'open', slotAssignment: 'manual' });
    this.root.append(template.content.cloneNode(true));

    this.el('more-button').addEventListener('click', () => this.expandTrail());
    this.addEventListener('click', (e) => this.onClick(e));
    this.addEventListener('auxclick', (e) => this.onAuxClick(e));
  }

  static get observedAttributes(): string[] {
    return ['heading', 'subheading'];
  }

  get heading(): string {
    return this.getAttribute('heading') ?? '';
  }

  set heading(value: string) {
    this.setAttribute('heading', value);
  }

  get subheading(): string {
    return this.getAttribute('subheading') ?? '';
  }

  set subheading(value: string) {
    this.setAttribute('subheading', value);
  }

  /** The breadcrumbs, in order. */
  get crumbs(): WACTBreadcrumb[] {
    return Array.from(this.children).filter(
      (child): child is WACTBreadcrumb => child.localName === WACTBreadcrumb.tagName,
    );
  }

  /** The crumbs hidden behind "…" (empty when the whole trail shows). */
  get collapsedCrumbs(): WACTBreadcrumb[] {
    if (this.el('more').hidden) return [];
    const crumbs = this.crumbs;
    return crumbs.slice(1, crumbs.length - 2);
  }

  /** The crumb the back link goes to: the nearest one before the last that has an `href`. */
  get parentCrumb(): WACTBreadcrumb | null {
    const crumbs = this.crumbs;
    for (let i = crumbs.length - 2; i >= 0; i--) {
      if (crumbs[i].hasAttribute('href')) return crumbs[i];
    }
    return null;
  }

  private get actionElements(): Element[] {
    return Array.from(this.children).filter((child) => child.getAttribute('slot') === 'actions');
  }

  private el<T extends HTMLElement = HTMLElement>(id: string): T {
    return this.root.getElementById(id) as T;
  }

  private slotById(id: string): HTMLSlotElement {
    return this.el<HTMLSlotElement>(id);
  }

  private onClick(e: MouseEvent): void {
    const route = this.routeOf(e);
    if (route === null) return;
    e.preventDefault();
    this.dispatchEvent(
      new CustomEvent<BreadcrumbNavigateDetail>('breadcrumb-navigate', {
        detail: { route },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** A middle click would open the route in a new tab; routes are not page URLs. */
  private onAuxClick(e: MouseEvent): void {
    if (this.routeOf(e) !== null) e.preventDefault();
  }

  /** The route of the link an event came through, or null if it did not come through one. */
  private routeOf(e: Event): string | null {
    const path = e.composedPath();
    const back = this.el('back');
    if (path.includes(back)) return back.hidden ? null : (back.getAttribute('href') ?? '');
    const crumb = this.crumbs.find((candidate) => path.includes(candidate));
    if (!crumb?.hasAttribute('href')) return null;
    // Only the link itself, not the separator beside it.
    const link = crumb.root.getElementById('crumb');
    return link && path.includes(link) ? crumb.href : null;
  }

  private expandTrail(): void {
    const hidden = this.collapsedCrumbs;
    if (hidden.length === 0) return;
    this._expanded = true;
    this.layoutTrail();
    const crumbs = this.crumbs;
    const start = crumbs.indexOf(hidden[0]);
    const target = crumbs.slice(start).find((crumb) => crumb.hasAttribute('href'));
    if (target) target.focus();
    else this.el('back').focus();
  }

  private sync(): void {
    const crumbs = this.crumbs;
    const changed =
      crumbs.length !== this._crumbs.length || crumbs.some((crumb, i) => crumb !== this._crumbs[i]);
    // A new trail (the page changed) starts collapsed again.
    if (changed) this._expanded = false;
    this._crumbs = crumbs;
    this.el('trail').hidden = crumbs.length === 0;
    this.slotById('actions-slot').assign(...this.actionElements);
    this.el('actions').hidden = this.actionElements.length === 0;
    this.syncBack();
    this.layoutTrail();
  }

  private syncBack(): void {
    const back = this.el('back');
    const parent = this.parentCrumb;
    back.hidden = parent === null;
    if (parent) {
      back.setAttribute('href', parent.href);
      back.setAttribute('aria-label', `Back to ${parent.label}`);
    } else {
      back.removeAttribute('href');
      back.removeAttribute('aria-label');
    }
  }

  /** Shows every crumb, then collapses the middle ones if they do not fit on one line. */
  private layoutTrail(): void {
    const crumbs = this.crumbs;
    this.el('list').classList.toggle('expanded', this._expanded);
    this.showCrumbs(crumbs, false);
    if (this._expanded || crumbs.length < COLLAPSE_MIN_CRUMBS || !this.trailOverflows()) return;
    this.showCrumbs(crumbs, true);
  }

  private showCrumbs(crumbs: WACTBreadcrumb[], collapse: boolean): void {
    const [first, ...others] = crumbs;
    this.slotById('first-crumb').assign(...(first ? [first] : []));
    this.slotById('other-crumbs').assign(...(collapse ? others.slice(-2) : others));
    const more = this.el('more');
    const button = this.el('more-button');
    more.hidden = !collapse;
    if (!collapse) {
      button.removeAttribute('title');
      button.removeAttribute('aria-label');
      return;
    }
    const count = crumbs.length - 3;
    button.setAttribute(
      'aria-label',
      `Show ${count} more ${count === 1 ? 'breadcrumb' : 'breadcrumbs'}`,
    );
    button.setAttribute('title', crumbs.map((crumb) => crumb.label).join(' / '));
  }

  /** True when the crumbs, at their natural widths, are wider than the trail. */
  private trailOverflows(): boolean {
    const list = this.el('list');
    list.classList.add('measuring');
    const overflows = list.scrollWidth > list.clientWidth;
    list.classList.remove('measuring');
    return overflows;
  }

  private syncText(id: 'heading' | 'subheading'): void {
    const node = this.el(id);
    node.textContent = this.getAttribute(id) ?? '';
    if (id === 'subheading') node.hidden = node.textContent === '';
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return;
    if (name === 'heading' || name === 'subheading') this.syncText(name);
  }

  connectedCallback(): void {
    this._observer.observe(this, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['href', 'slot'],
    });
    if (typeof ResizeObserver === 'function') {
      this._resizeObserver ??= new ResizeObserver(() => this.layoutTrail());
      this._resizeObserver.observe(this);
    }
    this.sync();
    if (this._initialized) return;
    this._initialized = true;
    this.syncText('heading');
    this.syncText('subheading');
    this._readyPromise ??= new Promise((r) => (this._resolveReady = r));
    this._resolveReady?.();
  }

  disconnectedCallback(): void {
    this._observer.disconnect();
    this._resizeObserver?.disconnect();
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

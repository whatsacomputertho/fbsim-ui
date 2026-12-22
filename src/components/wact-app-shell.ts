import {
  COLOR_CSS,
  ELEVATION_CSS,
  LAYOUT_CSS,
  MOTION_CSS,
  SPACING_CSS,
  TYPEFACE_CSS,
} from '../styles/index.js';

/** Width (px) of the shell from which the navigation is a persistent sidebar. */
export const APP_SHELL_EXPANDED_MIN_WIDTH = 768;

const DEFAULT_NAV_LABEL = 'Main';
const SKIP_LABEL = 'Skip to content';
const OPEN_LABEL = 'Open navigation';
const CLOSE_LABEL = 'Close navigation';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${ELEVATION_CSS}
    ${LAYOUT_CSS}
    ${MOTION_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}

    /*
     * The shell fills the viewport by default (set a height on the element to change that) and
     * the content area scrolls inside it. The layout follows the shell's own width, not the
     * viewport's, so it adapts wherever it is placed.
     */
    :host {
      /* Layout */
      display: block;
      position: relative;
      height: 100dvh;
      overflow: hidden;
      container: wact-app-shell / inline-size;
      font-family: var(--wact-sys-typeface-font-family);
      line-height: var(--wact-sys-typeface-line-height-body);
      --wact-comp-app-shell-bar-height:          var(--wact-sys-layout-min-target-size);
      --wact-comp-app-shell-drawer-width:        var(--wact-ref-layout-px-256);
      --wact-comp-app-shell-sidebar-width:       var(--wact-ref-layout-px-160);
      --wact-comp-app-shell-item-target-size:    var(--wact-sys-layout-min-target-size);
      --wact-comp-app-shell-item-padding-inline: var(--wact-sys-spacing-lg);
      --wact-comp-app-shell-icon-size:           var(--wact-ref-layout-px-24);
      --wact-comp-app-shell-focus-width:         var(--wact-ref-layout-px-2);
      --wact-comp-app-shell-focus-offset:        calc(-1 * var(--wact-ref-layout-px-4));
      --wact-comp-app-shell-edge-width:          var(--wact-ref-layout-px-1);

      /* Typeface */
      --wact-comp-app-shell-brand-size:          var(--wact-sys-typeface-title-small-size);
      --wact-comp-app-shell-item-size:           var(--wact-sys-typeface-body-medium-size);

      /* Color palette */
      --wact-comp-app-shell-container-color:     var(--wact-sys-color-background);
      --wact-comp-app-shell-on-container-color:  var(--wact-sys-color-on-background);
      --wact-comp-app-shell-nav-color:           var(--wact-sys-color-nav);
      --wact-comp-app-shell-on-nav-color:        var(--wact-sys-color-on-nav);
      --wact-comp-app-shell-item-color:          var(--wact-sys-color-on-nav-variant);
      --wact-comp-app-shell-item-color-hover:    var(--wact-sys-color-nav-hover);
      --wact-comp-app-shell-current-color:       var(--wact-sys-color-nav-current);
      --wact-comp-app-shell-on-current-color:    var(--wact-sys-color-on-nav);
      --wact-comp-app-shell-scrim-color:         var(--wact-sys-color-overlay);
      /* Inside the navy nav the focus ring is white, as primary would not show against it. */
      --wact-comp-app-shell-focus-color:         var(--wact-sys-color-on-nav);

      /* Elevation */
      --wact-comp-app-shell-drawer-elevation:    var(--wact-sys-elevation-level2);
      --wact-comp-app-shell-drawer-zindex:       var(--wact-sys-zindex-overlay);

      /* Motion */
      --wact-comp-app-shell-duration:            var(--wact-sys-motion-duration-medium1);
      --wact-comp-app-shell-item-duration:       var(--wact-sys-motion-duration-short1);
      --wact-comp-app-shell-easing:              var(--wact-sys-motion-easing-standard);

      background-color: var(--wact-comp-app-shell-container-color);
      color: var(--wact-comp-app-shell-on-container-color);
    }

    :host([hidden]) {
      display: none;
    }

    #frame {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto minmax(0, 1fr);
      height: 100%;
    }

    /* Skip link: off screen until it has keyboard focus, then above everything else. */
    #skip {
      position: absolute;
      inset-block-start: 0;
      inset-inline-start: 0;
      z-index: calc(var(--wact-comp-app-shell-drawer-zindex) + 1);
      display: flex;
      align-items: center;
      box-sizing: border-box;
      min-height: var(--wact-comp-app-shell-item-target-size);
      padding: 0 var(--wact-comp-app-shell-item-padding-inline);
      background-color: var(--wact-comp-app-shell-nav-color);
      color: var(--wact-comp-app-shell-on-nav-color);
      font-size: var(--wact-comp-app-shell-item-size);
      font-weight: var(--wact-sys-typeface-weight-bold);
      transform: translateY(-100%);
    }

    #skip:focus {
      transform: none;
    }

    /* Compact top bar: the menu button and the brand. */
    #bar {
      display: flex;
      align-items: center;
      min-height: var(--wact-comp-app-shell-bar-height);
      background-color: var(--wact-comp-app-shell-nav-color);
      color: var(--wact-comp-app-shell-on-nav-color);
      /* Transparent edges become visible lines in forced colours. */
      border-block-end: var(--wact-comp-app-shell-edge-width) solid transparent;
    }

    .header {
      display: flex;
      align-items: center;
      min-height: var(--wact-comp-app-shell-bar-height);
    }

    .brand {
      flex: 1;
      min-width: 0;
      padding-inline-end: var(--wact-comp-app-shell-item-padding-inline);
      font-size: var(--wact-comp-app-shell-brand-size);
      font-weight: var(--wact-sys-typeface-weight-bold);
      overflow-wrap: anywhere;
    }

    .icon-button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex: none;
      width: var(--wact-comp-app-shell-bar-height);
      height: var(--wact-comp-app-shell-bar-height);
      padding: 0;
      border: none;
      background: none;
      color: inherit;
      cursor: pointer;
      --wact-comp-icon-size: var(--wact-comp-app-shell-icon-size);
    }

    .icon-button:focus-visible,
    #skip:focus-visible,
    #nav ::slotted(:focus-visible) {
      outline: var(--wact-comp-app-shell-focus-width) solid var(--wact-comp-app-shell-focus-color);
      outline-offset: var(--wact-comp-app-shell-focus-offset);
    }

    /*
     * The navigation: one element, levitated as a drawer on compact widths and shown as a
     * sidebar on expanded ones. Closed, it slides out and then leaves the tab order.
     */
    #nav {
      position: absolute;
      inset-block: 0;
      inset-inline-start: 0;
      z-index: var(--wact-comp-app-shell-drawer-zindex);
      box-sizing: border-box;
      width: min(var(--wact-comp-app-shell-drawer-width), calc(100% - var(--wact-comp-app-shell-bar-height)));
      overflow-y: auto;
      background-color: var(--wact-comp-app-shell-nav-color);
      color: var(--wact-comp-app-shell-on-nav-color);
      border-inline-end: var(--wact-comp-app-shell-edge-width) solid transparent;
      transform: translateX(-100%);
      visibility: hidden;
      transition:
        transform var(--wact-comp-app-shell-duration) var(--wact-comp-app-shell-easing),
        visibility 0s linear var(--wact-comp-app-shell-duration);
    }

    :host(:dir(rtl)) #nav {
      transform: translateX(100%);
    }

    :host([drawer-open]) #nav {
      transform: none;
      visibility: visible;
      box-shadow: var(--wact-comp-app-shell-drawer-elevation);
      transition:
        transform var(--wact-comp-app-shell-duration) var(--wact-comp-app-shell-easing),
        visibility 0s;
    }

    #items {
      display: flex;
      flex-direction: column;
    }

    /* Nav items: author links, one per row; long labels wrap. */
    #nav ::slotted(*) {
      display: flex;
      align-items: center;
      box-sizing: border-box;
      min-height: var(--wact-comp-app-shell-item-target-size);
      padding: 0 var(--wact-comp-app-shell-item-padding-inline);
      color: var(--wact-comp-app-shell-item-color);
      font-size: var(--wact-comp-app-shell-item-size);
      text-decoration: none;
      overflow-wrap: anywhere;
      transition: background-color var(--wact-comp-app-shell-item-duration) var(--wact-comp-app-shell-easing);
    }

    #nav ::slotted(:hover) {
      background-color: var(--wact-comp-app-shell-item-color-hover);
      color: var(--wact-comp-app-shell-on-nav-color);
    }

    #nav ::slotted([aria-current="page"]) {
      background-color: var(--wact-comp-app-shell-current-color);
      color: var(--wact-comp-app-shell-on-current-color);
      font-weight: var(--wact-sys-typeface-weight-bold);
    }

    /* Shares the drawer's layer and comes before it in the markup, so it sits beneath. */
    #scrim {
      position: absolute;
      inset: 0;
      z-index: var(--wact-comp-app-shell-drawer-zindex);
      background-color: var(--wact-comp-app-shell-scrim-color);
      opacity: 0;
      visibility: hidden;
      transition:
        opacity var(--wact-comp-app-shell-duration) var(--wact-comp-app-shell-easing),
        visibility 0s linear var(--wact-comp-app-shell-duration);
    }

    :host([drawer-open]) #scrim {
      opacity: 1;
      visibility: visible;
      transition:
        opacity var(--wact-comp-app-shell-duration) var(--wact-comp-app-shell-easing),
        visibility 0s;
    }

    #content {
      overflow: auto;
      outline: none;
    }

    /* Expanded: a persistent sidebar beside the content; no menu button, drawer or scrim. */
    @container wact-app-shell (min-width: ${APP_SHELL_EXPANDED_MIN_WIDTH}px) {
      #frame {
        grid-template-columns: var(--wact-comp-app-shell-sidebar-width) minmax(0, 1fr);
        grid-template-rows: minmax(0, 1fr);
      }

      #bar,
      #close,
      #scrim {
        display: none;
      }

      #nav,
      :host([drawer-open]) #nav,
      :host(:dir(rtl)) #nav {
        position: static;
        grid-column: 1;
        grid-row: 1;
        width: auto;
        transform: none;
        visibility: visible;
        box-shadow: none;
        transition: none;
      }

      #nav .brand {
        padding-inline-start: var(--wact-comp-app-shell-item-padding-inline);
      }

      #content {
        grid-column: 2;
        grid-row: 1;
      }
    }

    @media (forced-colors: active) {
      #nav ::slotted([aria-current="page"]) {
        forced-color-adjust: none;
        background-color: Highlight;
        color: HighlightText;
      }
    }
  </style>
  <a id="skip" part="skip-link" href="#content">${SKIP_LABEL}</a>
  <div id="frame">
    <header id="bar" part="bar">
      <button id="menu" class="icon-button" part="menu-button" type="button"
        aria-label="${OPEN_LABEL}" aria-controls="nav" aria-expanded="false">
        <wact-icon icon="menu" aria-hidden="true"></wact-icon>
      </button>
      <span class="brand" part="brand"></span>
    </header>
    <div id="scrim" part="scrim" aria-hidden="true"></div>
    <nav id="nav" part="nav" aria-label="${DEFAULT_NAV_LABEL}">
      <div class="header">
        <button id="close" class="icon-button" part="close-button" type="button"
          aria-label="${CLOSE_LABEL}">
          <wact-icon icon="x" aria-hidden="true"></wact-icon>
        </button>
        <span class="brand" part="brand"></span>
      </div>
      <div id="items"><slot name="nav"></slot></div>
    </nav>
    <main id="content" part="content" tabindex="-1"><slot></slot></main>
  </div>
`;

export interface NavSelectDetail {
  /** The item's `data-value`, else its `href`, else its text. */
  value: string;
  /** The item's `href`, or an empty string. */
  href: string;
}

/**
 * The responsive frame around every page: a navigation, a brand and the active view.
 *
 * Narrower than 768 px (the shell's own width), a top bar shows a menu button and the brand,
 * and the navigation is a drawer that slides in over a scrim. From 768 px the same navigation
 * is a persistent sidebar and the bar is hidden. The navigation is one element, restyled and
 * never moved.
 *
 * Nav items are the author's links in the `nav` slot. The item whose value matches `active`
 * gets `aria-current="page"` and the current-item look; without `active`, an authored
 * `aria-current` is left alone. An item's value is its `data-value`, else its `href`, else its
 * text. Activating an item fires `nav-select`; cancel it to stop the link's own navigation (for
 * example to route in place). The shell does not move `active` itself: set it from the route.
 *
 * Drawer: the menu button opens it and focus moves to the first item; Escape, the close button
 * or the scrim close it and focus returns to the menu button. While it is open the bar and the
 * content are inert, so Tab stays in the drawer. Choosing an item closes it and focuses the
 * content.
 *
 * Attributes: `active` (an item's value), `drawer-open`, `brand` (the app name),
 * `nav-label` (the navigation landmark's name, default "Main").
 * Slots: default (the active view, inside `<main>`), `nav` (links).
 * Event (bubbles, not composed, cancelable): `nav-select` with `{ value, href }`.
 *
 * Accessibility: a "Skip to content" link is the first focusable element. The shell provides
 * the `header`, `nav` and `main` landmarks, so views inside it should not add another `main`.
 */
export class WACTAppShell extends HTMLElement {
  static readonly tagName = 'wact-app-shell' as const;

  readonly root: ShadowRoot;

  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;
  private _expanded = false;
  private _resizeObserver: ResizeObserver | null = null;
  private readonly _observer = new MutationObserver(() => this.syncItems());

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));

    this.el('menu').addEventListener('click', () => this.openDrawer());
    this.el('close').addEventListener('click', () => this.closeDrawer());
    this.el('scrim').addEventListener('click', () => this.closeDrawer());
    this.el('skip').addEventListener('click', (e) => {
      e.preventDefault();
      this.focusContent();
    });
    this.navSlot.addEventListener('slotchange', () => this.syncItems());
    // On the host, so clicks and keys from the slotted links count.
    this.addEventListener('click', (e) => this.onClick(e));
    this.addEventListener('keydown', (e) => this.onKeyDown(e));
  }

  static get observedAttributes(): string[] {
    return ['active', 'drawer-open', 'brand', 'nav-label'];
  }

  /** Reads an item's value: `data-value`, else `href`, else its text. */
  static valueOf(item: Element): string {
    return (
      item.getAttribute('data-value') ??
      item.getAttribute('href') ??
      (item.textContent ?? '').trim()
    );
  }

  /** The nav items, in order. */
  get items(): HTMLElement[] {
    return this.navSlot
      .assignedElements({ flatten: true })
      .filter((item): item is HTMLElement => item instanceof HTMLElement);
  }

  /** The current item's value: `active`, else the value of an item marked current. */
  get active(): string {
    const active = this.getAttribute('active');
    if (active !== null) return active;
    const current = this.items.find((item) => item.getAttribute('aria-current') === 'page');
    return current ? WACTAppShell.valueOf(current) : '';
  }

  set active(value: string) {
    this.setAttribute('active', value);
  }

  get drawerOpen(): boolean {
    return this.hasAttribute('drawer-open');
  }

  set drawerOpen(value: boolean) {
    this.toggleAttribute('drawer-open', value);
  }

  get brand(): string {
    return this.getAttribute('brand') ?? '';
  }

  set brand(value: string) {
    this.setAttribute('brand', value);
  }

  get navLabel(): string {
    return this.getAttribute('nav-label') || DEFAULT_NAV_LABEL;
  }

  set navLabel(value: string) {
    this.setAttribute('nav-label', value);
  }

  /** True when the shell is wide enough for the persistent sidebar. */
  get expanded(): boolean {
    return this._expanded;
  }

  /** Opens the drawer (compact widths only) and focuses its first item. */
  openDrawer(): void {
    if (this._expanded) return;
    this.drawerOpen = true;
  }

  /** Closes the drawer; focus inside it returns to the menu button. */
  closeDrawer(): void {
    this.drawerOpen = false;
  }

  /** Moves focus to the content area. */
  focusContent(): void {
    this.el('content').focus();
  }

  private get navSlot(): HTMLSlotElement {
    return this.root.querySelector('slot[name="nav"]') as HTMLSlotElement;
  }

  private el<T extends HTMLElement = HTMLElement>(id: string): T {
    return this.root.getElementById(id) as T;
  }

  private onClick(e: MouseEvent): void {
    const item = this.items.find((candidate) => e.composedPath().includes(candidate));
    if (!item) return;
    const detail: NavSelectDetail = {
      value: WACTAppShell.valueOf(item),
      href: item.getAttribute('href') ?? '',
    };
    const allowed = this.dispatchEvent(
      new CustomEvent<NavSelectDetail>('nav-select', {
        detail,
        bubbles: true,
        composed: false,
        cancelable: true,
      }),
    );
    if (!allowed) e.preventDefault();
    if (this.drawerOpen) {
      this.closeDrawer();
      this.focusContent();
    }
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || !this.drawerOpen || this._expanded) return;
    e.preventDefault();
    this.closeDrawer();
  }

  /** Called with the shell's width; switches between the drawer and the sidebar. */
  private setWidth(width: number): void {
    const expanded = width >= APP_SHELL_EXPANDED_MIN_WIDTH;
    if (expanded === this._expanded) return;
    this._expanded = expanded;
    // A drawer left open does not carry over to the sidebar (syncDrawer closes it).
    this.syncDrawer(false);
  }

  /** Sets the inert parts and the menu button's state; `moveFocus` after a user change. */
  private syncDrawer(moveFocus: boolean): void {
    // The sidebar has no drawer to open.
    if (this._expanded && this.drawerOpen) {
      this.drawerOpen = false;
      return;
    }
    const open = this.drawerOpen;
    const navHadFocus = this.navHasFocus();
    this.el('menu').setAttribute('aria-expanded', String(open));
    this.el('nav').toggleAttribute('inert', !this._expanded && !open);
    this.el('bar').toggleAttribute('inert', open);
    this.el('content').toggleAttribute('inert', open);
    if (!moveFocus || this._expanded) return;
    if (open) (this.items[0] ?? this.el('close')).focus();
    else if (navHadFocus) this.el('menu').focus();
  }

  /** True when focus is on the close button or a nav item. */
  private navHasFocus(): boolean {
    const inShadow = this.root.activeElement;
    if (inShadow && this.el('nav').contains(inShadow)) return true;
    const active = document.activeElement;
    return active !== null && this.items.some((item) => item === active || item.contains(active));
  }

  private syncItems(): void {
    const active = this.getAttribute('active');
    if (active === null) return;
    for (const item of this.items) {
      if (WACTAppShell.valueOf(item) === active) item.setAttribute('aria-current', 'page');
      else if (item.getAttribute('aria-current') === 'page') item.removeAttribute('aria-current');
    }
  }

  private syncBrand(): void {
    for (const brand of this.root.querySelectorAll('.brand')) brand.textContent = this.brand;
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return;
    switch (name) {
      case 'active':
        this.syncItems();
        break;
      case 'drawer-open':
        this.syncDrawer(this._initialized && this.isConnected);
        break;
      case 'brand':
        this.syncBrand();
        break;
      case 'nav-label':
        this.el('nav').setAttribute('aria-label', this.navLabel);
        break;
    }
  }

  connectedCallback(): void {
    this._observer.observe(this, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-value', 'href', 'slot'],
    });
    if (typeof ResizeObserver === 'function' && !this._resizeObserver) {
      this._resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[entries.length - 1];
        if (entry) this.setWidth(entry.contentRect.width);
      });
    }
    this._resizeObserver?.observe(this);
    if (this._initialized) return;
    this._initialized = true;
    this.syncBrand();
    this.syncDrawer(false);
    this.syncItems();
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

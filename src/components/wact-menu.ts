import {
  COLOR_CSS,
  ELEVATION_CSS,
  LAYOUT_CSS,
  MOTION_CSS,
  SHAPE_CSS,
  SPACING_CSS,
} from '../styles/index.js';
import type { MenuItemActivateDetail, WACTMenuItem } from './wact-menu-item.js';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${ELEVATION_CSS}
    ${LAYOUT_CSS}
    ${MOTION_CSS}
    ${SHAPE_CSS}
    ${SPACING_CSS}

    :host {
      /* Layout */
      position: relative;
      display: inline-block;
      --wact-comp-menu-offset:               var(--wact-sys-spacing-xs);
      --wact-comp-menu-padding:              var(--wact-sys-spacing-xs);
      --wact-comp-menu-min-width:            var(--wact-ref-layout-px-192);
      --wact-comp-menu-max-width:            var(--wact-ref-layout-px-320);
      --wact-comp-menu-separator-width:      var(--wact-ref-layout-px-1);
      --wact-comp-menu-layer:                var(--wact-sys-zindex-dropdown);

      /* Color palette */
      --wact-comp-menu-container-color:      var(--wact-sys-color-surface);
      --wact-comp-menu-separator-color:      var(--wact-sys-color-outline);

      /* Elevation */
      --wact-comp-menu-container-elevation:  var(--wact-sys-elevation-level1);

      /* Shape */
      --wact-comp-menu-container-shape:      var(--wact-sys-shape-corner-small);

      /* Motion */
      --wact-comp-menu-duration:             var(--wact-sys-motion-duration-short1);
      --wact-comp-menu-easing:               var(--wact-sys-motion-easing-standard);
    }

    :host([hidden]) {
      display: none;
    }

    #trigger {
      display: inline-block;
    }

    /*
     * Below the trigger, right-aligned to it by default. The popup stays rendered while closed,
     * hidden with visibility (so its items are neither focusable nor read) and faded, so it
     * never appears or disappears instantly.
     */
    #menu {
      /* Layout */
      position: absolute;
      top: calc(100% + var(--wact-comp-menu-offset));
      right: 0;
      z-index: var(--wact-comp-menu-layer);
      box-sizing: border-box;
      min-width: var(--wact-comp-menu-min-width);
      max-width: var(--wact-comp-menu-max-width);
      width: max-content;
      padding: var(--wact-comp-menu-padding);
      outline: none;

      /* Color palette */
      background-color: var(--wact-comp-menu-container-color);

      /* Elevation */
      box-shadow: var(--wact-comp-menu-container-elevation);

      /* Shape */
      border-radius: var(--wact-comp-menu-container-shape);

      /* Motion */
      visibility: hidden;
      opacity: 0;
      transform: translateY(calc(-1 * var(--wact-comp-menu-offset)));
      transition:
        opacity var(--wact-comp-menu-duration) var(--wact-comp-menu-easing),
        transform var(--wact-comp-menu-duration) var(--wact-comp-menu-easing),
        visibility 0s linear var(--wact-comp-menu-duration);
    }

    #menu.up {
      top: auto;
      bottom: calc(100% + var(--wact-comp-menu-offset));
      transform: translateY(var(--wact-comp-menu-offset));
    }

    /* Near the left edge of the viewport it aligns to the trigger's left edge instead. */
    #menu.start {
      right: auto;
      left: 0;
    }

    :host([open]) #menu {
      visibility: visible;
      opacity: 1;
      transform: none;
      transition:
        opacity var(--wact-comp-menu-duration) var(--wact-comp-menu-easing),
        transform var(--wact-comp-menu-duration) var(--wact-comp-menu-easing),
        visibility 0s;
    }

    #menu ::slotted(hr) {
      margin: var(--wact-comp-menu-padding) 0;
      border: none;
      border-top: var(--wact-comp-menu-separator-width) solid var(--wact-comp-menu-separator-color);
    }
  </style>
  <span id="trigger" part="trigger"><slot name="trigger"></slot></span>
  <div id="menu" part="menu" role="menu" tabindex="-1"><slot></slot></div>
`;

export interface MenuSelectDetail {
  value: string;
}

const ITEM_SELECTOR = 'wact-menu-item';

/**
 * A menu anchored to a trigger. The popup is `role="menu"`; its items are `wact-menu-item`,
 * and a slotted `<hr>` becomes `role="separator"`. The trigger gets `aria-haspopup="menu"` and
 * `aria-expanded`, and names the popup.
 *
 * Opening: clicking the trigger, or ↓ (first item) / ↑ (last item) on it, or `show()` or the
 * `open` attribute. Focus moves to the first enabled item. It opens below the trigger,
 * right-aligned to it, and flips above when there is no room below.
 *
 * Inside: ↑ / ↓ move (wrapping), Home / End jump, and a letter jumps to the next item starting
 * with it; disabled items are skipped. Enter / Space (or a click) choose an item: the menu
 * closes, focus returns to the trigger and `menu-select` fires. Escape or Tab closes and
 * returns focus to the trigger; an outside click closes, and returns focus to the trigger only
 * when the click did not move it elsewhere.
 *
 * Slots: `trigger` (one button; an icon-only one needs an accessible label), default
 * (`wact-menu-item`, `hr`).
 * Event (bubbles, not composed): `menu-select` with `{ value }`.
 */
export class WACTMenu extends HTMLElement {
  static readonly tagName = 'wact-menu' as const;

  readonly root: ShadowRoot;

  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;
  /** Which item to focus when the menu opens: the first, or the last (opened with ↑). */
  private _focusOnOpen: 'first' | 'last' = 'first';
  private _observer = new MutationObserver(() => this.syncSeparators());
  private readonly _onOutsidePointer = (e: PointerEvent): void => this.onOutsidePointer(e);

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));

    this.triggerSlot.addEventListener('slotchange', () => this.syncTrigger());
    // On the host, so events from slotted content count wherever they are dispatched.
    this.addEventListener('click', (e) => this.onTriggerClick(e));
    this.addEventListener('keydown', (e) => {
      if (this.fromTrigger(e)) {
        this.onTriggerKeyDown(e);
      } else {
        this.onMenuKeyDown(e);
      }
    });
    this.addEventListener('menu-item-activate', (e) => this.onItemActivate(e));
  }

  static get observedAttributes(): string[] {
    return ['open'];
  }

  get open(): boolean {
    return this.hasAttribute('open');
  }

  set open(value: boolean) {
    this.toggleAttribute('open', value);
  }

  /** The element in the `trigger` slot. */
  get trigger(): HTMLElement | null {
    return (this.triggerSlot.assignedElements({ flatten: true })[0] as HTMLElement) ?? null;
  }

  /** This menu's items, in order. */
  get items(): WACTMenuItem[] {
    return Array.from(this.querySelectorAll<WACTMenuItem>(ITEM_SELECTOR)).filter(
      (item) => item.closest('wact-menu') === this,
    );
  }

  private get enabledItems(): WACTMenuItem[] {
    return this.items.filter((item) => !item.disabled && !item.hidden);
  }

  private get triggerSlot(): HTMLSlotElement {
    return this.root.querySelector('slot[name="trigger"]') as HTMLSlotElement;
  }

  private el(id: string): HTMLElement {
    return this.root.getElementById(id) as HTMLElement;
  }

  /** Opens the menu and focuses its first enabled item. */
  show(): void {
    this._focusOnOpen = 'first';
    this.open = true;
  }

  /** Closes the menu. With `returnFocus`, focus goes back to the trigger. */
  close(returnFocus = true): void {
    if (!this.open) return;
    this.open = false;
    if (returnFocus) this.trigger?.focus();
  }

  private focusIsInside(): boolean {
    const active = document.activeElement;
    return !!active && active !== this && this.contains(active) && active !== this.trigger;
  }

  /** The trigger names the popup and announces it; `aria-labelledby` cannot cross the shadow root. */
  private syncTrigger(): void {
    const trigger = this.trigger;
    const menu = this.el('menu');
    if (!trigger) {
      menu.removeAttribute('aria-label');
      return;
    }
    trigger.setAttribute('aria-haspopup', 'menu');
    trigger.setAttribute('aria-expanded', String(this.open));
    const label =
      trigger.getAttribute('aria-label') ||
      trigger.getAttribute('label') ||
      trigger.getAttribute('tooltip') ||
      trigger.textContent?.replace(/\s+/g, ' ').trim() ||
      '';
    if (label) {
      menu.setAttribute('aria-label', label);
    } else {
      menu.removeAttribute('aria-label');
    }
  }

  private syncSeparators(): void {
    for (const hr of this.querySelectorAll('hr')) {
      if (hr.closest('wact-menu') === this && !hr.hasAttribute('role')) {
        hr.setAttribute('role', 'separator');
      }
    }
  }

  private onOpenChange(): void {
    this.syncTrigger();
    if (this.open) {
      this.place();
      document.addEventListener('pointerdown', this._onOutsidePointer, true);
      const items = this.enabledItems;
      const target = this._focusOnOpen === 'last' ? items[items.length - 1] : items[0];
      // With nothing to focus, the popup itself takes focus so Escape still closes it.
      (target ?? this.el('menu')).focus();
    } else {
      document.removeEventListener('pointerdown', this._onOutsidePointer, true);
    }
    this._focusOnOpen = 'first';
  }

  /** Flips the popup above the trigger, or to its left edge, when it would leave the viewport. */
  private place(): void {
    const menu = this.el('menu');
    menu.classList.remove('up', 'start');
    const anchor = this.el('trigger').getBoundingClientRect();
    const popup = menu.getBoundingClientRect();
    const below = window.innerHeight - anchor.bottom;
    if (popup.height > below && anchor.top > below) menu.classList.add('up');
    if (anchor.right - popup.width < 0) menu.classList.add('start');
  }

  private fromTrigger(e: Event): boolean {
    return !!this.trigger && e.composedPath().includes(this.trigger);
  }

  private onTriggerClick(e: MouseEvent): void {
    if (!this.fromTrigger(e)) return;
    if (this.triggerDisabled()) return;
    if (this.open) {
      this.close();
    } else {
      this.show();
    }
  }

  private triggerDisabled(): boolean {
    return this.trigger?.hasAttribute('disabled') ?? true;
  }

  private onTriggerKeyDown(e: KeyboardEvent): void {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    if (this.triggerDisabled()) return;
    e.preventDefault();
    this._focusOnOpen = e.key === 'ArrowUp' ? 'last' : 'first';
    if (this.open) {
      this.onOpenChange();
    } else {
      this.open = true;
    }
  }

  /** The item that has focus, if any. */
  private currentItem(): WACTMenuItem | null {
    const active = document.activeElement;
    return this.items.find((item) => item === active) ?? null;
  }

  private onMenuKeyDown(e: KeyboardEvent): void {
    if (!this.open || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      this.close();
      return;
    }
    const items = this.enabledItems;
    if (items.length === 0) return;
    const index = items.indexOf(this.currentItem() as WACTMenuItem);
    let next: WACTMenuItem | undefined;
    switch (e.key) {
      case 'ArrowDown':
        next = items[(index + 1) % items.length];
        break;
      case 'ArrowUp':
        next = items[(index - 1 + items.length) % items.length];
        break;
      case 'Home':
        next = items[0];
        break;
      case 'End':
        next = items[items.length - 1];
        break;
      default:
        if (e.key.length === 1 && e.key.trim()) next = this.matchLetter(items, index, e.key);
        if (!next) return;
    }
    e.preventDefault();
    next.focus();
  }

  /** The next item after `index` whose label starts with `letter`, wrapping around. */
  private matchLetter(
    items: WACTMenuItem[],
    index: number,
    letter: string,
  ): WACTMenuItem | undefined {
    const wanted = letter.toLocaleLowerCase();
    for (let step = 1; step <= items.length; step++) {
      const item = items[(index + step + items.length) % items.length];
      if (item.textContent?.trim().toLocaleLowerCase().startsWith(wanted)) return item;
    }
    return undefined;
  }

  private onItemActivate(e: Event): void {
    const item = e.target as HTMLElement;
    if (item.closest('wact-menu') !== this) return;
    // The menu reports the choice itself, as menu-select.
    e.stopPropagation();
    const { value } = (e as CustomEvent<MenuItemActivateDetail>).detail;
    this.close();
    this.dispatchEvent(
      new CustomEvent<MenuSelectDetail>('menu-select', {
        detail: { value },
        bubbles: true,
        composed: false,
      }),
    );
  }

  private onOutsidePointer(e: PointerEvent): void {
    if (e.composedPath().includes(this)) return;
    const hadFocus = this.focusIsInside();
    this.close(false);
    if (!hadFocus) return;
    // Return focus to the trigger only if the click did not focus something else.
    setTimeout(() => {
      const active = document.activeElement;
      if (!active || active === document.body || this.contains(active)) this.trigger?.focus();
    }, 0);
  }

  attributeChangedCallback(
    attribute: string,
    previousValue: string | null,
    newValue: string | null,
  ): void {
    if (!this.root || !this.isConnected) return;
    if (attribute === 'open' && (previousValue === null) !== (newValue === null)) {
      this.onOpenChange();
    }
  }

  connectedCallback(): void {
    this._observer.observe(this, { childList: true, subtree: true });
    this.syncTrigger();
    this.syncSeparators();
    if (this.open) this.onOpenChange();
    if (this._initialized) return;
    this._initialized = true;

    if (!this._readyPromise) {
      this._readyPromise = new Promise((r) => (this._resolveReady = r));
    }
    this._resolveReady?.();
  }

  disconnectedCallback(): void {
    this._observer.disconnect();
    document.removeEventListener('pointerdown', this._onOutsidePointer, true);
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

import { COLOR_CSS, LAYOUT_CSS, SHAPE_CSS } from '../styles/index.js';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${LAYOUT_CSS}
    ${SHAPE_CSS}

    :host {
      /* Layout */
      display: block;
      --wact-comp-list-divider-width:   var(--wact-ref-layout-px-1);

      /* Color palette */
      --wact-comp-list-container-color: var(--wact-sys-color-surface);
      --wact-comp-list-divider-color:   var(--wact-sys-color-outline);

      /* Shape */
      --wact-comp-list-container-shape: var(--wact-sys-shape-corner-medium);

      /*
       * The divider the list draws above each row. It inherits into wact-list-group, which
       * draws it between its own items, so a group shows dividers only inside a list.
       */
      --wact-comp-list-divider: var(--wact-comp-list-divider-width) solid var(--wact-comp-list-divider-color);

      background-color: var(--wact-comp-list-container-color);
      border-radius: var(--wact-comp-list-container-shape);
    }

    :host([hidden]) {
      display: none;
    }

    ::slotted(:not(:first-child)) {
      border-top: var(--wact-comp-list-divider);
    }

    /*
     * The first and last rows take the list's corners, so their hover and focus states follow
     * them. The list does not clip its content, which would cut off tooltips in group bars.
     */
    ::slotted(:first-child) {
      border-start-start-radius: var(--wact-comp-list-container-shape);
      border-start-end-radius: var(--wact-comp-list-container-shape);
    }

    ::slotted(:last-child) {
      border-end-start-radius: var(--wact-comp-list-container-shape);
      border-end-end-radius: var(--wact-comp-list-container-shape);
    }
  </style>
  <slot></slot>
`;

/** What the list needs from a row it moves focus across (`wact-list-item` provides it). */
export interface ListFocusItem extends HTMLElement {
  readonly enabled: boolean;
  tabStop: boolean;
}

const ITEM_SELECTOR = 'wact-list-item';

/**
 * List container: the surface, the dividers between rows and `role="list"`. Rows are
 * `wact-list-item` and `wact-list-group` (whose items count as rows of this list too).
 *
 * Keyboard: the interactive items form one Tab stop (roving tabindex). Tab enters on the item
 * focused last (the first enabled item at first); ↑ / ↓ move focus, Home / End jump to the
 * ends, and Enter activates (the item fires `item-activate`). Disabled and hidden items are
 * skipped, and so are group bars; their actions stay ordinary Tab stops.
 *
 * Name it with `aria-label` or `aria-labelledby` when a page has more than one list.
 *
 * Slot: default (items and groups, or a `wact-empty-state` while there are none; the list
 * keeps `role="list"` with no items).
 */
export class WACTList extends HTMLElement {
  static readonly tagName = 'wact-list' as const;

  readonly root: ShadowRoot;

  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;
  /** The item Tab enters on. */
  private _current: ListFocusItem | null = null;
  private _observer = new MutationObserver(() => this.syncFocus());

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));
    this.addEventListener('keydown', (e) => this.onKeyDown(e));
    this.addEventListener('focusin', (e) => this.onFocusIn(e));
  }

  /** The interactive, enabled and visible items of this list, in order. */
  get focusableItems(): ListFocusItem[] {
    return Array.from(this.querySelectorAll<HTMLElement>(ITEM_SELECTOR)).filter(
      (item): item is ListFocusItem =>
        // Items of a list nested inside this one belong to that list.
        item.closest('wact-list') === this &&
        (item as Partial<ListFocusItem>).enabled === true &&
        !this.isHidden(item),
    );
  }

  private isHidden(node: HTMLElement): boolean {
    for (let el: HTMLElement | null = node; el && el !== this; el = el.parentElement) {
      if (el.hidden) return true;
    }
    return false;
  }

  /** Keeps exactly one item in the Tab order: the current one, or the first. */
  private syncFocus(): void {
    const items = this.focusableItems;
    if (!this._current || !items.includes(this._current)) this._current = items[0] ?? null;
    for (const item of this.querySelectorAll<HTMLElement>(ITEM_SELECTOR)) {
      if (item.closest('wact-list') !== this || !('tabStop' in item)) continue;
      const stop = item === this._current;
      // Only write on change: the setter re-renders the item.
      if ((item as ListFocusItem).tabStop !== stop) (item as ListFocusItem).tabStop = stop;
    }
  }

  /** The item an event came from, if it is one this list moves focus across. */
  private itemOf(e: Event): ListFocusItem | null {
    const items = this.focusableItems;
    for (const node of e.composedPath()) {
      if (node === this) break;
      if (items.includes(node as ListFocusItem)) return node as ListFocusItem;
    }
    return null;
  }

  private onFocusIn(e: FocusEvent): void {
    const item = this.itemOf(e);
    if (!item || item === this._current) return;
    this._current = item;
    this.syncFocus();
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const item = this.itemOf(e);
    if (!item) return;
    const items = this.focusableItems;
    const index = items.indexOf(item);
    let next: number;
    switch (e.key) {
      case 'ArrowDown':
        next = Math.min(index + 1, items.length - 1);
        break;
      case 'ArrowUp':
        next = Math.max(index - 1, 0);
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = items.length - 1;
        break;
      default:
        return;
    }
    // The page must not scroll, even at either end.
    e.preventDefault();
    this.focusItem(items[next]);
  }

  private focusItem(item: ListFocusItem): void {
    this._current = item;
    this.syncFocus();
    item.focus();
  }

  connectedCallback(): void {
    if (!this.hasAttribute('role')) this.setAttribute('role', 'list');
    this._observer.observe(this, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['interactive', 'disabled', 'hidden'],
    });
    this.syncFocus();
    // Items defined after the list upgrade without a DOM change, so sync once they exist.
    void customElements.whenDefined(ITEM_SELECTOR).then(() => this.syncFocus());
    if (this._initialized) return;
    this._initialized = true;

    if (!this._readyPromise) {
      this._readyPromise = new Promise((r) => (this._resolveReady = r));
    }
    this._resolveReady?.();
  }

  disconnectedCallback(): void {
    this._observer.disconnect();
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

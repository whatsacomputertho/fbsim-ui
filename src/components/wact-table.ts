import {
  COLOR_CSS,
  LAYOUT_CSS,
  MOTION_CSS,
  SHAPE_CSS,
  SPACING_CSS,
  TYPEFACE_CSS,
} from '../styles/index.js';
import type { TableSortDirection, WACTTh } from './wact-th.js';
import type { WACTTbody } from './wact-tbody.js';
import type { WACTTr } from './wact-tr.js';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${LAYOUT_CSS}
    ${MOTION_CSS}
    ${SHAPE_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}

    /*
     * Every part of the table reads these tokens: they inherit from here to the slotted
     * wact-thead, wact-tbody, wact-tr, wact-th and wact-td.
     */
    :host {
      /* Layout */
      display: block;
      font-family: var(--wact-sys-typeface-font-family);
      line-height: var(--wact-sys-typeface-line-height-body);
      color: var(--wact-comp-table-label-color);
      --wact-comp-table-cell-padding-block:   var(--wact-sys-spacing-xs);
      --wact-comp-table-cell-padding-inline:  var(--wact-sys-spacing-md);
      --wact-comp-table-target-size:          var(--wact-sys-layout-min-target-size);
      --wact-comp-table-sort-gap:             var(--wact-sys-spacing-xs);
      --wact-comp-table-sort-icon-size:       var(--wact-ref-layout-px-16);
      --wact-comp-table-focus-width:          var(--wact-ref-layout-px-2);
      --wact-comp-table-fade-width:           var(--wact-ref-layout-px-24);

      /* Typeface */
      --wact-comp-table-cell-size:            var(--wact-sys-typeface-body-medium-size);
      --wact-comp-table-header-size:          var(--wact-sys-typeface-body-small-size);
      --wact-comp-table-header-weight:        var(--wact-sys-typeface-weight-bold);

      /* Color palette */
      --wact-comp-table-container-color:      var(--wact-sys-color-surface);
      --wact-comp-table-row-color:            var(--wact-sys-color-surface);
      --wact-comp-table-row-color-alternate:  var(--wact-sys-color-surface-alternate);
      --wact-comp-table-row-color-hover:      var(--wact-sys-color-surface-container-pressed);
      --wact-comp-table-header-color:         var(--wact-sys-color-surface-container-pressed);
      --wact-comp-table-label-color:          var(--wact-sys-color-on-surface);
      --wact-comp-table-header-label-color:   var(--wact-sys-color-on-surface-variant);
      --wact-comp-table-sorted-label-color:   var(--wact-sys-color-on-surface);
      --wact-comp-table-muted-label-color:    var(--wact-sys-color-on-surface-variant);
      --wact-comp-table-focus-color:          var(--wact-sys-color-primary);

      /* Shape */
      --wact-comp-table-container-shape:      var(--wact-sys-shape-corner-medium);
      --wact-comp-table-focus-shape:          var(--wact-sys-shape-corner-extra-small);

      /* Motion (1 ms with reduced motion, from the motion tokens) */
      --wact-comp-table-sort-duration:        var(--wact-sys-motion-duration-medium1);
      --wact-comp-table-sort-easing:          var(--wact-sys-motion-easing-standard);
    }

    :host([hidden]) {
      display: none;
    }

    /* Long tables on desktop: 20 px rows of smaller text. */
    :host([dense]) {
      --wact-comp-table-cell-padding-block:   var(--wact-ref-layout-px-2);
      --wact-comp-table-cell-size:            var(--wact-sys-typeface-body-small-size);
    }

    :host([sticky-first]) {
      --wact-table-first-position: sticky;
      --wact-table-first-layer: 1;
    }

    #frame {
      position: relative;
    }

    /* Columns keep their minimum width; a narrow table scrolls inside its own region. */
    #region {
      overflow-x: auto;
      background-color: var(--wact-comp-table-container-color);
      border-radius: var(--wact-comp-table-container-shape);
      outline: none;
    }

    #region:focus-visible {
      outline: var(--wact-comp-table-focus-width) solid var(--wact-comp-table-focus-color);
      outline-offset: var(--wact-comp-table-focus-width);
    }

    #table {
      display: table;
      width: 100%;
      border-collapse: collapse;
    }

    /* A fade on the right edge shows there is more to scroll to. */
    #frame.more::after {
      content: '';
      position: absolute;
      top: 0;
      right: 0;
      bottom: 0;
      width: var(--wact-comp-table-fade-width);
      pointer-events: none;
      background: linear-gradient(to right, transparent, var(--wact-comp-table-container-color));
      border-radius: 0 var(--wact-comp-table-container-shape) var(--wact-comp-table-container-shape) 0;
    }

    .visually-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      margin: -1px;
      padding: 0;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
      border: 0;
    }

    [hidden] {
      display: none !important;
    }
  </style>
  <div id="frame" part="frame">
    <div id="region" part="region">
      <span id="caption" part="caption" class="visually-hidden"></span>
      <div id="table" part="table" role="table"><slot></slot></div>
      <div id="empty" part="empty" hidden><slot name="empty"></slot></div>
    </div>
  </div>
`;

export interface TableSortChangeDetail {
  /** The sorted column's index, counting cells from 0. */
  column: number;
  direction: TableSortDirection;
}

export interface TableRowActivateDetail {
  /** The row's `href`, or null for an `interactive` row. */
  href: string | null;
}

/**
 * A table written like HTML: `wact-table` holds `wact-thead` and `wact-tbody`, which hold
 * `wact-tr` rows of `wact-th` and `wact-td` cells. Each part ships its own CSS and ARIA role,
 * so the result is a real table with alternating rows, numeric alignment and the WACT look,
 * and no column-definition API. Keep these elements out of a native `<table>`: the HTML parser
 * moves unknown elements out of tables.
 *
 * Attributes:
 * - `caption`: the table's accessible name (not shown; put a visible title in a wact-section).
 * - `dense`: 20 px rows for long tables on desktop.
 * - `sticky-first`: the first column stays put while the table scrolls sideways.
 *
 * Slot `empty`: shown under the header, across the table, when no body has a row.
 *
 * Sorting: pressing a `sortable` header sorts by its column. A new column starts ascending, or
 * descending for a `numeric` one; pressing the sorted column reverses it. The table fires
 * `sort-change { column, direction }` (cancelable), marks the header and, unless the event was
 * cancelled, sorts the rows of each body by that column (`sort-value` when set, otherwise the
 * text; numbers as numbers). Cancel it to sort the rows yourself.
 *
 * Interactive rows (`href` or `interactive`) share one roving tab stop: Tab reaches the current
 * one, ↑ / ↓ move, Home / End jump, and Enter (or Space on an `interactive` row) or a click fires
 * `row-activate { href }` from the row. Unless that is cancelled, an `href` row then follows its
 * link.
 *
 * On narrow screens the table scrolls in its own region; while it overflows, the region is a
 * focusable `role="region"` named by the caption, so keyboard users can scroll it.
 * All events bubble and are not composed.
 */
export class WACTTable extends HTMLElement {
  static readonly tagName = 'wact-table' as const;

  readonly root: ShadowRoot;

  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;
  /** The interactive row that holds the tab stop. */
  private _current: WACTTr | null = null;
  private readonly _observer = new MutationObserver(() => this.sync());
  private _resizeObserver: ResizeObserver | null = null;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));

    // On the host, so events from slotted parts count wherever they are dispatched.
    this.addEventListener('click', (e) => this.onClick(e));
    this.addEventListener('keydown', (e) => this.onKeyDown(e));
    this.addEventListener('focusin', (e) => this.onFocusIn(e));
    this.el('region').addEventListener('scroll', () => this.syncOverflow());
    this.emptySlot.addEventListener('slotchange', () => this.syncEmpty());
  }

  static get observedAttributes(): string[] {
    return ['caption'];
  }

  get caption(): string {
    return this.getAttribute('caption') ?? '';
  }

  set caption(value: string) {
    if (value) this.setAttribute('caption', value);
    else this.removeAttribute('caption');
  }

  get dense(): boolean {
    return this.hasAttribute('dense');
  }

  set dense(value: boolean) {
    this.toggleAttribute('dense', value);
  }

  get stickyFirst(): boolean {
    return this.hasAttribute('sticky-first');
  }

  set stickyFirst(value: boolean) {
    this.toggleAttribute('sticky-first', value);
  }

  /** This table's bodies, in order. */
  get bodies(): WACTTbody[] {
    return this.ownParts<WACTTbody>('wact-tbody');
  }

  /** This table's header cells in its header rows, in order. */
  get headers(): WACTTh[] {
    return this.ownParts<WACTTh>('wact-thead wact-th');
  }

  /** The rows of every body, in order. */
  get rows(): WACTTr[] {
    return this.ownParts<WACTTr>('wact-tbody > wact-tr');
  }

  /** The rows that are one target (`href` or `interactive`), in order, skipping hidden ones. */
  get interactiveRows(): WACTTr[] {
    return this.rows.filter(
      (row) => (row.hasAttribute('href') || row.hasAttribute('interactive')) && !row.hidden,
    );
  }

  /**
   * Sorts by a column, as pressing its header does, but without an event. `column` counts cells
   * from 0; `direction` defaults to the header's next direction.
   */
  sortBy(column: number, direction?: TableSortDirection): void {
    const header = this.headerAt(column);
    const next = direction ?? (header ? WACTTable.nextDirection(header) : 'ascending');
    this.markSorted(header, next);
    this.sortRows(column, next, header?.hasAttribute('numeric') ?? false);
  }

  private el(id: string): HTMLElement {
    return this.root.getElementById(id) as HTMLElement;
  }

  private get emptySlot(): HTMLSlotElement {
    return this.root.querySelector('slot[name="empty"]') as HTMLSlotElement;
  }

  /** Descendants matching `selector` that belong to this table, not to a nested one. */
  private ownParts<T extends Element>(selector: string): T[] {
    return Array.from(this.querySelectorAll<T>(selector)).filter(
      (part) => part.closest('wact-table') === this,
    );
  }

  private static cellsOf(row: Element): Element[] {
    return Array.from(row.children).filter(
      (child) => child.localName === 'wact-td' || child.localName === 'wact-th',
    );
  }

  /** The header cell over a column, in the last header row. */
  private headerAt(column: number): WACTTh | null {
    const headerRows = this.ownParts<WACTTr>('wact-thead > wact-tr');
    const last = headerRows[headerRows.length - 1];
    return last ? ((WACTTable.cellsOf(last)[column] as WACTTh | undefined) ?? null) : null;
  }

  private static nextDirection(header: Element): TableSortDirection {
    const sort = header.getAttribute('sort');
    if (sort === 'ascending') return 'descending';
    if (sort === 'descending') return 'ascending';
    return header.hasAttribute('numeric') ? 'descending' : 'ascending';
  }

  /** Keeps the tab stop, empty state and overflow up to date. */
  private sync(): void {
    this.syncTabStop();
    this.syncEmpty();
    this.syncOverflow();
  }

  private syncCaption(): void {
    const caption = this.caption;
    this.el('caption').textContent = caption;
    const table = this.el('table');
    if (caption) table.setAttribute('aria-labelledby', 'caption');
    else table.removeAttribute('aria-labelledby');
    this.syncOverflow();
  }

  private syncEmpty(): void {
    const hasRows = this.rows.length > 0;
    const hasEmpty = this.emptySlot.assignedNodes().length > 0;
    this.el('empty').hidden = hasRows || !hasEmpty;
  }

  /** While the table overflows, its region is a named, focusable scroll area. */
  private syncOverflow(): void {
    const region = this.el('region');
    const overflowing = region.scrollWidth > region.clientWidth + 1;
    if (overflowing) {
      region.setAttribute('role', 'region');
      region.setAttribute('tabindex', '0');
      if (this.caption) region.setAttribute('aria-labelledby', 'caption');
      else region.removeAttribute('aria-labelledby');
    } else {
      region.removeAttribute('role');
      region.removeAttribute('tabindex');
      region.removeAttribute('aria-labelledby');
    }
    const more = region.scrollLeft + region.clientWidth < region.scrollWidth - 1;
    this.el('frame').classList.toggle('more', overflowing && more);
  }

  /** One interactive row is in the tab order: the current one, or the first. */
  private syncTabStop(): void {
    const rows = this.interactiveRows;
    if (!this._current || !rows.includes(this._current)) this._current = rows[0] ?? null;
    for (const row of this.rows) {
      if (rows.includes(row)) {
        row.setAttribute('tabindex', row === this._current ? '0' : '-1');
      } else if (row.hasAttribute('tabindex')) {
        row.removeAttribute('tabindex');
      }
    }
  }

  private markSorted(header: WACTTh | null, direction: TableSortDirection): void {
    for (const each of this.headers) {
      if (each === header) each.setAttribute('sort', direction);
      else each.removeAttribute('sort');
    }
  }

  /** Sorts the rows of each body by a column, keeping equal rows in their order. */
  private sortRows(column: number, direction: TableSortDirection, numeric: boolean): void {
    const factor = direction === 'ascending' ? 1 : -1;
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    for (const body of this.bodies) {
      const rows = Array.from(body.children).filter((child) => child.localName === 'wact-tr');
      const keyed = rows.map((row, index) => ({ row, index, key: WACTTable.sortKey(row, column) }));
      keyed.sort((a, b) => {
        const order = WACTTable.compare(a.key, b.key, numeric, collator);
        return order === 0 ? a.index - b.index : order * factor;
      });
      // Re-appending in order moves the rows without touching anything else in the body.
      for (const { row } of keyed) body.append(row);
    }
  }

  private static sortKey(row: Element, column: number): string {
    const cell = WACTTable.cellsOf(row)[column];
    if (!cell) return '';
    return cell.getAttribute('sort-value') ?? (cell.textContent ?? '').replace(/\s+/g, ' ').trim();
  }

  /** A number for text such as "1,842" or "63.9%", or null. */
  private static toNumber(text: string): number | null {
    const cleaned = text.replace(/[,%\s]/g, '');
    if (cleaned === '' || !/^[-+]?(\d+\.?\d*|\.\d+)$/.test(cleaned)) return null;
    return Number(cleaned);
  }

  private static compare(a: string, b: string, numeric: boolean, collator: Intl.Collator): number {
    const x = WACTTable.toNumber(a);
    const y = WACTTable.toNumber(b);
    if (x !== null && y !== null) return x - y;
    // In a numeric column, blanks and words sort after the numbers.
    if (numeric && (x !== null) !== (y !== null)) return x !== null ? -1 : 1;
    return collator.compare(a, b);
  }

  /** The part of ours of a given tag on an event's path, if any. */
  private partOf<T extends Element>(e: Event, tag: string): T | null {
    for (const node of e.composedPath()) {
      if (node === this) break;
      if (node instanceof Element && node.localName === tag) {
        return node.closest('wact-table') === this ? (node as T) : null;
      }
    }
    return null;
  }

  private onClick(e: MouseEvent): void {
    const header = this.partOf<WACTTh>(e, 'wact-th');
    if (header && header.sortButton && e.composedPath().includes(header.sortButton)) {
      this.requestSort(header);
      return;
    }
    const row = this.partOf<WACTTr>(e, 'wact-tr');
    if (row && this.interactiveRows.includes(row)) {
      this.makeCurrent(row);
      this.activate(row);
    }
  }

  private requestSort(header: WACTTh): void {
    const headerRow = header.parentElement;
    const column = headerRow ? WACTTable.cellsOf(headerRow).indexOf(header) : -1;
    if (column < 0) return;
    const direction = WACTTable.nextDirection(header);
    const event = new CustomEvent<TableSortChangeDetail>('sort-change', {
      detail: { column, direction },
      bubbles: true,
      composed: false,
      cancelable: true,
    });
    const proceed = this.dispatchEvent(event);
    // The header shows the new order either way; a cancelled event leaves the rows to the host.
    this.markSorted(header, direction);
    if (proceed) this.sortRows(column, direction, header.hasAttribute('numeric'));
  }

  private activate(row: WACTTr): void {
    const href = row.getAttribute('href');
    const event = new CustomEvent<TableRowActivateDetail>('row-activate', {
      detail: { href },
      bubbles: true,
      composed: false,
      cancelable: true,
    });
    if (row.dispatchEvent(event) && href) window.location.assign(href);
  }

  private makeCurrent(row: WACTTr): void {
    if (this._current === row) return;
    this._current = row;
    this.syncTabStop();
  }

  private onFocusIn(e: FocusEvent): void {
    const row = this.partOf<WACTTr>(e, 'wact-tr');
    if (row && this.interactiveRows.includes(row)) this.makeCurrent(row);
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    // Only keys pressed on a row itself; a sort button handles its own keys.
    const row = e.composedPath()[0];
    if (!(row instanceof Element) || row.localName !== 'wact-tr') return;
    const rows = this.interactiveRows;
    const index = rows.indexOf(row as WACTTr);
    if (index < 0) return;
    let next: WACTTr | undefined;
    switch (e.key) {
      case 'ArrowDown':
        next = rows[Math.min(index + 1, rows.length - 1)];
        break;
      case 'ArrowUp':
        next = rows[Math.max(index - 1, 0)];
        break;
      case 'Home':
        next = rows[0];
        break;
      case 'End':
        next = rows[rows.length - 1];
        break;
      case 'Enter':
        e.preventDefault();
        this.activate(rows[index]);
        return;
      case ' ':
        // Space presses a button-like row; on a link row it scrolls, as on a link.
        if (row.hasAttribute('href')) return;
        e.preventDefault();
        this.activate(rows[index]);
        return;
      default:
        return;
    }
    e.preventDefault();
    this.makeCurrent(next);
    next.focus();
  }

  attributeChangedCallback(
    _attribute: string,
    _previousValue: string | null,
    _newValue: string | null,
  ): void {
    if (!this.root) return;
    this.syncCaption();
  }

  connectedCallback(): void {
    this._observer.observe(this, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['href', 'interactive', 'hidden'],
    });
    if (typeof ResizeObserver !== 'undefined' && !this._resizeObserver) {
      this._resizeObserver = new ResizeObserver(() => this.syncOverflow());
      this._resizeObserver.observe(this.el('region'));
      this._resizeObserver.observe(this.el('table'));
    }
    this.syncCaption();
    this.sync();
    if (this._initialized) return;
    this._initialized = true;

    if (!this._readyPromise) {
      this._readyPromise = new Promise((r) => (this._resolveReady = r));
    }
    this._resolveReady?.();
  }

  disconnectedCallback(): void {
    this._observer.disconnect();
    this._resizeObserver?.disconnect();
    this._resizeObserver = null;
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

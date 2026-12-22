import { TABLE_CELL_CSS } from './wact-td.js';

/** The order of a sorted column. */
export type TableSortDirection = 'ascending' | 'descending';

const DIRECTIONS: readonly TableSortDirection[] = ['ascending', 'descending'];

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${TABLE_CELL_CSS}

    /* A column header: small, bold, muted and upper case (CSS only, so it reads as words). */
    :host(:not([scope="row"])) {
      font-size: var(--wact-comp-table-header-size);
      font-weight: var(--wact-comp-table-header-weight);
      color: var(--wact-comp-table-header-label-color);
      text-transform: uppercase;
      white-space: nowrap;
    }

    :host([sort]) {
      color: var(--wact-comp-table-sorted-label-color);
    }

    /* The sort button fills the cell's height so it is a full-size target. */
    :host([sortable]) {
      padding-block: 0;
    }

    #sort {
      display: inline-flex;
      align-items: center;
      gap: var(--wact-comp-table-sort-gap);
      box-sizing: border-box;
      width: 100%;
      min-height: var(--wact-comp-table-target-size);
      margin: 0;
      padding: 0;
      font: inherit;
      color: inherit;
      text-align: inherit;
      text-transform: inherit;
      letter-spacing: inherit;
      background: none;
      border: none;
      border-radius: var(--wact-comp-table-focus-shape);
      cursor: pointer;
    }

    :host([numeric]) #sort {
      justify-content: flex-end;
    }

    /* The focus ring sits inside the header cell. */
    #sort:focus-visible {
      outline: var(--wact-comp-table-focus-width) solid var(--wact-comp-table-focus-color);
      outline-offset: 0;
    }

    /*
     * An exact square with the arrow at its centre, centred on the label: flipping turns the
     * arrow in place instead of moving it up or down.
     */
    #icon {
      display: flex;
      flex: none;
      align-items: center;
      justify-content: center;
      width: var(--wact-comp-table-sort-icon-size);
      height: var(--wact-comp-table-sort-icon-size);
      line-height: 0;
      transform-origin: center;
      transition: transform var(--wact-comp-table-sort-duration) var(--wact-comp-table-sort-easing);
      --wact-comp-icon-size: var(--wact-comp-table-sort-icon-size);
    }

    #icon wact-icon {
      display: block;
    }

    /* Ascending turns the arrow over; the change animates as a flip. */
    :host([sort="ascending"]) #icon {
      transform: rotate(180deg);
    }

    [hidden] {
      display: none !important;
    }
  </style>
  <button id="sort" part="sort" type="button" hidden>
    <span id="icon" part="sort-icon" aria-hidden="true" hidden><wact-icon icon="chevron-down"></wact-icon></span>
  </button>
  <span id="content" part="content"><slot></slot></span>
`;

/**
 * A header cell of a `wact-table`, written like `<th>`: `role="columnheader"`, or `rowheader`
 * with `scope="row"`. Column headers are small, bold, muted and upper case; row headers look
 * like data and name their row for screen readers.
 *
 * Attributes:
 * - `numeric`: right-aligned, as on the column's cells.
 * - `sortable`: the header holds a button; the table sorts its column when it is pressed.
 * - `sort`: `ascending` or `descending` on the sorted column; sets `aria-sort` and shows the
 *   arrow (▲ / ▼). The table sets it when the user sorts.
 * - `scope`: `row` for a row header.
 *
 * Slot: default (the label).
 */
export class WACTTh extends HTMLElement {
  static readonly tagName = 'wact-th' as const;

  readonly root: ShadowRoot;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));
  }

  static get observedAttributes(): string[] {
    return ['sortable', 'sort', 'scope'];
  }

  get numeric(): boolean {
    return this.hasAttribute('numeric');
  }

  set numeric(value: boolean) {
    this.toggleAttribute('numeric', value);
  }

  get sortable(): boolean {
    return this.hasAttribute('sortable');
  }

  set sortable(value: boolean) {
    this.toggleAttribute('sortable', value);
  }

  /** The column's sort order, or null when it is not sorted. */
  get sort(): TableSortDirection | null {
    const sort = this.getAttribute('sort') as TableSortDirection | null;
    return sort && DIRECTIONS.includes(sort) ? sort : null;
  }

  set sort(value: TableSortDirection | null) {
    if (value) this.setAttribute('sort', value);
    else this.removeAttribute('sort');
  }

  get scope(): string {
    return this.getAttribute('scope') ?? '';
  }

  set scope(value: string) {
    if (value) this.setAttribute('scope', value);
    else this.removeAttribute('scope');
  }

  /** The sort button, while the header is sortable. */
  get sortButton(): HTMLButtonElement | null {
    const button = this.root.getElementById('sort') as HTMLButtonElement;
    return button.hidden ? null : button;
  }

  /** Focuses the sort button when there is one. */
  override focus(options?: FocusOptions): void {
    if (this.sortButton) this.sortButton.focus(options);
    else super.focus(options);
  }

  /** The label moves into the button while sortable, so the button is named by it. */
  private sync(): void {
    const button = this.root.getElementById('sort') as HTMLButtonElement;
    const content = this.root.getElementById('content') as HTMLElement;
    const icon = this.root.getElementById('icon') as HTMLElement;
    const slot = this.root.querySelector('slot') as HTMLSlotElement;
    const sortable = this.sortable && this.scope !== 'row';
    if (sortable) {
      button.insertBefore(slot, icon);
    } else {
      content.append(slot);
    }
    button.hidden = !sortable;
    content.hidden = sortable;

    const sort = sortable ? this.sort : null;
    icon.hidden = !sort;
    if (sort) this.setAttribute('aria-sort', sort);
    else this.removeAttribute('aria-sort');
    this.setAttribute('role', this.scope === 'row' ? 'rowheader' : 'columnheader');
  }

  attributeChangedCallback(
    _attribute: string,
    _previousValue: string | null,
    _newValue: string | null,
  ): void {
    if (!this.root) return;
    this.sync();
  }

  connectedCallback(): void {
    this.sync();
  }
}

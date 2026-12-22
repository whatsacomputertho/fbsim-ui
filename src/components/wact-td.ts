/** Cell styles shared by wact-td and wact-th; values come from the table's tokens. */
export const TABLE_CELL_CSS = `
  :host {
    display: table-cell;
    box-sizing: border-box;
    height: var(--wact-table-cell-min-height, auto);
    padding: var(--wact-comp-table-cell-padding-block) var(--wact-comp-table-cell-padding-inline);
    vertical-align: middle;
    text-align: start;
    font-size: var(--wact-comp-table-cell-size);
    background-color: var(--wact-table-row-bg, transparent);
  }

  :host([hidden]) {
    display: none;
  }

  /* Numbers line up at the right in columns of tabular figures. */
  :host([numeric]) {
    text-align: end;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  /* With sticky-first, the first cell of every row stays put while the table scrolls. */
  :host(:first-child) {
    position: var(--wact-table-first-position, static);
    left: 0;
    z-index: var(--wact-table-first-layer, auto);
  }
`;

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${TABLE_CELL_CSS}
  </style>
  <slot></slot>
`;

/**
 * A data cell of a `wact-table`, written like `<td>`: `role="cell"`. Holds any markup, such as a
 * `wact-team-identity`.
 *
 * Attributes:
 * - `numeric`: right-aligned tabular figures; put it on every cell of the column and its header.
 * - `sort-value`: what sorting compares instead of the text (e.g. "1842" for "1,842").
 *
 * Slot: default (the content).
 */
export class WACTTd extends HTMLElement {
  static readonly tagName = 'wact-td' as const;

  readonly root: ShadowRoot;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));
  }

  get numeric(): boolean {
    return this.hasAttribute('numeric');
  }

  set numeric(value: boolean) {
    this.toggleAttribute('numeric', value);
  }

  get sortValue(): string {
    return this.getAttribute('sort-value') ?? '';
  }

  set sortValue(value: string) {
    if (value) this.setAttribute('sort-value', value);
    else this.removeAttribute('sort-value');
  }

  connectedCallback(): void {
    if (!this.hasAttribute('role')) this.setAttribute('role', 'cell');
  }
}

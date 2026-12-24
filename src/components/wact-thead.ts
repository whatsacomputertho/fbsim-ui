import { WACTElement } from './wact-element.js';
const template = document.createElement('template');
template.innerHTML = `
  <style>
    :host {
      display: table-header-group;
      /* Header rows use the header fill; wact-tr reads these. */
      --wact-table-row-bg: var(--wact-comp-table-header-color);
      --wact-table-row-bg-alternate: var(--wact-comp-table-header-color);
    }

    :host([hidden]) {
      display: none;
    }
  </style>
  <slot></slot>
`;

/**
 * The header rows of a `wact-table`, written like `<thead>`: `role="rowgroup"`, holding
 * `wact-tr` rows of `wact-th` column headers. Its rows use the header fill. Styling comes from
 * the table's `--wact-comp-table-*` tokens.
 *
 * Slot: default (`wact-tr`).
 */
export class WACTThead extends WACTElement {
  static readonly tagName = 'wact-thead' as const;

  constructor() {
    super(template);
  }

  connectedCallback(): void {
    if (!this.hasAttribute('role')) this.setAttribute('role', 'rowgroup');
    this.resolveReady();
  }
}

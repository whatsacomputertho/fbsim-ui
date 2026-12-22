const template = document.createElement('template');
template.innerHTML = `
  <style>
    :host {
      display: table-row-group;
      /* Body rows alternate between these; wact-tr reads them. */
      --wact-table-row-bg: var(--wact-comp-table-row-color);
      --wact-table-row-bg-alternate: var(--wact-comp-table-row-color-alternate);
    }

    :host([hidden]) {
      display: none;
    }
  </style>
  <slot></slot>
`;

/**
 * A body of a `wact-table`, written like `<tbody>`: `role="rowgroup"`, holding `wact-tr` rows.
 * Row fills alternate from the first row of each body, and sorting stays inside each body.
 * Grouped data (teams by conference, say) goes in separate tables under their own headings,
 * not in labelled bodies. Styling comes from the table's `--wact-comp-table-*` tokens.
 *
 * Slot: default (`wact-tr`).
 */
export class WACTTbody extends HTMLElement {
  static readonly tagName = 'wact-tbody' as const;

  readonly root: ShadowRoot;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));
  }

  /** The body's rows, in order. */
  get rows(): HTMLElement[] {
    return Array.from(this.children).filter(
      (child): child is HTMLElement => child.localName === 'wact-tr',
    );
  }

  connectedCallback(): void {
    if (!this.hasAttribute('role')) this.setAttribute('role', 'rowgroup');
  }
}

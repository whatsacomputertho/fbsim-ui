const template = document.createElement('template');
template.innerHTML = `
  <style>
    :host {
      display: table-row;
      outline: none;
    }

    :host([hidden]) {
      display: none;
    }

    /* Rows alternate fills on their own; the count restarts in each body. */
    :host(:nth-child(even)) {
      --wact-table-row-bg: var(--wact-table-row-bg-alternate);
    }

    /* A muted row is still readable and, when interactive, still clickable. */
    :host([muted]) {
      color: var(--wact-comp-table-muted-label-color);
    }

    /* An interactive row is one target, at least the minimum target height. */
    :host([href]),
    :host([interactive]) {
      cursor: pointer;
      --wact-table-cell-min-height: var(--wact-comp-table-target-size);
    }

    :host([href]:hover),
    :host([interactive]:hover) {
      --wact-table-row-bg: var(--wact-comp-table-row-color-hover);
    }

    :host(:focus-visible) {
      outline: var(--wact-comp-table-focus-width) solid var(--wact-comp-table-focus-color);
      outline-offset: calc(-1 * var(--wact-comp-table-focus-width));
    }
  </style>
  <slot></slot>
`;

/**
 * A row of a `wact-table`, written like `<tr>`: `role="row"`, holding `wact-th` and `wact-td`
 * cells. Rows alternate fills on their own.
 *
 * Attributes:
 * - `href`: the row is a link; activating it fires the table's `row-activate { href }` and then
 *   follows the link unless the event is cancelled.
 * - `interactive`: the row is one target that fires `row-activate { href: null }`.
 *   Interactive rows (with either attribute) are at least 48 px tall, highlight on hover and
 *   share one roving tab stop managed by the table; their cells hold no other buttons or links.
 * - `muted`: secondary text colour, e.g. games not played yet. Still clickable.
 *
 * Slot: default (`wact-th`, `wact-td`).
 */
export class WACTTr extends HTMLElement {
  static readonly tagName = 'wact-tr' as const;

  readonly root: ShadowRoot;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));
  }

  get href(): string {
    return this.getAttribute('href') ?? '';
  }

  set href(value: string) {
    if (value) this.setAttribute('href', value);
    else this.removeAttribute('href');
  }

  get interactive(): boolean {
    return this.hasAttribute('interactive');
  }

  set interactive(value: boolean) {
    this.toggleAttribute('interactive', value);
  }

  get muted(): boolean {
    return this.hasAttribute('muted');
  }

  set muted(value: boolean) {
    this.toggleAttribute('muted', value);
  }

  /** True when the row is one target (`href` or `interactive`). */
  get activatable(): boolean {
    return this.hasAttribute('href') || this.hasAttribute('interactive');
  }

  /** The row's cells, in order. */
  get cells(): HTMLElement[] {
    return Array.from(this.children).filter(
      (child): child is HTMLElement =>
        child.localName === 'wact-td' || child.localName === 'wact-th',
    );
  }

  connectedCallback(): void {
    if (!this.hasAttribute('role')) this.setAttribute('role', 'row');
  }
}

import {
  COLOR_CSS,
  LAYOUT_CSS,
  MOTION_CSS,
  SHAPE_CSS,
  SPACING_CSS,
  STATE_CSS,
  TYPEFACE_CSS,
} from '../styles/index.js';

/** What the placeholder stands in for. */
export type SkeletonShape = 'text' | 'row' | 'card' | 'table';

const SHAPES: readonly SkeletonShape[] = ['text', 'row', 'card', 'table'];
/** Lines of text, list rows or table rows when `lines` is not set. */
const DEFAULT_LINES: Record<SkeletonShape, number> = { text: 3, row: 3, card: 1, table: 4 };
const MAX_LINES = 50;

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${LAYOUT_CSS}
    ${MOTION_CSS}
    ${SHAPE_CSS}
    ${SPACING_CSS}
    ${STATE_CSS}
    ${TYPEFACE_CSS}

    :host {
      /* Layout */
      display: block;
      --wact-comp-skeleton-line-gap:            var(--wact-sys-spacing-sm);
      --wact-comp-skeleton-row-height:          var(--wact-sys-layout-min-target-size);
      --wact-comp-skeleton-row-padding-block:   var(--wact-sys-spacing-sm);
      --wact-comp-skeleton-row-padding-inline:  var(--wact-sys-spacing-md);
      --wact-comp-skeleton-row-gap:             var(--wact-sys-spacing-md);
      --wact-comp-skeleton-row-image-size:      var(--wact-ref-layout-px-24);
      --wact-comp-skeleton-card-padding-block:  var(--wact-sys-spacing-md);
      --wact-comp-skeleton-card-padding-inline: var(--wact-sys-spacing-lg);
      --wact-comp-skeleton-card-image-size:     var(--wact-ref-layout-px-48);
      --wact-comp-skeleton-table-row-height:    var(--wact-ref-layout-px-32);
      --wact-comp-skeleton-divider-width:       var(--wact-ref-layout-px-1);

      /* Typeface: bars are as tall as the text they stand in for */
      --wact-comp-skeleton-line-size:           var(--wact-sys-typeface-body-small-size);
      --wact-comp-skeleton-title-size:          var(--wact-sys-typeface-title-small-size);
      --wact-comp-skeleton-caption-size:        var(--wact-sys-typeface-label-small-size);

      /* Color palette */
      --wact-comp-skeleton-block-color:         var(--wact-sys-color-surface-container-pressed);
      --wact-comp-skeleton-container-color:     var(--wact-sys-color-surface);
      --wact-comp-skeleton-header-color:        var(--wact-sys-color-surface-recessed);
      --wact-comp-skeleton-divider-color:       var(--wact-sys-color-outline);

      /* Shape */
      --wact-comp-skeleton-block-shape:         var(--wact-sys-shape-corner-extra-small);
      --wact-comp-skeleton-image-shape:         var(--wact-sys-shape-corner-small);
      --wact-comp-skeleton-container-shape:     var(--wact-sys-shape-corner-medium);

      /* Motion: a slow pulse between full and faded */
      --wact-comp-skeleton-pulse-duration:      var(--wact-sys-motion-duration-long3);
      --wact-comp-skeleton-pulse-easing:        var(--wact-sys-motion-easing-standard);
      --wact-comp-skeleton-pulse-opacity:       var(--wact-sys-state-layer-opacity-inactive);
    }

    :host([hidden]) {
      display: none;
    }

    .block {
      display: block;
      flex: none;
      height: var(--wact-comp-skeleton-line-size);
      background-color: var(--wact-comp-skeleton-block-color);
      border-radius: var(--wact-comp-skeleton-block-shape);
      animation: pulse var(--wact-comp-skeleton-pulse-duration) var(--wact-comp-skeleton-pulse-easing) infinite alternate;
    }

    @keyframes pulse {
      to { opacity: var(--wact-comp-skeleton-pulse-opacity); }
    }

    /* Reduced motion: static blocks (the motion tokens alone would make a 1 ms flicker). */
    @media (prefers-reduced-motion: reduce) {
      .block { animation: none; }
    }

    /* text: full-width lines, the last one shorter. */
    .text {
      display: flex;
      flex-direction: column;
      gap: var(--wact-comp-skeleton-line-gap);
    }

    .text .block:nth-child(even) { width: 92%; }
    .text .block:nth-child(odd) { width: 100%; }
    .text .block.last { width: 60%; }

    /* row, card and table sit in the same container as wact-list and wact-card. */
    .row,
    .card,
    .table {
      overflow: hidden;
      background-color: var(--wact-comp-skeleton-container-color);
      border-radius: var(--wact-comp-skeleton-container-shape);
    }

    .item {
      display: flex;
      align-items: center;
      gap: var(--wact-comp-skeleton-row-gap);
      box-sizing: border-box;
      min-height: var(--wact-comp-skeleton-row-height);
      padding: var(--wact-comp-skeleton-row-padding-block) var(--wact-comp-skeleton-row-padding-inline);
    }

    .item + .item {
      border-top: var(--wact-comp-skeleton-divider-width) solid var(--wact-comp-skeleton-divider-color);
    }

    .image {
      width: var(--wact-comp-skeleton-row-image-size);
      height: var(--wact-comp-skeleton-row-image-size);
      border-radius: var(--wact-comp-skeleton-image-shape);
    }

    .title { width: 40%; }
    .trailing { width: 15%; margin-left: auto; }

    .card {
      display: flex;
      align-items: center;
      gap: var(--wact-comp-skeleton-row-gap);
      padding: var(--wact-comp-skeleton-card-padding-block) var(--wact-comp-skeleton-card-padding-inline);
    }

    .card .image {
      width: var(--wact-comp-skeleton-card-image-size);
      height: var(--wact-comp-skeleton-card-image-size);
    }

    .card .lines {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: var(--wact-comp-skeleton-line-gap);
    }

    .card .heading { width: 45%; height: var(--wact-comp-skeleton-title-size); }
    .card .caption { width: 30%; height: var(--wact-comp-skeleton-caption-size); }

    .table .item {
      min-height: var(--wact-comp-skeleton-table-row-height);
      padding-block: 0;
    }

    .table .header {
      background-color: var(--wact-comp-skeleton-header-color);
    }

    .table .header .block { width: 17%; height: var(--wact-comp-skeleton-caption-size); }
    .table .header .block + .block { margin-left: auto; }
  </style>
  <div id="skeleton" part="skeleton"></div>
`;

/**
 * An idle loading placeholder shaped like the content it stands in for, for data that may come
 * over the network (spec §2.2). Its blocks pulse slowly; with reduced motion they are static.
 *
 * Attributes:
 * - `shape`: `text` (default; lines of text, the last one shorter), `row` (list rows with an
 *   image, a title and a trailing value), `card` (an image, a heading and a caption) or `table`
 *   (a header and rows).
 * - `lines`: how many lines of text, list rows or table rows (default 3, or 4 for a table; 1 to
 *   50). A card is always one card.
 *
 * Accessibility: the placeholder is decoration, so the host is `aria-hidden`. The view that
 * shows it sets `aria-busy="true"` on the region that is loading, and clears it with the data.
 */
export class WACTSkeleton extends HTMLElement {
  static readonly tagName = 'wact-skeleton' as const;

  readonly root: ShadowRoot;

  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));
  }

  static get observedAttributes(): string[] {
    return ['shape', 'lines'];
  }

  get shape(): SkeletonShape {
    const shape = this.getAttribute('shape') as SkeletonShape | null;
    return shape && SHAPES.includes(shape) ? shape : 'text';
  }

  set shape(value: SkeletonShape) {
    this.setAttribute('shape', value);
  }

  /** Lines of text, list rows or table rows; always 1 for a card. */
  get lines(): number {
    const shape = this.shape;
    if (shape === 'card') return 1;
    const lines = Number.parseInt(this.getAttribute('lines') ?? '', 10);
    if (!Number.isFinite(lines)) return DEFAULT_LINES[shape];
    return Math.min(MAX_LINES, Math.max(1, lines));
  }

  set lines(value: number) {
    this.setAttribute('lines', String(value));
  }

  private static block(...classes: string[]): HTMLElement {
    const block = document.createElement('span');
    block.classList.add('block', ...classes);
    return block;
  }

  private static item(...children: HTMLElement[]): HTMLElement {
    const item = document.createElement('div');
    item.className = 'item';
    item.append(...children);
    return item;
  }

  private render(): void {
    const container = this.root.getElementById('skeleton') as HTMLElement;
    const { shape, lines } = this;
    container.className = shape;
    container.replaceChildren();
    const block = WACTSkeleton.block;
    const item = WACTSkeleton.item;

    switch (shape) {
      case 'text':
        for (let i = 0; i < lines; i++) {
          container.append(block(...(lines > 1 && i === lines - 1 ? ['last'] : [])));
        }
        break;
      case 'row':
        for (let i = 0; i < lines; i++) {
          container.append(item(block('image'), block('title'), block('trailing')));
        }
        break;
      case 'card': {
        const text = document.createElement('div');
        text.className = 'lines';
        text.append(block('heading'), block('caption'));
        container.append(block('image'), text);
        break;
      }
      case 'table': {
        const header = item(block(), block());
        header.classList.add('header');
        container.append(header);
        for (let i = 0; i < lines; i++) {
          container.append(item(block('title'), block('trailing')));
        }
        break;
      }
    }
  }

  attributeChangedCallback(
    _attribute: string,
    previousValue: string | null,
    newValue: string | null,
  ): void {
    if (!this.root || previousValue === newValue) return;
    this.render();
  }

  connectedCallback(): void {
    if (!this.hasAttribute('aria-hidden')) this.setAttribute('aria-hidden', 'true');
    if (this._initialized) return;
    this._initialized = true;
    this.render();

    if (!this._readyPromise) {
      this._readyPromise = new Promise((r) => (this._resolveReady = r));
    }
    this._resolveReady?.();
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

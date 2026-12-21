import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';

export type ListGroupVariant = 'bar' | 'subtle';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}

    :host {
      /* Layout */
      display: block;
      font-family: var(--wact-sys-typeface-font-family);
      line-height: var(--wact-sys-typeface-line-height-body);
      --wact-comp-list-group-bar-padding-block:   var(--wact-sys-spacing-xs);
      --wact-comp-list-group-bar-padding-inline:  var(--wact-sys-spacing-md);
      --wact-comp-list-group-bar-gap:             var(--wact-sys-spacing-md);
      --wact-comp-list-group-actions-gap:         var(--wact-sys-spacing-sm);

      /* Typeface */
      --wact-comp-list-group-label-size:          var(--wact-sys-typeface-body-small-size);
      --wact-comp-list-group-label-weight:        var(--wact-sys-typeface-weight-bold);

      /* Color palette */
      --wact-comp-list-group-bar-container-color: var(--wact-sys-color-surface-recessed);
      --wact-comp-list-group-label-color:         var(--wact-sys-color-on-surface-variant);
    }

    /* Subtle: a small label with no bar, for lighter headings such as round names. */
    :host([variant="subtle"]) {
      --wact-comp-list-group-bar-container-color: transparent;
      --wact-comp-list-group-label-weight:        var(--wact-sys-typeface-weight-normal);
    }

    :host([hidden]) {
      display: none;
    }

    #bar {
      display: flex;
      align-items: center;
      gap: var(--wact-comp-list-group-bar-gap);
      padding: var(--wact-comp-list-group-bar-padding-block) var(--wact-comp-list-group-bar-padding-inline);
      background-color: var(--wact-comp-list-group-bar-container-color);
      /* The host's top corners, which a list sets when the group is its first row */
      border-start-start-radius: inherit;
      border-start-end-radius: inherit;
    }

    /*
     * Dividers between the items come from the list the group sits in (the inherited
     * --wact-comp-list-divider); on its own, a group draws none.
     */
    #items ::slotted(wact-list-item:not(:first-of-type)) {
      border-top: var(--wact-comp-list-divider, none);
    }

    /* The host's bottom corners pass down to the last item, for its hover and focus states. */
    #items,
    #items slot {
      border-end-start-radius: inherit;
      border-end-end-radius: inherit;
    }

    #items ::slotted(wact-list-item:last-of-type) {
      border-end-start-radius: inherit;
      border-end-end-radius: inherit;
    }

    #label {
      flex: 1;
      min-width: 0;
      overflow-wrap: anywhere;
      font-size: var(--wact-comp-list-group-label-size);
      font-weight: var(--wact-comp-list-group-label-weight);
      color: var(--wact-comp-list-group-label-color);
    }

    /* The source text keeps its case, so screen readers read words rather than letters. */
    :host([variant="subtle"]) #label {
      text-transform: uppercase;
    }

    #actions {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      gap: var(--wact-comp-list-group-actions-gap);
    }

    [hidden] {
      display: none !important;
    }
  </style>
  <div id="bar" part="bar">
    <span id="label" part="label"></span>
    <span id="actions" part="actions" hidden><slot name="action"></slot></span>
  </div>
  <div id="items" part="items" role="list" aria-labelledby="label"><slot></slot></div>
`;

/**
 * A labelled group of list items: a header bar with the group's label and optional actions,
 * followed by its items. It sits inside a list, so the host is one entry of that list
 * (`role="listitem"`) and its items form a nested list named by the label. Arrow-key focus
 * across groups is the list's job; the bar itself never takes focus, only its actions do.
 *
 * Attributes:
 * - `label`: the group's name, shown in the bar and used as the name of its items.
 * - `variant`: `bar` (default), or `subtle` for a small upper-case label with no bar.
 *
 * Slots: `action` (buttons in the bar, after the label in Tab order; an icon-only button needs
 * an accessible label that names the group, e.g. "Edit East Conference"), default (the items,
 * or a `wact-empty-state` while the group has none).
 */
export class WACTListGroup extends HTMLElement {
  static readonly tagName = 'wact-list-group' as const;

  readonly root: ShadowRoot;

  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));
    this.actionSlot.addEventListener('slotchange', () => this.syncActions());
  }

  static get observedAttributes(): string[] {
    return ['label', 'variant'];
  }

  get label(): string {
    return this.getAttribute('label') ?? '';
  }

  set label(value: string) {
    this.setAttribute('label', value);
  }

  /** `bar` unless the attribute is `subtle`. */
  get variant(): ListGroupVariant {
    return this.getAttribute('variant') === 'subtle' ? 'subtle' : 'bar';
  }

  set variant(value: ListGroupVariant) {
    this.setAttribute('variant', value);
  }

  private get actionSlot(): HTMLSlotElement {
    return this.root.querySelector('slot[name="action"]') as HTMLSlotElement;
  }

  private el(id: string): HTMLElement {
    return this.root.getElementById(id) as HTMLElement;
  }

  private syncLabel(): void {
    this.el('label').textContent = this.label;
  }

  /** The actions box adds a gap, so it shows only when it has something in it. */
  private syncActions(): void {
    this.el('actions').hidden = this.actionSlot.assignedElements({ flatten: true }).length === 0;
  }

  attributeChangedCallback(
    attribute: string,
    _previousValue: string | null,
    _newValue: string | null,
  ): void {
    if (!this.root) return;
    if (attribute === 'label') this.syncLabel();
  }

  connectedCallback(): void {
    // The list that contains the group owns role="list"; the group is one of its entries.
    if (!this.hasAttribute('role')) this.setAttribute('role', 'listitem');
    if (this._initialized) return;
    this._initialized = true;

    this.syncLabel();
    this.syncActions();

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

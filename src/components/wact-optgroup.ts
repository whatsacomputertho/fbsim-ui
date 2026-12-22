import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';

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
      --wact-comp-optgroup-label-padding-block:  var(--wact-sys-spacing-xs);
      --wact-comp-optgroup-label-padding-inline: var(--wact-sys-spacing-md);

      /* Typeface */
      --wact-comp-optgroup-label-size:           var(--wact-sys-typeface-body-small-size);

      /* Color palette */
      --wact-comp-optgroup-label-color:          var(--wact-sys-color-on-surface-variant);
    }

    :host([hidden]) {
      display: none;
    }

    #label {
      padding: var(--wact-comp-optgroup-label-padding-block) var(--wact-comp-optgroup-label-padding-inline);
      font-size: var(--wact-comp-optgroup-label-size);
      font-weight: var(--wact-sys-typeface-weight-bold);
      color: var(--wact-comp-optgroup-label-color);
      overflow-wrap: anywhere;
      /* The source text keeps its case, so screen readers read words rather than letters. */
      text-transform: uppercase;
    }

    [hidden] {
      display: none !important;
    }
  </style>
  <div id="label" part="label" aria-hidden="true" hidden></div>
  <slot></slot>
`;

/**
 * A labelled set of options in a `wact-select`, written like `<optgroup>`. The host is
 * `role="group"` named by `label`; the visible label is a small, bold, muted heading that the
 * arrow keys skip.
 *
 * Attribute: `label`.
 * Slot: default (`wact-option` children).
 */
export class WACTOptgroup extends HTMLElement {
  static readonly tagName = 'wact-optgroup' as const;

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
    return ['label'];
  }

  get label(): string {
    return this.getAttribute('label') ?? '';
  }

  set label(value: string) {
    this.setAttribute('label', value);
  }

  /** The visible label is hidden from assistive technology; `aria-label` names the group. */
  private syncLabel(): void {
    const label = this.label;
    const node = this.root.getElementById('label') as HTMLElement;
    node.textContent = label;
    node.hidden = !label;
    if (label) this.setAttribute('aria-label', label);
    else this.removeAttribute('aria-label');
  }

  attributeChangedCallback(
    _attribute: string,
    _previousValue: string | null,
    _newValue: string | null,
  ): void {
    if (!this.root) return;
    this.syncLabel();
  }

  connectedCallback(): void {
    if (!this.hasAttribute('role')) this.setAttribute('role', 'group');
    this.syncLabel();
    if (this._initialized) return;
    this._initialized = true;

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

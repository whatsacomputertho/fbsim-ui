import { COLOR_CSS } from '../styles';
import { LAYOUT_CSS } from '../styles';
import { MOTION_CSS } from '../styles';
import { SHAPE_CSS } from '../styles';
import { SPACING_CSS } from '../styles';
import { STATE_CSS } from '../styles';
import { TYPEFACE_CSS } from '../styles';
import { VISUALLY_HIDDEN_CSS, bool, reflect } from './shared.js';
import { WACTElement } from './wact-element.js';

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
      display: inline-block;
      padding: 0;
      --wact-comp-button-tooltip-label-size:      var(--wact-sys-typeface-label-medium-size);
      --wact-comp-button-icon-size:               var(--wact-sys-typeface-body-large-size);

      /* Color palette */
      --wact-comp-button-container-color:         var(--wact-sys-color-interactive);
      --wact-comp-button-container-color-hover:   var(--wact-sys-color-interactive-hover);
      --wact-comp-button-container-color-active:  var(--wact-sys-color-interactive-active);
      --wact-comp-button-label-color:             var(--wact-sys-color-on-surface);
      --wact-comp-button-tooltip-container-color: var(--wact-sys-color-tooltip-container);
      --wact-comp-button-tooltip-label-color:     var(--wact-sys-color-on-tooltip);

      /* Shape */
      --wact-comp-button-container-shape:         var(--wact-sys-shape-corner-medium);
      --wact-comp-button-tooltip-container-shape: var(--wact-sys-shape-corner-extra-small);
    }

    :host([variant="primary"]) {
      --wact-comp-button-container-color:        var(--wact-sys-color-primary);
      --wact-comp-button-container-color-hover:  var(--wact-sys-color-primary-hover);
      --wact-comp-button-container-color-active: var(--wact-sys-color-primary-active);
      --wact-comp-button-label-color:            var(--wact-sys-color-on-primary);
    }

    :host([variant="destructive"]) {
      --wact-comp-button-container-color:        var(--wact-sys-color-destructive);
      --wact-comp-button-container-color-hover:  var(--wact-sys-color-destructive-hover);
      --wact-comp-button-container-color-active: var(--wact-sys-color-destructive-active);
      --wact-comp-button-label-color:            var(--wact-sys-color-on-destructive);
    }

    #btn {
      /* Color palette */
      color: var(--wact-comp-button-label-color);
      background-color: var(--wact-comp-button-container-color);

      /* Layout */
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      box-sizing: border-box;
      cursor: pointer;
      margin: 0;
      width: var(--wact-sys-layout-fit-container);
      min-width: var(--wact-sys-layout-min-target-size);
      min-height: var(--wact-sys-layout-min-target-size);
      padding: var(--wact-sys-spacing-sm);

      /* Typeface */
      font: inherit;
      font-size: inherit;
      line-height: inherit;

      /* Shape */
      border: none;
      border-radius: var(--wact-comp-button-container-shape);

      /* Motion */
      transition: all var(--wact-sys-motion-duration-short1) var(--wact-sys-motion-easing-standard);
    }

    #btn:hover:not(:disabled) {
      background-color: var(--wact-comp-button-container-color-hover);
    }

    #btn:active:not(:disabled) {
      background-color: var(--wact-comp-button-container-color-active);
    }

    #btn:disabled {
      opacity: var(--wact-sys-state-layer-opacity-disabled);
      cursor: not-allowed;
    }

    .hidden {
      display: none !important;
    }

    /* Read by assistive technology through aria-describedby, never shown. */
    ${VISUALLY_HIDDEN_CSS}

    #btn-spinner {
      --wact-comp-icon-size: var(--wact-comp-button-icon-size);
    }

    #btn[data-tooltip]::after {
      content: attr(data-tooltip);
      position: absolute;
      bottom: 100%;
      left: 50%;
      transform: translateX(-50%);
      padding: var(--wact-sys-spacing-xs) var(--wact-sys-spacing-sm);
      background: var(--wact-comp-button-tooltip-container-color);
      color: var(--wact-comp-button-tooltip-label-color);
      font-size: var(--wact-comp-button-tooltip-label-size);
      line-height: var(--wact-sys-typeface-line-height-body);
      border-radius: var(--wact-comp-button-tooltip-container-shape);
      white-space: nowrap;
      opacity: 0;
      pointer-events: none;
      transition: opacity var(--wact-sys-motion-duration-short1) var(--wact-sys-motion-easing-standard);
      margin-bottom: var(--wact-sys-spacing-xs);
    }

    #btn:hover:not(:disabled)[data-tooltip]::after {
      opacity: 1;
    }
  </style>
  <button part="button" id="btn">
    <span id="btn-content"><slot></slot></span>
    <wact-icon id="btn-spinner" icon="spinner" class="hidden"></wact-icon>
    <span id="btn-confirm" class="hidden"></span>
  </button>
  <span id="btn-description" class="visually-hidden"></span>
`;

/**
 * Popup state that a host such as wact-menu sets on the button element; it is mirrored onto the
 * inner <button>, which is what assistive technology sees.
 */
const FORWARDED_ARIA = ['aria-expanded', 'aria-haspopup'] as const;

export class WACTButton extends WACTElement {
  static readonly tagName = 'wact-button' as const;

  private _confirmTimeout: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    super(template);
  }

  static readonly observedAttributes = [
    'variant',
    'tooltip',
    'disabled',
    'description',
    ...FORWARDED_ARIA,
  ] as const;

  declare disabled: boolean;

  static {
    reflect(this, {
      disabled: bool('disabled'),
    });
  }

  /** Extra context read after the label (e.g. why the button is disabled); never shown. */
  get description(): string {
    return this.getAttribute('description') ?? '';
  }

  set description(value: string) {
    if (value) {
      this.setAttribute('description', value);
    } else {
      this.removeAttribute('description');
    }
  }

  private syncDescription(): void {
    const btn = this.el<HTMLButtonElement>('btn');
    const description = this.el<HTMLSpanElement>('btn-description');
    description.textContent = this.description;
    if (this.description) {
      btn.setAttribute('aria-describedby', 'btn-description');
    } else {
      btn.removeAttribute('aria-describedby');
    }
  }

  private syncDisabled(): void {
    const btn = this.el<HTMLButtonElement>('btn');
    btn.disabled = this.disabled;
  }

  private syncAria(attribute: string): void {
    const btn = this.el<HTMLButtonElement>('btn');
    const value = this.getAttribute(attribute);
    if (value === null) {
      btn.removeAttribute(attribute);
    } else {
      btn.setAttribute(attribute, value);
    }
  }

  /** Focuses the inner button, so a host can return focus here (e.g. when a menu closes). */
  override focus(options?: FocusOptions): void {
    this.el<HTMLButtonElement>('btn').focus(options);
  }

  private syncTooltip(): void {
    const btn = this.el<HTMLButtonElement>('btn');
    const tooltip = this.getAttribute('tooltip');
    if (tooltip) {
      btn.dataset.tooltip = tooltip;
    } else {
      delete btn.dataset.tooltip;
    }
  }

  attributeChangedCallback(
    attribute: string,
    _previousValue: string | null,
    _newValue: string | null,
  ): void {
    if (!this.root) return;
    switch (attribute.toLowerCase()) {
      case 'disabled':
        this.syncDisabled();
        break;
      case 'tooltip':
        this.syncTooltip();
        break;
      case 'description':
        this.syncDescription();
        break;
      case 'aria-expanded':
      case 'aria-haspopup':
        this.syncAria(attribute);
        break;
    }
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;

    this.syncDisabled();
    this.syncTooltip();
    this.syncDescription();
    for (const attribute of FORWARDED_ARIA) this.syncAria(attribute);

    this.resolveReady();
  }

  startLoading(): void {
    const btn = this.el<HTMLButtonElement>('btn');
    const content = this.el<HTMLSpanElement>('btn-content');
    const spinner = this.el<HTMLSpanElement>('btn-spinner');
    const confirm = this.el<HTMLSpanElement>('btn-confirm');

    content.classList.add('hidden');
    confirm.classList.add('hidden');
    spinner.classList.remove('hidden');
    btn.disabled = true;
  }

  stopLoading(confirmText?: string, duration?: number): void {
    const spinner = this.el<HTMLSpanElement>('btn-spinner');
    spinner.classList.add('hidden');

    if (confirmText) {
      const content = this.el<HTMLSpanElement>('btn-content');
      const confirm = this.el<HTMLSpanElement>('btn-confirm');

      content.classList.add('hidden');
      confirm.textContent = confirmText;
      confirm.classList.remove('hidden');

      const ms = duration ?? 1500;
      if (ms !== 0) {
        this._confirmTimeout = setTimeout(() => this.reset(), ms);
      }
    } else {
      this.reset();
    }
  }

  reset(): void {
    if (this._confirmTimeout !== null) {
      clearTimeout(this._confirmTimeout);
      this._confirmTimeout = null;
    }

    const btn = this.el<HTMLButtonElement>('btn');
    const content = this.el<HTMLSpanElement>('btn-content');
    const spinner = this.el<HTMLSpanElement>('btn-spinner');
    const confirm = this.el<HTMLSpanElement>('btn-confirm');

    spinner.classList.add('hidden');
    confirm.classList.add('hidden');
    content.classList.remove('hidden');
    btn.disabled = this.disabled;
  }
}

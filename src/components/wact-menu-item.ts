import {
  COLOR_CSS,
  LAYOUT_CSS,
  MOTION_CSS,
  SHAPE_CSS,
  SPACING_CSS,
  TYPEFACE_CSS,
} from '../styles/index.js';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${LAYOUT_CSS}
    ${MOTION_CSS}
    ${SHAPE_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}

    :host {
      /* Layout */
      display: block;
      outline: none;
      font-family: var(--wact-sys-typeface-font-family);
      line-height: var(--wact-sys-typeface-line-height-body);
      --wact-comp-menu-item-padding-block:          var(--wact-sys-spacing-xs);
      --wact-comp-menu-item-padding-inline:         var(--wact-sys-spacing-md);
      --wact-comp-menu-item-target-size:            var(--wact-sys-layout-min-target-size);
      --wact-comp-menu-item-focus-width:            var(--wact-ref-layout-px-2);
      --wact-comp-menu-item-focus-offset:           var(--wact-ref-layout-px-1);

      /* Typeface */
      --wact-comp-menu-item-label-size:             var(--wact-sys-typeface-body-medium-size);

      /* Color palette */
      --wact-comp-menu-item-container-color:        transparent;
      --wact-comp-menu-item-container-color-hover:  var(--wact-sys-color-surface-container-hover);
      --wact-comp-menu-item-container-color-active: var(--wact-sys-color-surface-container-pressed);
      --wact-comp-menu-item-label-color:            var(--wact-sys-color-on-surface);
      --wact-comp-menu-item-disabled-label-color:   var(--wact-sys-color-on-surface-muted);
      --wact-comp-menu-item-focus-color:            var(--wact-sys-color-primary);

      /* Shape */
      --wact-comp-menu-item-container-shape:        var(--wact-sys-shape-corner-extra-small);

      /* Motion */
      --wact-comp-menu-item-duration:               var(--wact-sys-motion-duration-short1);
      --wact-comp-menu-item-easing:                 var(--wact-sys-motion-easing-standard);
    }

    :host([hidden]) {
      display: none;
    }

    #item {
      /* Layout */
      display: flex;
      align-items: center;
      box-sizing: border-box;
      min-height: var(--wact-comp-menu-item-target-size);
      padding: var(--wact-comp-menu-item-padding-block) var(--wact-comp-menu-item-padding-inline);
      cursor: pointer;

      /* Typeface: long labels wrap and the row grows, rather than truncating */
      font-size: var(--wact-comp-menu-item-label-size);
      overflow-wrap: anywhere;

      /* Color palette */
      background-color: var(--wact-comp-menu-item-container-color);
      color: var(--wact-comp-menu-item-label-color);

      /* Shape */
      border-radius: var(--wact-comp-menu-item-container-shape);

      /* Motion */
      transition: background-color var(--wact-comp-menu-item-duration) var(--wact-comp-menu-item-easing);
    }

    /* Hover highlights without moving focus; the focused item is highlighted too. */
    :host(:not([disabled]):hover) #item,
    :host(:not([disabled]):focus) #item {
      background-color: var(--wact-comp-menu-item-container-color-hover);
    }

    :host(:not([disabled]):active) #item,
    #item.pressed {
      background-color: var(--wact-comp-menu-item-container-color-active);
    }

    :host(:focus-visible) #item {
      outline: var(--wact-comp-menu-item-focus-width) solid var(--wact-comp-menu-item-focus-color);
      outline-offset: var(--wact-comp-menu-item-focus-offset);
    }

    :host([disabled]) #item {
      color: var(--wact-comp-menu-item-disabled-label-color);
      cursor: not-allowed;
    }
  </style>
  <div id="item" part="item"><slot></slot></div>
`;

export interface MenuItemActivateDetail {
  value: string;
}

/**
 * One menu entry. The host is the `role="menuitem"` element and takes focus itself
 * (`tabindex="-1"`): the menu that contains it moves focus between its items, skips disabled
 * ones and closes on selection. Select options are `wact-option`, not menu items.
 *
 * Attributes:
 * - `value`: what the menu reports when this item is chosen.
 * - `disabled`: `aria-disabled`; still focusable so it is announced (as dimmed), but it does not
 *   hover, press or fire an event.
 *
 * Slot: default (the label; it wraps rather than truncating).
 * Event (bubbles, not composed): `menu-item-activate` with `{ value }`, on click, Enter, or
 * Space released.
 */
export class WACTMenuItem extends HTMLElement {
  static readonly tagName = 'wact-menu-item' as const;

  readonly root: ShadowRoot;

  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));

    this.addEventListener('click', () => this.activate());
    this.addEventListener('keydown', (e) => this.onKeyDown(e));
    this.addEventListener('keyup', (e) => this.onKeyUp(e));
    this.addEventListener('focusout', () => this.setPressed(false));
  }

  static get observedAttributes(): string[] {
    return ['disabled'];
  }

  get value(): string {
    return this.getAttribute('value') ?? '';
  }

  set value(value: string) {
    this.setAttribute('value', value);
  }

  get disabled(): boolean {
    return this.hasAttribute('disabled');
  }

  set disabled(value: boolean) {
    this.toggleAttribute('disabled', value);
  }

  private get item(): HTMLElement {
    return this.root.getElementById('item') as HTMLElement;
  }

  private syncDisabled(): void {
    if (this.disabled) {
      this.setAttribute('aria-disabled', 'true');
      this.setPressed(false);
    } else {
      this.removeAttribute('aria-disabled');
    }
  }

  private setPressed(pressed: boolean): void {
    this.item.classList.toggle('pressed', pressed);
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (this.disabled || e.target !== this) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      this.activate();
    } else if (e.key === ' ') {
      // Activate on release, as a button does; stop the page scrolling.
      e.preventDefault();
      this.setPressed(true);
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    if (e.key !== ' ' || e.target !== this) return;
    const wasPressed = this.item.classList.contains('pressed');
    this.setPressed(false);
    if (wasPressed && !this.disabled) this.activate();
  }

  private activate(): void {
    if (this.disabled) return;
    this.dispatchEvent(
      new CustomEvent<MenuItemActivateDetail>('menu-item-activate', {
        detail: { value: this.value },
        bubbles: true,
        composed: false,
      }),
    );
  }

  attributeChangedCallback(
    _attribute: string,
    _previousValue: string | null,
    _newValue: string | null,
  ): void {
    if (!this.root) return;
    this.syncDisabled();
  }

  connectedCallback(): void {
    if (!this.hasAttribute('role')) this.setAttribute('role', 'menuitem');
    // Focusable by the menu, but not a Tab stop of its own.
    if (!this.hasAttribute('tabindex')) this.setAttribute('tabindex', '-1');
    this.syncDisabled();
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

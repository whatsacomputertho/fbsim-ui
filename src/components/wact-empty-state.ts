import { COLOR_CSS, LAYOUT_CSS, SHAPE_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${LAYOUT_CSS}
    ${SHAPE_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}

    :host {
      /* Layout */
      display: block;
      box-sizing: border-box;
      width: 100%;
      --wact-comp-empty-state-padding-block:  var(--wact-sys-spacing-md);
      --wact-comp-empty-state-padding-inline: var(--wact-sys-spacing-xl);
      --wact-comp-empty-state-gap:            var(--wact-sys-spacing-xs);
      --wact-comp-empty-state-border-width:   var(--wact-ref-layout-px-1);

      /* Typeface */
      --wact-comp-empty-state-message-size:   var(--wact-sys-typeface-body-medium-size);

      /*
       * Color palette: the secondary text colour rather than the muted placeholder grey, so the
       * message keeps a readable contrast (it is content, not a hint).
       */
      --wact-comp-empty-state-message-color:  var(--wact-sys-color-on-surface-variant);
      --wact-comp-empty-state-border-color:   var(--wact-sys-color-outline-field);

      /* Shape */
      --wact-comp-empty-state-shape:          var(--wact-sys-shape-corner-medium);
    }

    :host([hidden]) {
      display: none;
    }

    #container {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--wact-comp-empty-state-gap);
      box-sizing: border-box;
      width: 100%;
      border: var(--wact-comp-empty-state-border-width) dashed var(--wact-comp-empty-state-border-color);
      border-radius: var(--wact-comp-empty-state-shape);
      padding: var(--wact-comp-empty-state-padding-block) var(--wact-comp-empty-state-padding-inline);
      text-align: center;
    }

    #message {
      margin: 0;
      max-width: 100%;
      font-family: var(--wact-sys-typeface-font-family);
      font-size: var(--wact-comp-empty-state-message-size);
      line-height: var(--wact-sys-typeface-line-height-body);
      color: var(--wact-comp-empty-state-message-color);
      overflow-wrap: anywhere;
    }

    #action {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: var(--wact-comp-empty-state-gap);
    }

    #message.empty,
    #action.empty {
      display: none;
    }
  </style>
  <div id="container" part="container">
    <p id="message" part="message"></p>
    <div id="action" part="action"><slot name="action"></slot></div>
  </div>
`;

/**
 * Muted message with an optional call to action, for a list, section or view with nothing in it.
 *
 * Attributes: `message`.
 * Slots: `action` (usually one `wact-button`).
 *
 * Accessibility: the message is static text, so it is not a live region. When the slotted
 * action is disabled, the message is its reason: the empty state sets it as the action's
 * description (`description` on a `wact-button`, `aria-description` on other elements), and
 * removes it again when the action is enabled or leaves the slot. A description the host set
 * itself is left alone.
 */
export class WACTEmptyState extends HTMLElement {
  static readonly tagName = 'wact-empty-state' as const;

  readonly root: ShadowRoot;

  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;
  /** Actions whose description this element set, so it only ever clears its own. */
  private _described = new Set<Element>();
  private _observer = new MutationObserver(() => this.syncDescriptions());

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));
    this.actionSlot.addEventListener('slotchange', () => this.syncAction());
  }

  static get observedAttributes(): string[] {
    return ['message'];
  }

  get message(): string {
    return this.getAttribute('message') ?? '';
  }

  set message(value: string) {
    this.setAttribute('message', value);
  }

  private get actionSlot(): HTMLSlotElement {
    return this.root.querySelector('slot[name="action"]') as HTMLSlotElement;
  }

  private el(id: string): HTMLElement {
    return this.root.getElementById(id) as HTMLElement;
  }

  private actions(): Element[] {
    return this.actionSlot.assignedElements({ flatten: true });
  }

  private syncMessage(): void {
    const message = this.el('message');
    message.textContent = this.message;
    message.classList.toggle('empty', !this.message);
    this.syncDescriptions();
  }

  /** The slotted actions changed: show or hide their row and watch their disabled state. */
  private syncAction(): void {
    const actions = this.actions();
    this.el('action').classList.toggle('empty', actions.length === 0);
    this._observer.disconnect();
    for (const action of actions) {
      this._observer.observe(action, { attributes: true, attributeFilter: ['disabled'] });
    }
    this.syncDescriptions();
  }

  /** A disabled action is described by the message; every other action is left as it was. */
  private syncDescriptions(): void {
    const actions = this.actions();
    for (const action of this._described) {
      if (!actions.includes(action)) this.setDescription(action, null);
    }
    for (const action of actions) {
      const owned = this._described.has(action);
      const disabled = action.hasAttribute('disabled') && this.message !== '';
      if (disabled && (owned || !this.descriptionOf(action))) {
        this.setDescription(action, this.message);
      } else if (!disabled && owned) {
        this.setDescription(action, null);
      }
    }
  }

  private descriptionAttribute(action: Element): string {
    return action.localName === 'wact-button' ? 'description' : 'aria-description';
  }

  private descriptionOf(action: Element): string | null {
    return action.getAttribute(this.descriptionAttribute(action));
  }

  private setDescription(action: Element, text: string | null): void {
    const attribute = this.descriptionAttribute(action);
    if (text === null) {
      action.removeAttribute(attribute);
      this._described.delete(action);
    } else {
      if (action.getAttribute(attribute) !== text) action.setAttribute(attribute, text);
      this._described.add(action);
    }
  }

  attributeChangedCallback(
    attribute: string,
    _previousValue: string | null,
    _newValue: string | null,
  ): void {
    if (!this.root || !this._initialized) return;
    if (attribute.toLowerCase() === 'message') this.syncMessage();
  }

  connectedCallback(): void {
    if (this._initialized) {
      this.syncAction();
      return;
    }
    this._initialized = true;

    this.syncMessage();
    this.syncAction();

    if (!this._readyPromise) {
      this._readyPromise = new Promise((r) => (this._resolveReady = r));
    }
    this._resolveReady?.();
  }

  disconnectedCallback(): void {
    this._observer.disconnect();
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

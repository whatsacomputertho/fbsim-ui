import {
  COLOR_CSS,
  LAYOUT_CSS,
  MOTION_CSS,
  SHAPE_CSS,
  SPACING_CSS,
  STATE_CSS,
  TYPEFACE_CSS,
} from '../styles/index.js';

const DEFAULT_UPLOAD_LABEL = 'Upload file';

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
      font-family: var(--wact-sys-typeface-font-family);
      --wact-comp-card-padding-block:            var(--wact-sys-spacing-md);
      --wact-comp-card-padding-inline:           var(--wact-sys-spacing-lg);
      --wact-comp-card-gap:                      var(--wact-sys-spacing-xs);
      --wact-comp-card-trailing-gap:             var(--wact-sys-spacing-md);
      --wact-comp-card-chevron-size:             var(--wact-ref-layout-px-20);
      --wact-comp-card-focus-width:              var(--wact-ref-layout-px-2);
      --wact-comp-card-focus-offset:             var(--wact-ref-layout-px-2);

      /* Typeface */
      --wact-comp-card-heading-size:             var(--wact-sys-typeface-title-small-size);
      --wact-comp-card-subheading-size:          var(--wact-sys-typeface-body-small-size);
      --wact-comp-card-status-size:              var(--wact-sys-typeface-body-medium-size);
      --wact-comp-card-error-size:               var(--wact-sys-typeface-body-small-size);

      /* Color palette */
      --wact-comp-card-container-color:          var(--wact-sys-color-surface);
      --wact-comp-card-container-color-hover:    var(--wact-sys-color-surface-container-hover);
      --wact-comp-card-container-color-active:   var(--wact-sys-color-surface-container-pressed);
      --wact-comp-card-heading-color:            var(--wact-sys-color-on-surface);
      --wact-comp-card-subheading-color:         var(--wact-sys-color-on-surface-variant);
      --wact-comp-card-muted-color:              var(--wact-sys-color-on-surface-muted);
      --wact-comp-card-chevron-color:            var(--wact-sys-color-on-surface-muted);
      --wact-comp-card-arrow-color:              var(--wact-sys-color-on-surface);
      --wact-comp-card-current-container-color:        var(--wact-sys-color-primary);
      --wact-comp-card-current-container-color-hover:  var(--wact-sys-color-primary-surface-hover);
      --wact-comp-card-current-container-color-active: var(--wact-sys-color-primary-surface-pressed);
      --wact-comp-card-on-current-color:               var(--wact-sys-color-on-primary);
      --wact-comp-card-subdued-label-color:            var(--wact-sys-color-on-surface-variant);
      --wact-comp-card-recessed-container-color:       var(--wact-sys-color-surface-recessed);
      --wact-comp-card-recessed-container-color-hover: var(--wact-sys-color-surface-recessed-hover);
      --wact-comp-card-recessed-container-color-active: var(--wact-sys-color-surface-recessed-pressed);
      --wact-comp-card-focus-color:              var(--wact-sys-color-primary);
      --wact-comp-card-error-label-color:        var(--wact-sys-color-error);
      --wact-comp-card-error-container-color:    var(--wact-sys-color-error-container);

      /* Shape */
      --wact-comp-card-container-shape:          var(--wact-sys-shape-corner-medium);
      --wact-comp-card-error-shape:              var(--wact-sys-shape-corner-medium);

      /* Motion */
      --wact-comp-card-duration:                 var(--wact-sys-motion-duration-short1);
      --wact-comp-card-easing:                   var(--wact-sys-motion-easing-standard);

      /* Large (entry) card: the values of today's game-sim mode cards */
      --wact-comp-card-lg-padding-block:         var(--wact-sys-spacing-xl);
      --wact-comp-card-lg-padding-inline:        var(--wact-sys-spacing-2xl);
      --wact-comp-card-lg-heading-size:          var(--wact-sys-typeface-title-medium-size);
      --wact-comp-card-lg-subheading-size:       var(--wact-sys-typeface-body-medium-size);
      --wact-comp-card-lg-row-gap:               var(--wact-sys-spacing-lg);
      --wact-comp-card-lg-row-margin:            var(--wact-sys-spacing-md);
      --wact-comp-card-lg-arrow-box:             var(--wact-ref-layout-px-48);
      --wact-comp-card-lg-arrow-size:            var(--wact-ref-layout-px-32);
      --wact-comp-card-lg-spinner-size:          var(--wact-ref-layout-px-16);
      --wact-comp-card-lg-container-shape:       var(--wact-sys-shape-corner-large);
    }

    :host([size="lg"]) {
      --wact-comp-card-padding-block:   var(--wact-comp-card-lg-padding-block);
      --wact-comp-card-padding-inline:  var(--wact-comp-card-lg-padding-inline);
      --wact-comp-card-heading-size:    var(--wact-comp-card-lg-heading-size);
      --wact-comp-card-subheading-size: var(--wact-comp-card-lg-subheading-size);
      --wact-comp-card-container-shape: var(--wact-comp-card-lg-container-shape);
    }

    :host([hidden]) {
      display: none;
    }

    #card {
      /* Layout */
      position: relative;
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: center;
      column-gap: var(--wact-comp-card-trailing-gap);
      box-sizing: border-box;
      height: 100%;
      padding: var(--wact-comp-card-padding-block) var(--wact-comp-card-padding-inline);

      /* Color palette */
      background-color: var(--wact-comp-card-container-color);
      color: var(--wact-comp-card-heading-color);

      /* Shape */
      border-radius: var(--wact-comp-card-container-shape);

      /* Motion */
      transition: background-color var(--wact-comp-card-duration) var(--wact-comp-card-easing);
    }

    :host([size="lg"]) #card {
      grid-template-columns: minmax(0, 1fr);
    }

    #card.enabled {
      cursor: pointer;
    }

    #card.enabled:hover {
      background-color: var(--wact-comp-card-container-color-hover);
    }

    #card.enabled:active,
    #card.enabled.pressed {
      background-color: var(--wact-comp-card-container-color-active);
    }

    #card[aria-disabled="true"] {
      cursor: not-allowed;
    }

    #card:focus-visible,
    #target:focus-visible {
      outline: var(--wact-comp-card-focus-width) solid var(--wact-comp-card-focus-color);
      outline-offset: var(--wact-comp-card-focus-offset);
    }

    /*
     * Current item: a filled primary surface with on-primary text, so it stands out without a
     * border that could be mistaken for keyboard focus. Hover and pressed use the primary states.
     */
    #card.current {
      --wact-comp-card-container-color:        var(--wact-comp-card-current-container-color);
      --wact-comp-card-container-color-hover:  var(--wact-comp-card-current-container-color-hover);
      --wact-comp-card-container-color-active: var(--wact-comp-card-current-container-color-active);
      --wact-comp-card-heading-color:          var(--wact-comp-card-on-current-color);
      --wact-comp-card-subheading-color:       var(--wact-comp-card-on-current-color);
      --wact-comp-card-chevron-color:          var(--wact-comp-card-on-current-color);
      --wact-comp-card-arrow-color:            var(--wact-comp-card-on-current-color);
    }

    #card.current #subheading {
      font-weight: var(--wact-sys-typeface-weight-bold);
    }

    /*
     * Subdued: secondary text, so it reads as lower emphasis. Unlike
     * disabled it keeps full opacity, hover, pressed and the pointer cursor.
     */
    #card.subdued {
      --wact-comp-card-heading-color:          var(--wact-comp-card-subdued-label-color);
    }

    /*
     * Recessed: a recessed surface whose hover and pressed states are
     * shades of the same colour; text is unchanged.
     */
    #card.recessed {
      --wact-comp-card-container-color:        var(--wact-comp-card-recessed-container-color);
      --wact-comp-card-container-color-hover:  var(--wact-comp-card-recessed-container-color-hover);
      --wact-comp-card-container-color-active: var(--wact-comp-card-recessed-container-color-active);
    }

    #body {
      display: flex;
      flex-direction: column;
      gap: var(--wact-comp-card-gap);
      min-width: 0;
    }

    #heading {
      font-size: var(--wact-comp-card-heading-size);
      font-weight: var(--wact-sys-typeface-weight-bold);
      color: var(--wact-comp-card-heading-color);
      overflow-wrap: anywhere;
    }

    #subheading {
      font-size: var(--wact-comp-card-subheading-size);
      color: var(--wact-comp-card-subheading-color);
      overflow-wrap: anywhere;
    }

    #card.muted #heading,
    #card.muted #subheading {
      color: var(--wact-comp-card-muted-color);
    }

    #chevron {
      display: flex;
      color: var(--wact-comp-card-chevron-color);
      --wact-comp-icon-size: var(--wact-comp-card-chevron-size);
    }

    #card.muted #chevron {
      opacity: var(--wact-sys-state-layer-opacity-inactive);
    }

    :host([size="lg"]) #chevron {
      display: none;
    }

    /* Large card: bottom row with upload button, status and arrow */
    #row {
      display: none;
      align-items: center;
      gap: var(--wact-comp-card-lg-row-gap);
      margin-top: var(--wact-comp-card-lg-row-margin);
    }

    :host([size="lg"][interactive]) #row,
    :host([size="lg"][accept]) #row {
      display: flex;
    }

    #upload {
      flex-shrink: 0;
      line-height: 0;
    }

    #status {
      flex: 1;
      min-width: 0;
      font-size: var(--wact-comp-card-status-size);
      color: var(--wact-comp-card-muted-color);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    #card.ready #status {
      color: var(--wact-comp-card-heading-color);
      font-weight: var(--wact-sys-typeface-weight-bold);
    }

    .arrow-box {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      width: var(--wact-comp-card-lg-arrow-box);
      height: var(--wact-comp-card-lg-arrow-box);
      margin-inline-start: auto;
      color: var(--wact-comp-card-arrow-color);
      --wact-comp-icon-size: var(--wact-comp-card-lg-arrow-size);
    }

    #spinner {
      --wact-comp-icon-size: var(--wact-comp-card-lg-spinner-size);
    }

    #card.muted #arrow {
      opacity: var(--wact-sys-state-layer-opacity-inactive);
    }

    #error {
      grid-column: 1 / -1;
      margin-top: var(--wact-sys-spacing-sm);
      padding: var(--wact-sys-spacing-xs) var(--wact-sys-spacing-md);
      font-size: var(--wact-comp-card-error-size);
      color: var(--wact-comp-card-error-label-color);
      background-color: var(--wact-comp-card-error-container-color);
      border-radius: var(--wact-comp-card-error-shape);
    }

    /*
     * File card: the click target covers the card behind its content, so the upload button
     * is a sibling of the target rather than a button nested inside a button.
     */
    #target {
      display: none;
      position: absolute;
      inset: 0;
      border-radius: inherit;
    }

    :host([accept]) #target {
      display: block;
    }

    :host([accept]) #body,
    :host([accept]) #row,
    :host([accept]) #error {
      position: relative;
      pointer-events: none;
    }

    :host([accept]) #upload {
      pointer-events: auto;
    }

    [hidden] {
      display: none !important;
    }
  </style>
  <div id="card" part="card">
    <div id="target" part="target"></div>
    <div id="body">
      <div id="heading" part="heading" hidden></div>
      <div id="subheading" part="subheading" hidden></div>
      <slot></slot>
    </div>
    <span id="chevron" aria-hidden="true" hidden><wact-icon icon="arrow-right"></wact-icon></span>
    <div id="row" part="row">
      <wact-button id="upload" part="upload" hidden><wact-icon icon="upload"></wact-icon></wact-button>
      <span id="status" part="status" hidden></span>
      <span id="arrow" class="arrow-box" aria-hidden="true"><wact-icon icon="arrow-right"></wact-icon></span>
      <span id="spinner-box" class="arrow-box" aria-hidden="true" hidden><wact-icon id="spinner" icon="spinner"></wact-icon></span>
    </div>
    <div id="error" part="error" role="alert" hidden></div>
    <input id="file" type="file" hidden tabindex="-1">
  </div>
`;

export interface CardFileSelectDetail {
  file: File;
}

/**
 * Rounded surface: text-only (`heading` and `subheading`), slotted content, or one whole-card
 * click target with `interactive`.
 *
 * Attributes:
 * - `heading`, `subheading`: the value and its label, or a title and description.
 * - `interactive`: the whole card is one target. `interactive="link"` gives `role="link"`
 *   (it navigates; Enter activates); any other value gives `role="button"` (Enter or Space).
 * - `chevron`: trailing arrow on default-size interactive cards.
 * - `active`: the current item (filled primary surface, on-primary text, `aria-current="true"`).
 * - `subdued`: lower emphasis for an item that is still available (e.g. a pending week):
 *   secondary text, but unlike `disabled` still hoverable and clickable.
 * - `recessed`: a recessed surface, for a finished item (e.g. a final week).
 * - `disabled`: `aria-disabled`, not focusable, no hover; the upload button is disabled too.
 * - `size="lg"`: the entry card, with the type, padding and radius of the game-sim mode cards.
 * - `accept`: makes a file card. Adds the upload button and a `status` line; the card stays
 *   disabled until the host sets `ready`. `busy` shows the spinner while the host checks the
 *   file; `error` shows a message below the file row. Choosing a file clears `ready` and `error`.
 * - `upload-label`: accessible name and tooltip of the upload button (default "Upload file").
 *
 * Slot: default (any markup; no buttons or links inside an interactive card).
 * Events (bubble, not composed): `card-activate`; `file-select` with `{ file }`.
 */
export class WACTCard extends HTMLElement {
  static readonly tagName = 'wact-card' as const;

  readonly root: ShadowRoot;

  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));

    this.el('card').addEventListener('click', () => this.activate());
    this.el('card').addEventListener('keydown', (e) => this.onKeyDown(e));
    this.el('card').addEventListener('keyup', (e) => this.onKeyUp(e));
    this.el('card').addEventListener('focusout', () => this.setPressed(false));
    this.el('upload').addEventListener('click', (e) => this.onUploadClick(e));
    this.el('file').addEventListener('click', (e) => e.stopPropagation());
    this.el('file').addEventListener('change', () => this.onFileChange());
  }

  static get observedAttributes(): string[] {
    return [
      'heading',
      'subheading',
      'interactive',
      'chevron',
      'active',
      'subdued',
      'recessed',
      'disabled',
      'size',
      'accept',
      'status',
      'busy',
      'ready',
      'error',
      'upload-label',
    ];
  }

  get heading(): string {
    return this.getAttribute('heading') ?? '';
  }

  set heading(value: string) {
    this.setAttribute('heading', value);
  }

  get subheading(): string {
    return this.getAttribute('subheading') ?? '';
  }

  set subheading(value: string) {
    this.setAttribute('subheading', value);
  }

  get interactive(): boolean {
    return this.hasAttribute('interactive');
  }

  set interactive(value: boolean) {
    this.toggleAttribute('interactive', value);
  }

  get active(): boolean {
    return this.hasAttribute('active');
  }

  set active(value: boolean) {
    this.toggleAttribute('active', value);
  }

  /** Lower emphasis for an item that is still available, such as a pending week. */
  get subdued(): boolean {
    return this.hasAttribute('subdued');
  }

  set subdued(value: boolean) {
    this.toggleAttribute('subdued', value);
  }

  /** Recessed surface, for an item that is finished, such as a final week. */
  get recessed(): boolean {
    return this.hasAttribute('recessed');
  }

  set recessed(value: boolean) {
    this.toggleAttribute('recessed', value);
  }

  get disabled(): boolean {
    return this.hasAttribute('disabled');
  }

  set disabled(value: boolean) {
    this.toggleAttribute('disabled', value);
  }

  get status(): string {
    return this.getAttribute('status') ?? '';
  }

  set status(value: string) {
    this.setAttribute('status', value);
  }

  get busy(): boolean {
    return this.hasAttribute('busy');
  }

  set busy(value: boolean) {
    this.toggleAttribute('busy', value);
  }

  get ready(): boolean {
    return this.hasAttribute('ready');
  }

  set ready(value: boolean) {
    this.toggleAttribute('ready', value);
  }

  get error(): string {
    return this.getAttribute('error') ?? '';
  }

  set error(value: string) {
    if (value) {
      this.setAttribute('error', value);
    } else {
      this.removeAttribute('error');
    }
  }

  /** True when the card is a file card (`accept` is set). */
  get isFileCard(): boolean {
    return this.hasAttribute('accept');
  }

  /** True when activating the card fires `card-activate`. */
  get enabled(): boolean {
    if (this.disabled) return false;
    if (this.isFileCard) return this.ready && !this.busy;
    return this.interactive;
  }

  private get cardRole(): 'link' | 'button' {
    return this.getAttribute('interactive') === 'link' ? 'link' : 'button';
  }

  private el<T extends HTMLElement = HTMLElement>(id: string): T {
    return this.root.getElementById(id) as T;
  }

  /** The element that carries the role and takes focus. */
  private get focusTarget(): HTMLElement {
    return this.isFileCard ? this.el('target') : this.el('card');
  }

  private render(): void {
    const card = this.el('card');
    const target = this.el('target');
    const heading = this.el('heading');
    const subheading = this.el('subheading');
    const fileCard = this.isFileCard;
    const interactive = this.interactive || fileCard;

    heading.textContent = this.heading;
    heading.hidden = !this.heading;
    subheading.textContent = this.subheading;
    subheading.hidden = !this.subheading;

    // Clear the role attributes from both candidates, then apply them to the focus target.
    for (const node of [card, target]) {
      for (const attr of ['role', 'tabindex', 'aria-disabled', 'aria-current']) {
        node.removeAttribute(attr);
      }
    }
    target.removeAttribute('aria-labelledby');
    target.removeAttribute('aria-describedby');

    if (interactive) {
      const focus = this.focusTarget;
      focus.setAttribute('role', fileCard ? 'button' : this.cardRole);
      if (this.enabled) {
        focus.setAttribute('tabindex', '0');
      } else {
        focus.setAttribute('aria-disabled', 'true');
      }
      if (this.active) focus.setAttribute('aria-current', 'true');
      if (fileCard) {
        target.setAttribute('aria-labelledby', 'heading');
        target.setAttribute('aria-describedby', 'subheading status error');
      }
    }
    // The cursor and not-allowed styles key off the card, so mirror a disabled file card there.
    if (fileCard && !this.enabled) card.setAttribute('aria-disabled', 'true');

    card.classList.toggle('enabled', this.enabled);
    card.classList.toggle('muted', interactive && !this.enabled);
    card.classList.toggle('current', this.active && !this.disabled);
    // Disabled and current both take precedence over subdued.
    card.classList.toggle('subdued', this.subdued && !this.active && !this.disabled);
    card.classList.toggle('recessed', this.recessed && !this.active);
    card.classList.toggle('ready', fileCard && this.ready);
    card.toggleAttribute('aria-busy', fileCard && this.busy);
    if (!this.enabled) this.setPressed(false);

    this.el('chevron').hidden = !(this.hasAttribute('chevron') && this.interactive && !fileCard);

    // File row
    const upload = this.el('upload');
    const uploadLabel = this.getAttribute('upload-label') || DEFAULT_UPLOAD_LABEL;
    upload.hidden = !fileCard;
    upload.setAttribute('aria-label', uploadLabel);
    upload.setAttribute('tooltip', uploadLabel);
    upload.toggleAttribute('disabled', this.disabled || this.busy);

    const status = this.el('status');
    status.hidden = !fileCard;
    status.textContent = this.status;
    // Long file names are truncated with an ellipsis; the title keeps the full name available.
    if (this.status) {
      status.setAttribute('title', this.status);
    } else {
      status.removeAttribute('title');
    }

    const file = this.el<HTMLInputElement>('file');
    file.accept = this.getAttribute('accept') ?? '';
    file.disabled = !fileCard || this.disabled || this.busy;

    this.el('arrow').hidden = fileCard && this.busy;
    this.el('spinner-box').hidden = !(fileCard && this.busy);

    const error = this.el('error');
    error.textContent = this.error;
    error.hidden = !this.error;
  }

  /** Focuses the element that carries the card's role, so a host can move focus to the card. */
  override focus(options?: FocusOptions): void {
    if (this.enabled) this.focusTarget.focus(options);
  }

  private setPressed(pressed: boolean): void {
    this.el('card').classList.toggle('pressed', pressed);
  }

  private fromFocusTarget(e: KeyboardEvent): boolean {
    return e.composedPath()[0] === this.focusTarget;
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (!this.enabled || !this.fromFocusTarget(e)) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      this.activate();
    } else if (e.key === ' ' && this.focusTargetRole() === 'button') {
      // Space activates a button on release, as a native button does; stop the page scrolling.
      e.preventDefault();
      this.setPressed(true);
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    if (e.key !== ' ' || !this.fromFocusTarget(e)) return;
    const wasPressed = this.el('card').classList.contains('pressed');
    this.setPressed(false);
    if (wasPressed && this.enabled) this.activate();
  }

  private focusTargetRole(): string | null {
    return this.focusTarget.getAttribute('role');
  }

  private activate(): void {
    if (!this.enabled) return;
    this.dispatchEvent(new CustomEvent('card-activate', { bubbles: true, composed: false }));
  }

  private onUploadClick(e: MouseEvent): void {
    // The upload button sits on the card; its click must not also activate the card.
    e.stopPropagation();
    if (!this.isFileCard || this.disabled || this.busy) return;
    this.el<HTMLInputElement>('file').click();
  }

  private onFileChange(): void {
    const input = this.el<HTMLInputElement>('file');
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.removeAttribute('ready');
    this.removeAttribute('error');
    this.dispatchEvent(
      new CustomEvent<CardFileSelectDetail>('file-select', {
        detail: { file },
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
    this.render();
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;

    this.render();

    if (!this._readyPromise) {
      this._readyPromise = new Promise((r) => (this._resolveReady = r));
    }
    this._resolveReady?.();
  }

  /** Opens the file picker of a file card. */
  openFilePicker(): void {
    if (!this.isFileCard || this.disabled || this.busy) return;
    this.el<HTMLInputElement>('file').click();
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

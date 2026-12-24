import {
  COLOR_CSS,
  ELEVATION_CSS,
  LAYOUT_CSS,
  MOTION_CSS,
  SHAPE_CSS,
  SPACING_CSS,
  STATE_CSS,
  TYPEFACE_CSS,
} from '../styles/index.js';
import type { WACTButton } from './wact-button.js';
import { WACTElement } from './wact-element.js';
import { headingLevel, emit, bool, reflect, text } from './shared.js';

const DEFAULT_CONFIRM_LABEL = 'Confirm';
const DEFAULT_CANCEL_LABEL = 'Cancel';
const DEFAULT_HEADING_LEVEL = 2;

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${ELEVATION_CSS}
    ${LAYOUT_CSS}
    ${MOTION_CSS}
    ${SHAPE_CSS}
    ${SPACING_CSS}
    ${STATE_CSS}
    ${TYPEFACE_CSS}

    :host {
      /* Layout */
      display: contents;
      --wact-comp-dialog-max-width:          var(--wact-ref-layout-px-420);
      --wact-comp-dialog-viewport-margin:    var(--wact-sys-spacing-lg);
      --wact-comp-dialog-padding:            var(--wact-sys-spacing-xl);
      --wact-comp-dialog-gap:                var(--wact-sys-spacing-sm);
      --wact-comp-dialog-actions-gap:        var(--wact-sys-spacing-sm);
      --wact-comp-dialog-actions-margin:     var(--wact-sys-spacing-xl);
      --wact-comp-dialog-focus-width:        var(--wact-ref-layout-px-2);
      --wact-comp-dialog-focus-offset:       var(--wact-ref-layout-px-2);

      /* Typeface */
      --wact-comp-dialog-heading-size:       var(--wact-sys-typeface-title-small-size);
      --wact-comp-dialog-body-size:          var(--wact-sys-typeface-body-large-size);
      --wact-comp-dialog-detail-size:        var(--wact-sys-typeface-body-small-size);

      /* Color palette */
      --wact-comp-dialog-container-color:    var(--wact-sys-color-surface);
      --wact-comp-dialog-heading-color:      var(--wact-sys-color-on-surface);
      --wact-comp-dialog-body-color:         var(--wact-sys-color-on-surface);
      --wact-comp-dialog-detail-color:       var(--wact-sys-color-on-surface-variant);
      --wact-comp-dialog-scrim-color:        var(--wact-sys-color-overlay);
      --wact-comp-dialog-focus-color:        var(--wact-sys-color-primary);

      /* Shape and elevation */
      --wact-comp-dialog-container-shape:    var(--wact-sys-shape-corner-medium);
      --wact-comp-dialog-elevation:          var(--wact-sys-elevation-level1);

      /* Motion */
      --wact-comp-dialog-duration:           var(--wact-sys-motion-duration-short2);
      --wact-comp-dialog-easing:             var(--wact-sys-motion-easing-standard);
    }

    #dialog {
      /* Layout */
      box-sizing: border-box;
      width: min(var(--wact-comp-dialog-max-width), calc(100vw - 2 * var(--wact-comp-dialog-viewport-margin)));
      max-height: calc(100dvh - 2 * var(--wact-comp-dialog-viewport-margin));
      margin: auto;
      padding: var(--wact-comp-dialog-padding);
      overflow-y: auto;

      /* Color palette */
      background-color: var(--wact-comp-dialog-container-color);
      color: var(--wact-comp-dialog-body-color);

      /* Typeface */
      font-family: var(--wact-sys-typeface-font-family);
      line-height: var(--wact-sys-typeface-line-height-body);

      /* Shape and elevation */
      border: none;
      border-radius: var(--wact-comp-dialog-container-shape);
      box-shadow: var(--wact-comp-dialog-elevation);
    }

    #dialog:focus-visible {
      outline: var(--wact-comp-dialog-focus-width) solid var(--wact-comp-dialog-focus-color);
      outline-offset: var(--wact-comp-dialog-focus-offset);
    }

    /*
     * The backdrop does not inherit custom properties in every browser, so the scrim keeps a
     * fallback equal to the overlay token.
     */
    #dialog::backdrop {
      background-color: var(--wact-comp-dialog-scrim-color, rgba(0, 0, 0, 0.7));
    }

    /* Open and close animate (spec 2.1); the motion tokens make this instant with reduced motion. */
    #dialog[open] {
      animation: dialog-in var(--wact-comp-dialog-duration) var(--wact-comp-dialog-easing);
    }

    #dialog[open]::backdrop {
      animation: backdrop-in var(--wact-comp-dialog-duration) var(--wact-comp-dialog-easing);
    }

    #dialog.closing {
      animation: dialog-out var(--wact-comp-dialog-duration) var(--wact-comp-dialog-easing) forwards;
    }

    #dialog.closing::backdrop {
      animation: backdrop-out var(--wact-comp-dialog-duration) var(--wact-comp-dialog-easing) forwards;
    }

    @keyframes dialog-in {
      from { opacity: 0; transform: scale(0.96); }
      to { opacity: 1; transform: none; }
    }

    @keyframes dialog-out {
      from { opacity: 1; transform: none; }
      to { opacity: 0; transform: scale(0.96); }
    }

    @keyframes backdrop-in {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    @keyframes backdrop-out {
      from { opacity: 1; }
      to { opacity: 0; }
    }

    .dialog__heading {
      margin: 0 0 var(--wact-comp-dialog-gap);
      font-size: var(--wact-comp-dialog-heading-size);
      font-weight: var(--wact-sys-typeface-weight-bold);
      color: var(--wact-comp-dialog-heading-color);
      overflow-wrap: anywhere;
    }

    #body {
      font-size: var(--wact-comp-dialog-body-size);
    }

    #detail {
      margin-top: var(--wact-comp-dialog-gap);
      font-size: var(--wact-comp-dialog-detail-size);
      color: var(--wact-comp-dialog-detail-color);
    }

    #detail.empty {
      display: none;
    }

    #actions {
      display: flex;
      justify-content: flex-end;
      gap: var(--wact-comp-dialog-actions-gap);
      margin-top: var(--wact-comp-dialog-actions-margin);
    }

    /* Compact screens (spec 1.4 breakpoint): the buttons share the width. */
    @media (max-width: 599px) {
      #actions > wact-button {
        flex: 1;
      }
    }
  </style>
  <dialog id="dialog" part="dialog" tabindex="-1" aria-labelledby="heading" aria-describedby="body detail">
    <h2 id="heading" class="dialog__heading" part="heading"></h2>
    <div id="body" part="body"><slot></slot></div>
    <div id="detail" part="detail"><slot name="detail"></slot></div>
    <div id="actions" part="actions">
      <wact-button id="cancel" part="cancel"></wact-button>
      <wact-button id="confirm" part="confirm" variant="primary"></wact-button>
    </div>
  </dialog>
`;

/**
 * Modal confirm on the native `<dialog>`: scrim, heading, body, optional detail line, and
 * Cancel / Confirm.
 *
 * Attributes: `open`, `heading`, `confirm-label` ("Confirm"), `cancel-label` ("Cancel"),
 * `busy`, `heading-level` (1-6, default 2).
 * Slots: default (the body), `detail` (a muted line for consequences or caveats).
 * Events (bubble, not composed): `dialog-confirm`; `dialog-cancel` (Cancel or Escape).
 *
 * Confirm does not close the dialog: the host acts on `dialog-confirm`, sets `busy` for a long
 * operation, and removes `open` when it is done. Cancel and Escape close it and fire
 * `dialog-cancel`. While `busy`, Confirm shows the button spinner and both buttons and Escape
 * are disabled.
 *
 * Accessibility: opened with `showModal()`, so the page behind is inert and Tab stays in the
 * dialog. Focus moves to the dialog itself, named by its heading and described by the body
 * and detail; on close it returns to the element that had it.
 */
export class WACTDialog extends WACTElement {
  static readonly tagName = 'wact-dialog' as const;

  private _opener: HTMLElement | null = null;
  private _closeTimer: ReturnType<typeof setTimeout> | null = null;
  /** True while the dialog closes its native dialog itself, to show it as a modal again. */
  private _reopening = false;

  constructor() {
    super(template);

    this.el('cancel').addEventListener('click', () => this.cancel());
    this.el('confirm').addEventListener('click', () => this.confirm());
    this.dialog.addEventListener('cancel', (e) => this.onNativeCancel(e));
    this.dialog.addEventListener('close', () => this.onNativeClose());
    const detailSlot = this.root.querySelector('slot[name="detail"]') as HTMLSlotElement;
    detailSlot.addEventListener('slotchange', () => this.syncDetail());
  }

  static readonly observedAttributes = [
    'open',
    'heading',
    'confirm-label',
    'cancel-label',
    'busy',
    'heading-level',
  ] as const;

  declare open: boolean;
  declare heading: string;
  declare busy: boolean;

  static {
    reflect(this, {
      open: bool('open'),
      heading: text('heading'),
      busy: bool('busy'),
    });
  }

  get headingLevel(): number {
    return headingLevel(this, { fallback: DEFAULT_HEADING_LEVEL });
  }

  set headingLevel(value: number) {
    this.setAttribute('heading-level', String(value));
  }

  /** Opens the dialog (the same as setting `open`). */
  show(): void {
    this.open = true;
  }

  /** Closes the dialog without firing an event (the same as removing `open`). */
  close(): void {
    this.open = false;
  }

  private get dialog(): HTMLDialogElement {
    return this.el<HTMLDialogElement>('dialog');
  }

  private confirm(): void {
    if (this.busy || !this.open) return;
    emit(this, 'dialog-confirm');
  }

  private cancel(): void {
    if (this.busy || !this.open) return;
    this.open = false;
    emit(this, 'dialog-cancel');
  }

  /** Escape: cancel through our own path (so the close animates), or ignore it while busy. */
  private onNativeCancel(e: Event): void {
    e.preventDefault();
    this.cancel();
  }

  /** The browser closed the dialog on its own (e.g. a repeated Escape the page cannot block). */
  private onNativeClose(): void {
    // Also ignored when the native dialog is open again (reopened after a move in the page).
    if (!this.open || this.dialog.open || this._reopening) return;
    if (this.busy) {
      this.showNative();
      return;
    }
    this.open = false;
    emit(this, 'dialog-cancel');
  }

  private showNative(): void {
    const dialog = this.dialog;
    if (this._closeTimer !== null) {
      clearTimeout(this._closeTimer);
      this._closeTimer = null;
    }
    dialog.classList.remove('closing');
    if (!dialog.open) dialog.showModal();
    dialog.focus();
  }

  private syncOpen(): void {
    const dialog = this.dialog;
    // showModal() throws while detached: opening waits for connectedCallback, closing is at once.
    if (!this.isConnected) {
      if (!this.open) this.closeNow();
      return;
    }
    if (this.open) {
      if (!dialog.open) this._opener = this.deepActiveElement();
      this.showNative();
      return;
    }
    if (!dialog.open || dialog.classList.contains('closing')) return;
    const finish = (): void => {
      this._closeTimer = null;
      dialog.classList.remove('closing');
      if (dialog.open) dialog.close();
      this.restoreFocus();
    };
    const duration = this.closeDuration();
    if (duration <= 0) {
      finish();
      return;
    }
    dialog.classList.add('closing');
    this._closeTimer = setTimeout(finish, duration);
  }

  /** The close animation's length in ms, read from the motion token (1 ms with reduced motion). */
  private closeDuration(): number {
    const raw = getComputedStyle(this).getPropertyValue('--wact-comp-dialog-duration').trim();
    const value = parseFloat(raw);
    if (Number.isNaN(value)) return 0;
    return raw.endsWith('ms') ? value : value * 1000;
  }

  private deepActiveElement(): HTMLElement | null {
    let active = document.activeElement;
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
    return active instanceof HTMLElement ? active : null;
  }

  /** Ends a close animation, or closes an open native dialog, without animating. */
  private closeNow(): void {
    const dialog = this.dialog;
    if (this._closeTimer !== null) {
      clearTimeout(this._closeTimer);
      this._closeTimer = null;
    }
    dialog.classList.remove('closing');
    if (dialog.open) dialog.close();
  }

  private restoreFocus(): void {
    const opener = this._opener;
    this._opener = null;
    if (opener?.isConnected) opener.focus();
  }

  private syncHeading(): void {
    const current = this.root.querySelector('.dialog__heading') as HTMLHeadingElement;
    const tag = `H${this.headingLevel}`;
    let heading = current;
    if (current.tagName !== tag) {
      heading = document.createElement(tag) as HTMLHeadingElement;
      heading.id = 'heading';
      heading.className = current.className;
      heading.setAttribute('part', 'heading');
      current.replaceWith(heading);
    }
    heading.textContent = this.heading;
  }

  private syncLabels(): void {
    this.el('confirm').textContent = this.getAttribute('confirm-label') || DEFAULT_CONFIRM_LABEL;
    this.el('cancel').textContent = this.getAttribute('cancel-label') || DEFAULT_CANCEL_LABEL;
  }

  private syncBusy(): void {
    const busy = this.busy;
    const confirm = this.el<WACTButton>('confirm');
    const cancel = this.el<WACTButton>('cancel');
    this.dialog.setAttribute('aria-busy', String(busy));
    cancel.toggleAttribute('disabled', busy);
    // The spinner comes from wact-button's loading API when the element is upgraded.
    if (typeof confirm.startLoading === 'function') {
      if (busy) confirm.startLoading();
      else confirm.reset();
    }
    confirm.toggleAttribute('disabled', busy);
  }

  private syncDetail(): void {
    const slot = this.root.querySelector('slot[name="detail"]') as HTMLSlotElement;
    const empty = slot
      .assignedNodes({ flatten: true })
      .every((node) => node.nodeType === Node.TEXT_NODE && !node.textContent?.trim());
    this.el('detail').classList.toggle('empty', empty);
  }

  attributeChangedCallback(
    attribute: string,
    _previousValue: string | null,
    _newValue: string | null,
  ): void {
    if (!this.root || !this._initialized) return;
    switch (attribute.toLowerCase()) {
      case 'open':
        this.syncOpen();
        break;
      case 'heading':
      case 'heading-level':
        this.syncHeading();
        break;
      case 'confirm-label':
      case 'cancel-label':
        this.syncLabels();
        break;
      case 'busy':
        this.syncBusy();
        break;
    }
  }

  connectedCallback(): void {
    if (this._initialized) {
      // Put back in the page: a removed modal dialog leaves the top layer but stays open, so
      // show it as a modal again, or make sure it is closed.
      if (this.open) {
        if (this.dialog.open) {
          // Our own close, to reopen as a modal: not the user closing it.
          this._reopening = true;
          try {
            this.dialog.close();
          } finally {
            this._reopening = false;
          }
        }
        this.showNative();
      } else {
        this.closeNow();
      }
      return;
    }
    this._initialized = true;

    this.syncHeading();
    this.syncLabels();
    this.syncBusy();
    this.syncDetail();
    if (this.open) this.syncOpen();

    this.resolveReady();
  }

  disconnectedCallback(): void {
    // Removed during its close animation: finish closing now, so it is not stuck half-closed.
    if (this._closeTimer !== null) {
      this.closeNow();
      this.restoreFocus();
    }
  }
}

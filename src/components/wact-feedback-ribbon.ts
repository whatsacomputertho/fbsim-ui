import {
  COLOR_CSS,
  ELEVATION_CSS,
  LAYOUT_CSS,
  MOTION_CSS,
  SPACING_CSS,
  TYPEFACE_CSS,
} from '../styles/index.js';
import { WACTElement } from './wact-element.js';
import { emit, bool, nullableText, reflect, text } from './shared.js';

/** The kinds of message, each with its accent colour and icon. */
export type FeedbackRibbonTone = 'error' | 'warning' | 'info' | 'success' | 'locked';

const TONE_ICONS: Record<FeedbackRibbonTone, string> = {
  error: 'alert-circle',
  warning: 'alert-triangle',
  info: 'info',
  success: 'check-circle',
  locked: 'lock',
};

const DISMISS_LABEL = 'Dismiss';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${ELEVATION_CSS}
    ${LAYOUT_CSS}
    ${MOTION_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}

    :host {
      display: block;
      width: 100%;
      font-family: var(--wact-sys-typeface-font-family);
      line-height: var(--wact-sys-typeface-line-height-body);
      --wact-comp-feedback-ribbon-container-color:    var(--wact-sys-color-feedback);
      --wact-comp-feedback-ribbon-on-container-color: var(--wact-sys-color-on-surface);
      --wact-comp-feedback-ribbon-progress-color:     var(--wact-sys-color-feedback-progress);
      --wact-comp-feedback-ribbon-accent-color:       var(--wact-sys-color-feedback-accent);
      --wact-comp-feedback-ribbon-icon-color:         var(--wact-sys-color-feedback-icon);
      --wact-comp-feedback-ribbon-shadow:             var(--wact-sys-elevation-level2);
      --wact-comp-feedback-ribbon-progress-height:    10px;
      --wact-comp-feedback-ribbon-accent-width:       var(--wact-ref-layout-px-6);
      --wact-comp-feedback-ribbon-icon-size:          var(--wact-ref-layout-px-16);
      --wact-comp-feedback-ribbon-gap:                var(--wact-sys-spacing-sm);
      --wact-comp-feedback-ribbon-padding:            var(--wact-sys-spacing-sm);
      --wact-comp-feedback-ribbon-text-size:          var(--wact-sys-typeface-body-medium-size);
    }

    :host([hidden]) {
      display: none;
    }

    /* Each tone sets the accent from its token; the color attribute still wins (inline). */
    :host([tone="error"])   { --wact-comp-feedback-ribbon-accent-color: var(--wact-sys-color-feedback-error); }
    :host([tone="warning"]) { --wact-comp-feedback-ribbon-accent-color: var(--wact-sys-color-feedback-warning); }
    :host([tone="info"])    { --wact-comp-feedback-ribbon-accent-color: var(--wact-sys-color-feedback-info); }
    :host([tone="success"]) { --wact-comp-feedback-ribbon-accent-color: var(--wact-sys-color-feedback-success); }
    :host([tone="locked"])  { --wact-comp-feedback-ribbon-accent-color: var(--wact-sys-color-feedback-locked); }

    .feedback-ribbon__ribbon-progress-wrapper {
      box-shadow: var(--wact-comp-feedback-ribbon-shadow);
    }

    /* A static ribbon is an inline notice in the reading order, so it does not float. */
    .feedback-ribbon__ribbon-progress-wrapper.static {
      box-shadow: none;
    }

    /* Sidebar, icon and dismiss keep their widths; the text takes the rest and wraps. */
    .feedback-ribbon__ribbon-wrapper {
      min-height: var(--wact-sys-layout-min-target-size);
      display: flex;
      align-items: stretch;
      background-color: var(--wact-comp-feedback-ribbon-container-color);
    }

    .feedback-ribbon__color-sidebar {
      flex: 0 0 var(--wact-comp-feedback-ribbon-accent-width);
      background-color: var(--wact-comp-feedback-ribbon-accent-color);
    }

    .feedback-ribbon__icon {
      display: flex;
      align-items: center;
      padding-inline-start: var(--wact-comp-feedback-ribbon-padding);
      color: var(--wact-comp-feedback-ribbon-icon-color);
      --wact-comp-icon-size: var(--wact-comp-feedback-ribbon-icon-size);
    }

    .feedback-ribbon__feedback-text-wrapper {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      justify-content: center;
      padding: var(--wact-comp-feedback-ribbon-padding);
      font-size: var(--wact-comp-feedback-ribbon-text-size);
      color: var(--wact-comp-feedback-ribbon-on-container-color);
      overflow-wrap: anywhere;
    }

    .feedback-ribbon__lead {
      font-weight: var(--wact-sys-typeface-weight-bold);
    }

    .feedback-ribbon__remove-button {
      display: block;
      flex: 0 0 var(--wact-sys-layout-min-target-size);
      --btn-padding: 0;
    }

    .feedback-ribbon__remove-button::part(button) {
      border-radius: 0;
      width: 100%;
      height: 100%;
    }

    .feedback-ribbon__progress-bar-wrapper {
      height: var(--wact-comp-feedback-ribbon-progress-height);
      background-color: var(--wact-comp-feedback-ribbon-progress-color);
    }

    .feedback-ribbon__progress-bar {
      background-color: var(--wact-comp-feedback-ribbon-accent-color);
      height: var(--wact-comp-feedback-ribbon-progress-height);
      width: 0px;
      transition-duration: var(--wact-sys-motion-duration-long2);
      transition-timing-function: var(--wact-sys-motion-easing-linear);
    }

    [hidden] {
      display: none !important;
    }

    @media (forced-colors: active) {
      .feedback-ribbon__ribbon-wrapper {
        border: 1px solid CanvasText;
      }

      .feedback-ribbon__color-sidebar,
      .feedback-ribbon__progress-bar {
        forced-color-adjust: none;
      }
    }
  </style>
  <div id="ribbon-progress-wrapper" class="feedback-ribbon__ribbon-progress-wrapper">
    <div id="ribbon-wrapper" class="feedback-ribbon__ribbon-wrapper">
      <div id="color-sidebar" class="feedback-ribbon__color-sidebar"></div>
      <span id="icon" class="feedback-ribbon__icon" aria-hidden="true" hidden>
        <wact-icon id="icon-glyph"></wact-icon>
      </span>
      <div id="text" class="feedback-ribbon__feedback-text-wrapper">
        <strong id="lead" class="feedback-ribbon__lead" part="lead" hidden></strong>
        <span><slot class="feedback-ribbon__feedback-text">Put your feedback here</slot></span>
      </div>
      <wact-button id="remove-button" class="feedback-ribbon__remove-button" variant="destructive">
        &times;
      </wact-button>
    </div>
    <div id="progress-bar-wrapper" class="feedback-ribbon__progress-bar-wrapper">
      <div id="progress-bar" class="feedback-ribbon__progress-bar"></div>
    </div>
  </div>
`;

const OBSERVED_ATTRIBUTES = ['color', 'duration', 'removable', 'tone', 'lead'] as const;

const TONES = Object.keys(TONE_ICONS) as FeedbackRibbonTone[];

/**
 * A message with a coloured accent bar: an error or success message after an action, or an
 * inline notice in the reading order.
 *
 * Attributes:
 * - `tone`: `error`, `warning`, `info`, `success` or `locked`. Sets the accent colour from tokens
 *   and adds a grey outline icon, so the words and the icon carry the tone, never colour alone.
 *   With no tone the accent is the original red and there is no icon.
 * - `lead`: a bold first sentence above the slotted text.
 * - `color`: overrides the accent colour (wins over `tone`).
 * - `removable`: shows a × button labelled "Dismiss".
 * - `duration`: seconds until the ribbon removes itself, counted down in a bar along the
 *   bottom. Pointer hover or keyboard focus pauses the countdown.
 *
 * Slot: default (the message).
 *
 * Accessibility: a static ribbon (no `duration`, not `removable`) is an inline notice: plain
 * content, not a live region, with no shadow. A ribbon that times out or can be dismissed is a
 * message after an action and a live region: `role="alert"` for an error, `role="status"`
 * otherwise.
 *
 * Events (bubble, not composed): `ribbon-dismiss` when × is pressed, cancelable; unless it is
 * cancelled, the ribbon then removes itself.
 */
export class WACTFeedbackRibbon extends WACTElement {
  static readonly tagName = 'wact-feedback-ribbon' as const;
  private incrementTimeout: ReturnType<typeof setTimeout> | null = null;
  /** True while the pointer is over the ribbon or focus is inside it. */
  private hovered = false;
  private focused = false;

  constructor() {
    super(template);
    const removeButton = this.el('remove-button');
    removeButton.setAttribute('aria-label', DISMISS_LABEL);
    removeButton.setAttribute('tooltip', DISMISS_LABEL);

    this.addEventListener('pointerenter', () => (this.hovered = true));
    this.addEventListener('pointerleave', () => (this.hovered = false));
    this.addEventListener('focusin', () => (this.focused = true));
    this.addEventListener('focusout', () => (this.focused = false));
  }

  static readonly observedAttributes = OBSERVED_ATTRIBUTES;

  declare color: string | null;
  declare removable: boolean;
  declare lead: string;

  static {
    reflect(this, {
      color: nullableText('color'),
      removable: bool('removable'),
      lead: text('lead'),
    });
  }

  /** Seconds until removal; null without `duration`, or when it is not a positive number. */
  get duration(): number | null {
    const raw = this.getAttribute('duration');
    if (raw === null || raw.trim() === '') return null;
    const value = Number(raw);
    return Number.isFinite(value) && value > 0 ? value : null;
  }

  set duration(value: number) {
    this.setAttribute('duration', String(value));
  }

  /** The tone, or null for none (or a value that is not a tone). */
  get tone(): FeedbackRibbonTone | null {
    const value = this.getAttribute('tone');
    return TONES.includes(value as FeedbackRibbonTone) ? (value as FeedbackRibbonTone) : null;
  }

  set tone(value: FeedbackRibbonTone | null) {
    if (value) this.setAttribute('tone', value);
    else this.removeAttribute('tone');
  }

  /** True while the countdown should wait: the pointer is over the ribbon or focus is in it. */
  get paused(): boolean {
    return this.hovered || this.focused;
  }

  private toggleColor(_previousValue: string | null, newValue: string | null): void {
    const sidebar = this.el<HTMLDivElement>('color-sidebar');
    const progressbar = this.el<HTMLDivElement>('progress-bar');
    sidebar.style.backgroundColor = newValue ?? '';
    progressbar.style.backgroundColor = newValue ?? '';
  }

  private removeProgressbar(): void {
    this.el('progress-bar-wrapper').hidden = true;
  }

  private addProgressbar(): void {
    this.el('progress-bar-wrapper').hidden = false;
  }

  private incrementProgressbar(timeElapsed: number = 0): void {
    const progressbar = this.el<HTMLDivElement>('progress-bar');
    const duration = this.duration;
    if (duration == null) return;

    // A paused second does not count: check again in a second.
    if (this.paused) {
      this.incrementTimeout = setTimeout(() => this.incrementProgressbar(timeElapsed), 1000);
      return;
    }

    const progressbarNewWidth = ((timeElapsed + 1) / duration) * 100;

    window.requestAnimationFrame(() => {
      progressbar.style.width = progressbarNewWidth + '%';
    });

    if (timeElapsed + 1 < duration) {
      this.incrementTimeout = setTimeout(() => {
        this.incrementProgressbar(timeElapsed + 1);
      }, 1000);
    } else {
      this.incrementTimeout = setTimeout(() => {
        this.removeElement();
      }, 1000);
    }
  }

  private addRemoveButton(): void {
    this.el('remove-button').hidden = false;
  }

  private removeRemoveButton(): void {
    this.el('remove-button').hidden = true;
  }

  private removeElement(): void {
    if (this.incrementTimeout) {
      clearTimeout(this.incrementTimeout);
    }
    this.remove();
  }

  /** × asks first: a listener can cancel `ribbon-dismiss` to keep the ribbon. */
  private dismiss(): void {
    const proceed = emit(this, 'ribbon-dismiss', undefined, { cancelable: true });
    if (proceed) this.removeElement();
  }

  /** The icon for the tone, and the lead sentence. */
  private renderTone(): void {
    const tone = this.tone;
    const icon = this.el('icon');
    icon.hidden = !tone;
    const glyph = this.el('icon-glyph');
    if (tone) glyph.setAttribute('icon', TONE_ICONS[tone]);
    else glyph.removeAttribute('icon');

    const lead = this.el('lead');
    lead.textContent = this.lead;
    lead.hidden = !this.lead;
    this.syncRole();
  }

  /** A static ribbon is plain content; one that times out or can be dismissed is announced. */
  private syncRole(): void {
    const live = this.duration != null || this.removable;
    const wrapper = this.el('ribbon-progress-wrapper');
    wrapper.classList.toggle('static', !live);
    if (!live) {
      this.removeAttribute('role');
      return;
    }
    this.setAttribute('role', this.tone === 'error' ? 'alert' : 'status');
  }

  attributeChangedCallback(
    attribute: string,
    previousValue: string | null,
    newValue: string | null,
  ): void {
    switch (attribute.toLowerCase()) {
      case 'color':
        this.toggleColor(previousValue, newValue);
        break;
      case 'duration':
        this.syncRole();
        // An invalid value ("abc", 0, a negative number) counts as no duration: no bar, no timer.
        if (this.duration == null) {
          this.removeProgressbar();
          if (this.incrementTimeout != null) {
            clearTimeout(this.incrementTimeout);
            this.incrementTimeout = null;
          }
          return;
        }
        this.addProgressbar();
        if (this.incrementTimeout == null) {
          this.incrementTimeout = setTimeout(() => this.incrementProgressbar(), 100);
        }
        break;
      case 'removable':
        this.syncRole();
        if (newValue == null) {
          this.removeRemoveButton();
        } else if (previousValue == null) {
          this.addRemoveButton();
        }
        break;
      case 'tone':
      case 'lead':
        this.renderTone();
        break;
    }
  }

  connectedCallback(): void {
    // A ribbon put back on the page starts its countdown again.
    if (this.duration != null && this.incrementTimeout == null) {
      this.incrementTimeout = setTimeout(() => this.incrementProgressbar(), 100);
    }
    if (this._initialized) return;
    this._initialized = true;

    const removeButton = this.el('remove-button');
    removeButton.addEventListener('click', () => this.dismiss());

    if (this.duration == null) {
      this.removeProgressbar();
    }

    if (!this.removable) {
      this.removeRemoveButton();
    }
    this.renderTone();
    this.resolveReady();
  }

  /** A ribbon taken off the page stops counting down, so it never acts while detached. */
  disconnectedCallback(): void {
    if (this.incrementTimeout) clearTimeout(this.incrementTimeout);
    this.incrementTimeout = null;
  }
}

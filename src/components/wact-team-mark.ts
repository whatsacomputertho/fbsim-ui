import { COLOR_CSS, LAYOUT_CSS } from '../styles/index.js';
import { safeImageUrl } from '../safe-url.js';
import { WACTElement } from './wact-element.js';

/**
 * A team's logo and color. fbsim-core's team holds neither yet (doc/fbsim-core-requests.md,
 * request 4); until it does, views pass them beside the core values in this one shape.
 */
export interface TeamMark {
  logo?: string | null;
  color?: string | null;
}

/** Logo URLs that failed to load, for every mark on the page: each is tried once. */
const brokenLogos = new Set<string>();

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${LAYOUT_CSS}

    :host {
      /* Layout */
      --wact-comp-team-mark-size:       var(--wact-ref-layout-px-20);
      --wact-comp-team-mark-ring-width: var(--wact-ref-layout-px-1);

      /* Color palette */
      --wact-comp-team-mark-ring-color: var(--wact-sys-color-outline);

      display: inline-flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      width: var(--wact-comp-team-mark-size);
      height: var(--wact-comp-team-mark-size);
      vertical-align: middle;
    }

    :host([hidden]) {
      display: none;
    }

    #logo {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }

    #swatch {
      box-sizing: border-box;
      width: 100%;
      height: 100%;
      border-radius: 50%;
      /* A ring keeps a color close to the surface visible; with no color, only the ring shows. */
      box-shadow: inset 0 0 0 var(--wact-comp-team-mark-ring-width)
        var(--wact-comp-team-mark-ring-color);
    }

    [hidden] {
      display: none;
    }

    @media (forced-colors: active) {
      /* Keep the team color: it identifies the team, as a logo does. */
      #swatch {
        forced-color-adjust: none;
        box-shadow: inset 0 0 0 var(--wact-comp-team-mark-ring-width) CanvasText;
      }
    }
  </style>
  <img id="logo" part="logo" alt="" hidden>
  <span id="swatch" part="swatch"></span>
`;

/**
 * A team's mark: its logo, or its color in a circle when there is no logo or the logo fails to
 * load; with neither, an empty ring. The one mark every team view draws (the team identity,
 * matchup card, bracket matchup, standings table and playoff picture).
 *
 * Attributes:
 * - `logo`: the logo's URL.
 * - `color`: a CSS color; a value that is not one leaves the ring empty.
 *
 * The mark is decorative (`aria-hidden`): the team's name always follows it. Its size is
 * `--wact-comp-team-mark-size` (20 px), which the containing component sets.
 */
export class WACTTeamMark extends WACTElement {
  static readonly tagName = 'wact-team-mark' as const;

  constructor() {
    super(template);
    this.logoEl.addEventListener('error', () => {
      const url = this.logoEl.getAttribute('src');
      if (url) brokenLogos.add(url);
      this.render();
    });
  }

  static readonly observedAttributes = ['logo', 'color'] as const;

  get logo(): string | null {
    return this.getAttribute('logo');
  }

  set logo(value: string | null) {
    this.setValue('logo', value);
  }

  get color(): string | null {
    return this.getAttribute('color');
  }

  set color(value: string | null) {
    this.setValue('color', value);
  }

  /** True while the logo shows: there is one and it has not failed. */
  get showsLogo(): boolean {
    // A logo that is not an image address (`javascript:`, other schemes) counts as none.
    const url = safeImageUrl(this.logo) || null;
    return url !== null && !brokenLogos.has(url);
  }

  private setValue(name: string, value: string | null): void {
    const text = value?.trim();
    if (text) this.setAttribute(name, text);
    else this.removeAttribute(name);
  }

  private get logoEl(): HTMLImageElement {
    return this.el<HTMLImageElement>('logo');
  }

  private render(): void {
    const img = this.logoEl;
    const swatch = this.el('swatch');
    const showLogo = this.showsLogo;
    const url = safeImageUrl(this.logo);
    if (showLogo) {
      if (img.getAttribute('src') !== url) img.setAttribute('src', url);
    } else {
      img.removeAttribute('src');
    }
    img.hidden = !showLogo;
    swatch.hidden = showLogo;
    swatch.style.backgroundColor = showLogo ? '' : validColor(this.color);
  }

  attributeChangedCallback(_name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return;
    this.render();
  }

  connectedCallback(): void {
    if (!this.hasAttribute('aria-hidden')) this.setAttribute('aria-hidden', 'true');
    this.render();
    if (this._initialized) return;
    this._initialized = true;
    this.resolveReady();
  }
}

/** The value when it is a CSS color, else '' (no fill: the empty ring). */
function validColor(value: string | null): string {
  const color = value?.trim();
  if (!color) return '';
  const supports = typeof CSS !== 'undefined' && typeof CSS.supports === 'function';
  return !supports || CSS.supports('color', color) ? color : '';
}

/** Draws a mark into an element made before the mark is defined: by attributes, not setters. */
export function applyMark(el: Element, mark: TeamMark | null | undefined): void {
  for (const name of ['logo', 'color'] as const) {
    const value = mark?.[name]?.trim();
    if (value) el.setAttribute(name, value);
    else el.removeAttribute(name);
  }
}

/** A new mark element for a team. */
export function createMark(mark: TeamMark | null | undefined): HTMLElement {
  const el = document.createElement(WACTTeamMark.tagName);
  applyMark(el, mark);
  return el;
}

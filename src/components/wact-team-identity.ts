import { COLOR_CSS, LAYOUT_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';

/** The three sizes: tables and matchup rows, lists and cards, headers. */
export type TeamIdentitySize = 'sm' | 'md' | 'lg';

const SIZES: readonly TeamIdentitySize[] = ['sm', 'md', 'lg'];

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${LAYOUT_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}

    :host {
      /* Layout */
      display: block;
      min-width: 0;
      font-family: var(--wact-sys-typeface-font-family);
      line-height: var(--wact-sys-typeface-line-height-body);
      --wact-comp-team-identity-gap:               var(--wact-sys-spacing-sm);
      --wact-comp-team-identity-mark-size:         var(--wact-ref-layout-px-24);
      --wact-comp-team-identity-swatch-ring-width: var(--wact-ref-layout-px-1);

      /* Typeface */
      --wact-comp-team-identity-name-size:   var(--wact-sys-typeface-body-large-size);
      --wact-comp-team-identity-name-weight: var(--wact-sys-typeface-weight-bold);
      --wact-comp-team-identity-meta-size:   var(--wact-sys-typeface-body-small-size);

      /* Color palette */
      --wact-comp-team-identity-name-color:        var(--wact-sys-color-on-surface);
      --wact-comp-team-identity-meta-color:        var(--wact-sys-color-on-surface-variant);
      --wact-comp-team-identity-swatch-ring-color: var(--wact-sys-color-outline);
    }

    :host([size="sm"]) {
      --wact-comp-team-identity-mark-size:   var(--wact-ref-layout-px-20);
      --wact-comp-team-identity-name-size:   var(--wact-sys-typeface-body-medium-size);
      --wact-comp-team-identity-name-weight: var(--wact-sys-typeface-weight-normal);
      --wact-comp-team-identity-meta-size:   var(--wact-sys-typeface-label-large-size);
    }

    :host([size="lg"]) {
      --wact-comp-team-identity-gap:       var(--wact-sys-spacing-md);
      --wact-comp-team-identity-mark-size: var(--wact-ref-layout-px-48);
      --wact-comp-team-identity-name-size: var(--wact-sys-typeface-title-medium-size);
      --wact-comp-team-identity-meta-size: var(--wact-sys-typeface-body-medium-size);
    }

    :host([hidden]) {
      display: none;
    }

    #identity {
      display: flex;
      align-items: center;
      gap: var(--wact-comp-team-identity-gap);
      min-width: 0;
    }

    /* The team's mark, as on the matchup card: its logo, or its color in a circle. */
    #mark {
      display: flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      width: var(--wact-comp-team-identity-mark-size);
      height: var(--wact-comp-team-identity-mark-size);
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
      box-shadow: inset 0 0 0 var(--wact-comp-team-identity-swatch-ring-width)
        var(--wact-comp-team-identity-swatch-ring-color);
    }

    #logo[hidden],
    #swatch[hidden],
    #meta[hidden],
    #tag[hidden] {
      display: none;
    }

    #text {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    /* One line each; a long name ends in an ellipsis and keeps its full text in the title. */
    #name,
    #meta {
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }

    #name {
      font-size: var(--wact-comp-team-identity-name-size);
      font-weight: var(--wact-comp-team-identity-name-weight);
      color: var(--wact-comp-team-identity-name-color);
    }

    #tag {
      font-weight: var(--wact-sys-typeface-weight-normal);
      color: var(--wact-comp-team-identity-meta-color);
    }

    #meta {
      font-size: var(--wact-comp-team-identity-meta-size);
      /* Its own weight: a bold container (a list item's title) must not make it bold. */
      font-weight: var(--wact-sys-typeface-weight-normal);
      color: var(--wact-comp-team-identity-meta-color);
    }

    @media (forced-colors: active) {
      /* Keep the team color: it identifies the team, as a logo does. */
      #swatch {
        forced-color-adjust: none;
        box-shadow: inset 0 0 0 var(--wact-comp-team-identity-swatch-ring-width) CanvasText;
      }
    }
  </style>
  <div id="identity" part="identity">
    <span id="mark" part="mark" aria-hidden="true">
      <img id="logo" part="logo" alt="" hidden>
      <span id="swatch" part="swatch"></span>
    </span>
    <span id="text">
      <span id="name" part="name"><span id="name-text"></span><span id="tag" part="tag" hidden></span></span>
      <span id="meta" part="meta" hidden></span>
    </span>
  </div>
`;

/**
 * A team's mark and name, with an optional line under the name.
 *
 * Attributes (the parent fills them from fbsim-core: `name` from `FootballTeam.name`,
 * `abbreviation` from `FootballTeam.short_name` or `PlayoffTeam.short_name`):
 * - `name`: the team's name, on one line; a long name ends in an ellipsis and the full name is
 *   its title.
 * - `logo`: the logo's URL. It is decorative (`alt=""`) because the name follows it.
 * - `color`: the team's color, drawn in a circle when there is no logo or the logo fails to
 *   load, as on the matchup card. With neither, the circle is an empty ring. fbsim-core's team
 *   holds no logo or color yet (doc/fbsim-core-requests.md, request 4).
 * - `abbreviation`: shown first in the line under the name ("CHI · 6-2-0").
 * - `meta`: the rest of that line ("East · North", "2025 Champion").
 * - `conference`: a tag after the name, "Bears (East)", where teams of several conferences meet.
 * - `size`: `sm` (tables and matchup rows), `md` (default) or `lg` (headers).
 *
 * The mark is hidden from screen readers, which read the name, the tag and the line under it.
 */
export class WACTTeamIdentity extends HTMLElement {
  static readonly tagName = 'wact-team-identity' as const;

  readonly root: ShadowRoot;

  /** The logo URL that failed to load; the mark shows the color instead until it changes. */
  private _brokenLogo: string | null = null;

  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));
    this.logoEl.addEventListener('error', () => {
      this._brokenLogo = this.logoEl.getAttribute('src');
      this.render();
    });
  }

  static get observedAttributes(): string[] {
    return ['name', 'logo', 'color', 'abbreviation', 'meta', 'conference', 'size'];
  }

  get name(): string {
    return this.getAttribute('name') ?? '';
  }

  set name(value: string) {
    this.setAttribute('name', value);
  }

  get logo(): string | null {
    return this.getAttribute('logo');
  }

  set logo(value: string | null) {
    this.setOrRemove('logo', value);
  }

  get color(): string | null {
    return this.getAttribute('color');
  }

  set color(value: string | null) {
    this.setOrRemove('color', value);
  }

  get abbreviation(): string | null {
    return this.getAttribute('abbreviation');
  }

  set abbreviation(value: string | null) {
    this.setOrRemove('abbreviation', value);
  }

  get meta(): string | null {
    return this.getAttribute('meta');
  }

  set meta(value: string | null) {
    this.setOrRemove('meta', value);
  }

  get conference(): string | null {
    return this.getAttribute('conference');
  }

  set conference(value: string | null) {
    this.setOrRemove('conference', value);
  }

  get size(): TeamIdentitySize {
    const value = this.getAttribute('size') as TeamIdentitySize | null;
    return value && SIZES.includes(value) ? value : 'md';
  }

  set size(value: TeamIdentitySize) {
    this.setAttribute('size', value);
  }

  private setOrRemove(name: string, value: string | null): void {
    if (value === null) this.removeAttribute(name);
    else this.setAttribute(name, value);
  }

  private el(id: string): HTMLElement {
    return this.root.getElementById(id) as HTMLElement;
  }

  private get logoEl(): HTMLImageElement {
    return this.el('logo') as HTMLImageElement;
  }

  private render(): void {
    if (!this._initialized) return;
    const name = this.name.trim();
    const conference = this.conference?.trim() || null;

    // Mark: the logo, unless it has failed; else the color; else an empty ring.
    const url = this.logo?.trim() || null;
    if (url !== this._brokenLogo) this._brokenLogo = null;
    const showLogo = url !== null && this._brokenLogo === null;
    const img = this.logoEl;
    const swatch = this.el('swatch');
    if (showLogo) {
      if (img.getAttribute('src') !== url) img.src = url;
    } else {
      img.removeAttribute('src');
    }
    img.hidden = !showLogo;
    swatch.hidden = showLogo;
    swatch.style.backgroundColor = showLogo ? '' : validColor(this.color);

    // Name, with the conference tag after it.
    this.el('name-text').textContent = name;
    const tag = this.el('tag');
    tag.textContent = conference ? ` (${conference})` : '';
    tag.hidden = !conference;
    const full = conference ? `${name} (${conference})` : name;
    const nameEl = this.el('name');
    if (full) nameEl.title = full;
    else nameEl.removeAttribute('title');

    // The line under the name.
    const meta = this.el('meta');
    const parts = [this.abbreviation, this.meta]
      .map((part) => part?.trim())
      .filter((part): part is string => Boolean(part));
    meta.textContent = parts.join(' · ');
    meta.hidden = parts.length === 0;
  }

  attributeChangedCallback(_name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return;
    this.render();
  }

  connectedCallback(): void {
    if (!this._initialized) {
      this._initialized = true;
      this._readyPromise ??= new Promise((r) => (this._resolveReady = r));
      this._resolveReady?.();
    }
    this.render();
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

/** The value when it is a CSS color, else '' (no fill: the empty ring). */
function validColor(value: string | null): string {
  const color = value?.trim();
  if (!color) return '';
  const supports = typeof CSS !== 'undefined' && typeof CSS.supports === 'function';
  return !supports || CSS.supports('color', color) ? color : '';
}

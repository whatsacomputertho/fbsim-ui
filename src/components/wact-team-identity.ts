import { COLOR_CSS, LAYOUT_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import { setOrRemove, ResizeWatch, titleIfTruncated, reflect, text } from './shared.js';
import { applyMark } from './wact-team-mark.js';
import { WACTElement } from './wact-element.js';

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

      /* Typeface */
      --wact-comp-team-identity-name-size:   var(--wact-sys-typeface-body-large-size);
      --wact-comp-team-identity-name-weight: var(--wact-sys-typeface-weight-bold);
      --wact-comp-team-identity-meta-size:   var(--wact-sys-typeface-body-small-size);

      /* Color palette */
      --wact-comp-team-identity-name-color:        var(--wact-sys-color-on-surface);
      --wact-comp-team-identity-meta-color:        var(--wact-sys-color-on-surface-variant);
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

    #mark {
      --wact-comp-team-mark-size: var(--wact-comp-team-identity-mark-size);
    }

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
  </style>
  <div id="identity" part="identity">
    <wact-team-mark id="mark" part="mark" exportparts="logo, swatch"></wact-team-mark>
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
 * - `name`: the team's name, on one line; a long name ends in an ellipsis, and only then is
 *   the full name its tooltip.
 * - `logo`: the logo's URL. It is decorative (`alt=""`) because the name follows it.
 * - `color`: the team's color, drawn in a circle when there is no logo or the logo fails to
 *   load (`wact-team-mark`). With neither, the circle is an empty ring. fbsim-core's team holds
 *   no logo or color yet (doc/fbsim-core-requests.md, request 4).
 * - `abbreviation`: shown first in the line under the name ("CHI · 6-2-0").
 * - `meta`: the rest of that line ("East · North", "2025 Champion").
 * - `conference`: a tag after the name, "Bears (East)", where teams of several conferences meet.
 * - `size`: `sm` (tables and matchup rows), `md` (default) or `lg` (headers).
 *
 * The mark is hidden from screen readers, which read the name, the tag and the line under it.
 */
export class WACTTeamIdentity extends WACTElement {
  static readonly tagName = 'wact-team-identity' as const;

  private readonly _resize = new ResizeWatch(() => this.syncTooltip());

  constructor() {
    super(template);
  }

  static readonly observedAttributes = [
    'name',
    'logo',
    'color',
    'abbreviation',
    'meta',
    'conference',
    'size',
  ] as const;

  declare name: string;

  static {
    reflect(this, {
      name: text('name'),
    });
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
    setOrRemove(this, name, value);
  }

  private render(): void {
    if (!this._initialized) return;
    const name = this.name.trim();
    const conference = this.conference?.trim() || null;

    applyMark(this.el('mark'), { logo: this.logo, color: this.color });

    // Name, with the conference tag after it.
    this.el('name-text').textContent = name;
    const tag = this.el('tag');
    tag.textContent = conference ? ` (${conference})` : '';
    tag.hidden = !conference;

    // The line under the name.
    const meta = this.el('meta');
    const parts = [this.abbreviation, this.meta]
      .map((part) => part?.trim())
      .filter((part): part is string => Boolean(part));
    meta.textContent = parts.join(' · ');
    meta.hidden = parts.length === 0;
    this.syncTooltip();
  }

  /** The full name as a tooltip, only while the name is cut short. */
  private syncTooltip(): void {
    titleIfTruncated(this.el('name'));
  }

  attributeChangedCallback(_name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return;
    this.render();
  }

  connectedCallback(): void {
    this._resize.watch(this.el('name'));
    if (!this._initialized) {
      this._initialized = true;
      this.resolveReady();
    }
    this.render();
  }

  disconnectedCallback(): void {
    this._resize.stop();
  }
}

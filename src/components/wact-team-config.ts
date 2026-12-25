import type { TeamConfig } from '../services/types.js';
import {
  COLOR_CSS,
  ELEVATION_CSS,
  LAYOUT_CSS,
  MOTION_CSS,
  SHAPE_CSS,
  SPACING_CSS,
  TYPEFACE_CSS,
} from '../styles/index.js';
import { safeImageUrl } from '../safe-url.js';
import { WACTElement } from './wact-element.js';
import type { TeamSkills, WACTTeamSkills } from './wact-team-skills.js';
import type { TeamMark } from './wact-team-mark.js';
import type { FootballTeam } from '@whatsacomputertho/fbsim-core/web';
import { plainCopy, bool, reflect, nullableText, headingLevel } from './shared.js';
import { initFbsimCore } from '../services/fbsim-core.js';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${ELEVATION_CSS}
    ${LAYOUT_CSS}
    ${MOTION_CSS}
    ${SHAPE_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}

    :host {
      display: block;
      font-family: var(--wact-sys-typeface-font-family);
      --wact-comp-team-config-container-color:            var(--wact-sys-color-surface);
      --wact-comp-team-config-on-container-color:         var(--wact-sys-color-on-surface);
      --wact-comp-team-config-label-color:                var(--wact-sys-color-on-surface-muted);
      --wact-comp-team-config-input-outline-color:        var(--wact-sys-color-outline);
      --wact-comp-team-config-input-focus-color:          var(--wact-sys-color-primary);
      --wact-comp-team-config-error-label-color:          var(--wact-sys-color-error);
      --wact-comp-team-config-error-container-color:      var(--wact-sys-color-error-container);
      --wact-comp-team-config-image-shape:                var(--wact-sys-shape-corner-extra-small);
      --wact-comp-team-config-error-shape:                var(--wact-sys-shape-corner-extra-small);
      --wact-comp-team-config-container-shape:            var(--wact-sys-shape-corner-medium);
      --wact-comp-team-config-image-overlay-heavy-color:  var(--wact-sys-color-surface-image-overlay-heavy);
      --wact-comp-team-config-image-overlay-light-color:  var(--wact-sys-color-surface-image-overlay-light);
      --wact-comp-team-config-logo-input-bg-color:        var(--wact-sys-color-surface-image-overlay-medium);
      --wact-comp-team-config-logo-input-on-color:        var(--wact-sys-color-on-image-overlay);
      --wact-comp-team-config-logo-input-outline-color:   var(--wact-ref-palette-neutral50);
      --wact-comp-team-config-banner-height:              25vh;
      --wact-comp-team-config-banner-height-mobile:       20vh;
      --wact-comp-team-config-z-index-logo:               0;
      --wact-comp-team-config-z-index-overlay:            1;
      --wact-comp-team-config-z-index-content:            2;
      --wact-comp-team-config-row-gap:                    var(--wact-sys-spacing-xs);
      --wact-comp-team-config-input-padding:              var(--wact-sys-spacing-xs);
      --wact-comp-team-config-input-font-size:            var(--wact-sys-typeface-body-medium-size);
      --wact-comp-team-config-input-height:               var(--wact-ref-layout-px-32);
      --wact-comp-team-config-btn-margin-top:             var(--wact-sys-spacing-sm);
      --wact-comp-team-config-btn-padding:                var(--wact-sys-spacing-lg);
      --wact-comp-team-config-btn-font-size:              var(--wact-sys-typeface-body-medium-size);
    }

    #team-config__wrapper {
      background-color: var(--wact-comp-team-config-container-color);
      border-radius: var(--wact-comp-team-config-container-shape);
      padding: var(--wact-sys-spacing-lg);
      color: var(--wact-comp-team-config-on-container-color);
    }

    #team-config__header-wrapper {
      width: var(--wact-ref-layout-fit-container);
      display: flex;
      justify-content: space-between;
      margin-bottom: var(--wact-sys-spacing-sm);
    }

    #team-config__header-label {
      font-weight: var(--wact-sys-typeface-weight-bold);
      font-size: var(--wact-sys-typeface-title-large-size);
    }

    #team-config__record {
      align-self: center;
      color: var(--wact-comp-team-config-label-color);
      font-size: var(--wact-sys-typeface-body-small-size);
      font-variant-numeric: tabular-nums;
    }

    /* Locked: only Color can change, so the logo address and file loading go. */
    :host([locked]) #team-config__logo-url-wrapper,
    :host([locked]) #team-config__load-btn,
    :host([locked]) #team-config__image-overlay {
      display: none;
    }

    .team-config__row {
      display: flex;
      gap: var(--wact-sys-spacing-sm);
      margin-bottom: var(--wact-sys-spacing-sm);
    }

    .team-config__row > * {
      flex: 1;
    }

    .team-config__input-group {
      display: flex;
      flex-direction: column;
      margin-bottom: var(--wact-sys-spacing-xs);
    }

    .team-config__input-group label {
      font-size: var(--wact-sys-typeface-body-small-size);
      color: var(--wact-comp-team-config-label-color);
      margin-bottom: var(--wact-comp-team-config-row-gap);
    }

    .team-config__input-group input[type="text"] {
      background-color: rgba(0, 0, 0, 0);
      border: none;
      border-bottom: 2px solid var(--wact-comp-team-config-input-outline-color);
      padding: var(--wact-comp-team-config-input-padding);
      font-size: var(--wact-comp-team-config-input-font-size);
      color: inherit;
      transition: border-color var(--wact-sys-motion-duration-short2) var(--wact-sys-motion-easing-standard);
    }

    .team-config__input-group input[type="text"]:focus,
    .team-config__input-group input[type="text"]:hover {
      border-color: var(--wact-comp-team-config-input-focus-color);
      outline: none;
    }

    .team-config__input-group input[type="color"] {
      width: var(--wact-ref-layout-fit-container);
      height: var(--wact-comp-team-config-input-height);
      padding: 0;
      border: 2px solid var(--wact-comp-team-config-input-outline-color);
      border-radius: var(--wact-comp-team-config-image-shape);
      cursor: pointer;
      background: none;
    }

    .team-config__input-group input[type="color"]:hover {
      border-color: var(--wact-comp-team-config-input-focus-color);
    }

    #team-config__image-wrapper {
      position: relative;
      height: var(--wact-comp-team-config-banner-height);
      transition: all var(--wact-sys-motion-duration-short1) var(--wact-sys-motion-easing-standard);
      margin-bottom: var(--wact-sys-spacing-md);
      border-radius: var(--wact-comp-team-config-image-shape);
      overflow: hidden;
    }

    #team-config__logo {
      width: var(--wact-ref-layout-fit-container);
      height: var(--wact-ref-layout-fit-container);
      object-fit: cover;
      position: absolute;
      z-index: var(--wact-comp-team-config-z-index-logo);
    }

    #team-config__image-overlay {
      position: absolute;
      top: 0;
      left: 0;
      width: var(--wact-ref-layout-fit-container);
      height: var(--wact-ref-layout-fit-container);
      z-index: var(--wact-comp-team-config-z-index-overlay);
      background-color: var(--wact-comp-team-config-image-overlay-heavy-color);
      transition: background-color var(--wact-sys-motion-duration-short1) var(--wact-sys-motion-easing-standard);
      pointer-events: none;
    }

    #team-config__image-wrapper:hover #team-config__image-overlay {
      background-color: var(--wact-comp-team-config-image-overlay-light-color);
    }

    #team-config__logo-url-wrapper {
      width: var(--wact-ref-layout-fit-container);
      position: absolute;
      z-index: var(--wact-comp-team-config-z-index-content);
      left: 0;
      bottom: 0;
      display: flex;
      align-items: center;
    }

    #team-config__logo-url-label {
      color: var(--wact-comp-team-config-logo-input-on-color);
      font-size: var(--wact-sys-typeface-body-medium-size);
      margin-left: var(--wact-sys-spacing-xs);
    }

    #team-config__logo-url-input {
      flex: 1;
      background-color: var(--wact-comp-team-config-logo-input-bg-color);
      border: none;
      border-bottom: 2px solid var(--wact-comp-team-config-logo-input-outline-color);
      color: var(--wact-comp-team-config-logo-input-on-color);
      padding: var(--wact-sys-spacing-xs);
      font-size: var(--wact-sys-typeface-body-medium-size);
      transition: border-color var(--wact-sys-motion-duration-short2) var(--wact-sys-motion-easing-standard);
    }

    #team-config__logo-url-input:focus,
    #team-config__logo-url-input:hover {
      border-color: var(--wact-comp-team-config-input-focus-color);
      outline: none;
    }

    #team-config__skills {
      display: block;
      margin-top: var(--wact-sys-spacing-md);
    }

    #team-config__load-btn {
      display: block;
      width: fit-content;
      margin: var(--wact-comp-team-config-btn-margin-top) auto 0;
      position: relative;
      z-index: var(--wact-sys-zindex-dropdown);
      --btn-padding: var(--wact-comp-team-config-btn-padding);
      font-size: var(--wact-comp-team-config-btn-font-size);
    }

    #team-config__file-input {
      display: none;
    }

    [hidden] {
      display: none !important;
    }

    #team-config__error {
      color: var(--wact-comp-team-config-error-label-color);
      font-size: var(--wact-sys-typeface-body-small-size);
      margin-top: var(--wact-sys-spacing-xs);
      padding: var(--wact-sys-spacing-xs) var(--wact-sys-spacing-sm);
      background-color: var(--wact-comp-team-config-error-container-color);
      border-radius: var(--wact-comp-team-config-error-shape);
    }

    @media only screen and (max-width: 600px) {

      #team-config__image-wrapper {
        height: var(--wact-comp-team-config-banner-height-mobile);
      }
    }
  </style>
  <div id="team-config__wrapper">
    <div id="team-config__header-wrapper">
      <div id="team-config__header-label" role="heading" aria-level="2">Home</div>
      <span id="team-config__record" hidden></span>
    </div>
    <div class="team-config__row">
      <div class="team-config__input-group">
        <label for="team-config__name">Team Name</label>
        <input id="team-config__name" type="text" value="Home Team">
      </div>
      <div class="team-config__input-group">
        <label for="team-config__short-name">Abbreviation</label>
        <input id="team-config__short-name" type="text" value="HOME" maxlength="4">
      </div>
      <div class="team-config__input-group">
        <label for="team-config__color">Color</label>
        <input id="team-config__color" type="color" value="#1a5276">
      </div>
    </div>
    <div id="team-config__image-wrapper">
      <img id="team-config__logo" src="https://official-flc.com/img/default-club-picture.png" alt="">
      <div id="team-config__image-overlay"></div>
      <div id="team-config__logo-url-wrapper">
        <label id="team-config__logo-url-label" for="team-config__logo-url-input">Url:</label>
        <input id="team-config__logo-url-input" type="text" value="https://official-flc.com/img/default-club-picture.png">
      </div>
    </div>
    <wact-button id="team-config__load-btn" tooltip="Load from file"><wact-icon icon="upload"></wact-icon></wact-button>
    <input id="team-config__file-input" type="file" accept=".json">
    <div id="team-config__error" role="alert" hidden></div>

    <wact-team-skills id="team-config__skills" open="offense defense coach" indicator="both"></wact-team-skills>
  </div>
`;

/**
 * One side of a matchup: the team's name, abbreviation, color and logo, and its skills in a
 * `wact-team-skills` (Offense, Defense and Coach). The skills start as fbsim-core's default
 * team; "Load from file" reads a team JSON file, which fbsim-core checks
 * (`FootballTeam.fromJSON`) before anything is changed; the file's `logo` and `color`, which
 * the core does not keep, are taken as well.
 *
 * Attributes:
 * - `away`: the away side (its header, default name and color).
 * - `locked`: for a season game: every field is read-only except Color, which can change for
 *   this game; the logo address and "Load from file" are removed and the skills are read-only.
 * - `heading`: the header text, in place of "Home" / "Away".
 * - `record`: shown beside the header, as given ("4-4-0").
 * - `heading-level`: the header's heading level (default 2); the skills sit one below.
 * Properties: `team` (fbsim-core's `FootballTeam` with logo and color, to set or read the whole
 * team), `teamConfig` (the team as the game services take it), `logo`.
 * `whenReady()` resolves once the default skills are in.
 */
export class WACTTeamConfig extends WACTElement {
  static readonly tagName = 'wact-team-config' as const;
  static readonly observedAttributes = [
    'away',
    'locked',
    'heading',
    'record',
    'heading-level',
  ] as const;

  private imageUrlTimeout: ReturnType<typeof setTimeout> | null = null;
  /** The skills last set, for `teamConfig` before the skills field is defined. */
  private _skills: TeamSkills | null = null;

  constructor() {
    super(template);
  }

  declare away: boolean;
  declare locked: boolean;
  declare heading: string | null;
  declare record: string | null;

  static {
    reflect(this, {
      away: bool('away'),
      locked: bool('locked'),
      heading: nullableText('heading'),
      record: nullableText('record'),
    });
  }

  /**
   * The team, as fbsim-core's `FootballTeam` with the UI's logo and color: setting it fills
   * every field (a core object or its JSON can be passed); reading it gives the fields as edited.
   */
  get team(): FootballTeam & TeamMark {
    const { name, short_name, logo, color, offense, defense, coach } = this.teamConfig;
    return { name, short_name, logo, color, offense, defense, coach } as unknown as FootballTeam &
      TeamMark;
  }

  set team(value: FootballTeam & TeamMark) {
    // The marks are read from the value itself: a core object's toJSON() would drop them.
    const { logo, color } = value as { logo?: unknown; color?: unknown };
    const team = {
      ...(plainCopy(value) as unknown as { name?: unknown; short_name?: unknown }),
      logo,
      color,
    };
    if (typeof team.name === 'string')
      this.el<HTMLInputElement>('team-config__name').value = team.name;
    if (typeof team.short_name === 'string') {
      this.el<HTMLInputElement>('team-config__short-name').value = team.short_name;
    }
    if (typeof team.color === 'string' && /^#[0-9a-f]{6}$/i.test(team.color)) {
      this.el<HTMLInputElement>('team-config__color').value = team.color;
    }
    if (typeof team.logo === 'string' && team.logo) {
      if (this.imageUrlTimeout) clearTimeout(this.imageUrlTimeout);
      this.imageUrlTimeout = null;
      this.el<HTMLInputElement>('team-config__logo-url-input').value = team.logo;
      this.setLogo(team.logo);
    }
    this.setSkills(value);
  }

  get logo(): string {
    return this.el<HTMLImageElement>('team-config__logo').getAttribute('src') ?? '';
  }

  get teamConfig(): TeamConfig {
    const skills = this.skillsField.value ?? this._skills;
    return {
      name: this.el<HTMLInputElement>('team-config__name').value,
      short_name: this.el<HTMLInputElement>('team-config__short-name').value,
      logo: this.logo,
      color: this.el<HTMLInputElement>('team-config__color').value,
      ...(plainCopy(skills) as unknown as Pick<TeamConfig, 'offense' | 'defense' | 'coach'>),
    };
  }

  private get skillsField(): WACTTeamSkills {
    return this.el<WACTTeamSkills>('team-config__skills');
  }

  /**
   * Keeps only the skill groups of `skills`: a whole team (core's JSON has its name too) would
   * otherwise override the edited fields when `teamConfig` spreads the skills.
   */
  private setSkills(skills: TeamSkills): void {
    const { offense, defense, coach } = plainCopy(skills);
    this._skills = { offense, defense, coach };
    this.skillsField.value = this._skills;
  }

  private renderHeader(): void {
    const label = this.el('team-config__header-label');
    label.textContent = this.heading || (this.away ? 'Away' : 'Home');
    const level = headingLevel(this, { min: 1, max: 5, fallback: 2 });
    label.setAttribute('aria-level', String(level));
    this.skillsField.setAttribute('heading-level', String(level + 1));
    const record = this.el('team-config__record');
    record.textContent = this.record ?? '';
    record.hidden = !this.record;
  }

  private renderLocked(): void {
    for (const id of ['team-config__name', 'team-config__short-name']) {
      this.el<HTMLInputElement>(id).readOnly = this.locked;
    }
    this.skillsField.toggleAttribute('readonly', this.locked);
    // A season game's skills are for reference, so they start collapsed (the wireframe).
    this.skillsField.setAttribute('open', this.locked ? '' : 'offense defense coach');
  }

  private toggleAway(): void {
    const homeAwayText = this.away ? 'Away' : 'Home';
    this.renderHeader();
    this.el<HTMLInputElement>('team-config__name').value = `${homeAwayText} Team`;
    this.el<HTMLInputElement>('team-config__short-name').value = homeAwayText
      .substring(0, 4)
      .toUpperCase();
    this.el<HTMLInputElement>('team-config__color').value = this.away ? '#922b21' : '#1a5276';
  }

  private refreshImageUrl(): void {
    if (this.imageUrlTimeout) clearTimeout(this.imageUrlTimeout);
    this.imageUrlTimeout = setTimeout(() => {
      const imageInput = this.el<HTMLInputElement>('team-config__logo-url-input');
      this.setLogo(imageInput.value);
    }, 500);
  }

  private setLogo(url: string): void {
    this.el('team-config__logo').setAttribute('src', safeImageUrl(url));
  }

  private setErrorMessage(message: string): void {
    const errorEl = this.el('team-config__error');
    errorEl.textContent = message;
    errorEl.hidden = !message;
  }

  /**
   * Takes a team file's contents, once fbsim-core has accepted them: the names and skills from
   * the core's team, the logo and color (which the core does not keep) from the file.
   */
  private async loadTeam(data: unknown): Promise<void> {
    const core = await initFbsimCore();
    const team = core.FootballTeam.fromJSON(data);
    try {
      this.el<HTMLInputElement>('team-config__name').value = team.name;
      this.el<HTMLInputElement>('team-config__short-name').value = team.shortName;
      this.setSkills(team);
    } finally {
      team.free();
    }
    const { logo, color } = data as { logo?: unknown; color?: unknown };
    if (typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)) {
      this.el<HTMLInputElement>('team-config__color').value = color;
    }
    if (typeof logo === 'string' && logo) {
      if (this.imageUrlTimeout) clearTimeout(this.imageUrlTimeout);
      this.imageUrlTimeout = null;
      this.el<HTMLInputElement>('team-config__logo-url-input').value = logo;
      this.setLogo(logo);
    }
  }

  private async handleFileChange(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      await this.loadTeam(JSON.parse(await file.text()));
      this.setErrorMessage('');
    } catch (err) {
      const reason = err instanceof SyntaxError ? 'invalid JSON format' : String(err);
      this.setErrorMessage(`Failed to load "${file.name}": ${reason}.`);
    }
  }

  attributeChangedCallback(attribute: (typeof WACTTeamConfig.observedAttributes)[number]): void {
    if (attribute === 'locked') this.renderLocked();
    else if (attribute !== 'away') this.renderHeader();
    // Before the first connection the away defaults are set then.
    else if (this._initialized) this.toggleAway();
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;

    const imageUrlInput = this.el<HTMLInputElement>('team-config__logo-url-input');
    imageUrlInput.addEventListener('input', () => this.refreshImageUrl());
    imageUrlInput.addEventListener('change', () => this.refreshImageUrl());

    const fileInput = this.el<HTMLInputElement>('team-config__file-input');
    this.el('team-config__load-btn').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => void this.handleFileChange(fileInput));

    if (this.away) this.toggleAway();
    this.renderHeader();
    this.renderLocked();
    this.refreshImageUrl();

    // The default skills are fbsim-core's default team's.
    void initFbsimCore()
      .then((core) => {
        if (this._skills) return;
        const team = new core.FootballTeam();
        try {
          this.setSkills(team);
        } finally {
          team.free();
        }
      })
      .catch((err: unknown) => this.setErrorMessage(`Could not load the default skills: ${err}`))
      .finally(() => this.resolveReady());
  }
}

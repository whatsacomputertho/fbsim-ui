import type { FootballTeam, LeagueTeamRecord } from '@whatsacomputertho/fbsim-core/web';
import { COLOR_CSS, LAYOUT_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';

/**
 * One team in the list. `team` and `record` are fbsim-core values as they are
 * (`LeagueSeason.teams`, `LeagueSeason.standings`); the rest is what the view adds.
 */
export interface TeamListTeam {
  id: number;
  /** The team's ratings and name; without it, the name is "Team N" (its id). */
  team?: FootballTeam | null;
  record?: LeagueTeamRecord | null;
  /** The line under the name: "1 championship", "East · North". */
  supporting?: string | null;
  /** Until fbsim-core's team holds a logo and color (doc/fbsim-core-requests.md, request 4). */
  logo?: string | null;
  color?: string | null;
}

/** A labelled group of teams: a conference, a division, or teams outside every division. */
export interface TeamListGroup {
  /** Names the group in `group-action` and `group-edit`. */
  id: string;
  label: string;
  teams: TeamListTeam[];
  /** False for a group with no ✎ and no group action, such as "Unassigned". Default true. */
  actions?: boolean;
  /** Text in the group's bar, for a group without actions: "Tap a team to place it". */
  hint?: string | null;
}

export type TeamListLayout = 'list' | 'grid';

/** `team-open` detail: the team whose row or card was activated. */
export interface TeamListTeamOpenDetail {
  id: number;
}

/** `group-action` and `group-edit` detail: the group whose button was pressed. */
export interface TeamListGroupDetail {
  groupId: string;
}

const DEFAULT_LABEL = 'Teams';
const DEFAULT_EMPTY = 'No teams yet';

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
      font-family: var(--wact-sys-typeface-font-family);
      --wact-comp-team-list-footer-gap:  var(--wact-sys-spacing-md);
      --wact-comp-team-list-grid-gap:    var(--wact-sys-spacing-sm);
      --wact-comp-team-list-rank-width:  var(--wact-ref-layout-px-20);
      --wact-comp-team-list-card-line-gap: var(--wact-sys-spacing-xs);

      /* Typeface */
      --wact-comp-team-list-rank-weight: var(--wact-sys-typeface-weight-bold);
      --wact-comp-team-list-hint-size:   var(--wact-sys-typeface-body-small-size);
      --wact-comp-team-list-record-size: var(--wact-sys-typeface-body-small-size);

      /* Color palette */
      --wact-comp-team-list-rank-color:   var(--wact-sys-color-on-surface);
      --wact-comp-team-list-hint-color:   var(--wact-sys-color-on-surface-variant);
      --wact-comp-team-list-record-color: var(--wact-sys-color-on-surface-variant);
    }

    :host([hidden]) {
      display: none;
    }

    .rank {
      display: inline-block;
      min-width: var(--wact-comp-team-list-rank-width);
      text-align: end;
      font-weight: var(--wact-comp-team-list-rank-weight);
      color: var(--wact-comp-team-list-rank-color);
      font-variant-numeric: tabular-nums;
    }

    .record {
      font-variant-numeric: tabular-nums;
    }

    .hint {
      font-size: var(--wact-comp-team-list-hint-size);
      color: var(--wact-comp-team-list-hint-color);
    }

    /* Two columns of cards on the league dashboard; one when the column is narrow. */
    .grid {
      display: grid;
      grid-template-columns: repeat(
        auto-fill,
        minmax(max(min(100%, 12em), calc(50% - var(--wact-comp-team-list-grid-gap))), 1fr)
      );
      gap: var(--wact-comp-team-list-grid-gap);
      margin: 0;
      padding: 0;
    }

    .grid > [role="listitem"] {
      display: block;
      min-width: 0;
    }

    .grid wact-card {
      display: block;
      height: 100%;
    }

    .card-body {
      display: flex;
      flex-direction: column;
      gap: var(--wact-comp-team-list-card-line-gap);
      min-width: 0;
    }

    .card-body .record {
      font-size: var(--wact-comp-team-list-record-size);
      color: var(--wact-comp-team-list-record-color);
    }

    .footer-action {
      display: block;
      margin-top: var(--wact-comp-team-list-footer-gap);
    }

    .footer-action::part(button) {
      width: 100%;
    }

    .visually-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      margin: -1px;
      padding: 0;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
      border: 0;
    }
  </style>
  <div id="body" part="body"></div>
`;

/**
 * Teams in a list, flat or in groups (conferences, divisions), or as a grid of cards.
 *
 * Properties (copied in):
 * - `teams`: `TeamListTeam[]`, a flat list with no group bars.
 * - `groups`: `TeamListGroup[]`, each under its bar. The view builds them from the season's
 *   conferences and divisions; setting one clears the other.
 *
 * Each team shows its mark and name (`wact-team-identity`), the supporting line under the name,
 * its record ("6-2-0") and a chevron; the whole row opens the team.
 *
 * Attributes:
 * - `ranked`: a rank column, the team's position in its group.
 * - `group-editable`: a ✎ button in each group's bar ("Edit East Conference").
 * - `group-action-label`: a button in each group's bar ("+ Add Team", "+ Assign Team"); its
 *   accessible name adds the group ("+ Add Team (East Conference)").
 * - `footer-action-label`: a button under the list ("+ Add Conference").
 * - `layout`: `list` (default) or `grid`, interactive cards for the league dashboard; the grid
 *   lists every team without group bars.
 * - `limit`: the most teams in each group (the top four on the league dashboard).
 * - `label`: the list's accessible name (default "Teams").
 * - `empty-message`: shown when there are no teams and no groups (default "No teams yet").
 * - `group-empty-message`: shown in a group with no teams (default "No teams yet").
 *
 * A group with `actions: false` has neither button; its `hint` shows in the bar instead.
 *
 * Events (bubble, not composed): `team-open { id }`, `group-action { groupId }`,
 * `group-edit { groupId }`, `footer-action`.
 */
export class WACTTeamList extends HTMLElement {
  static readonly tagName = 'wact-team-list' as const;

  readonly root: ShadowRoot;

  private _teams: TeamListTeam[] = [];
  private _groups: TeamListGroup[] | null = null;

  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));
    // Rows, cards and buttons fire inside this shadow root; the host says what they mean.
    const open = (e: Event): void => {
      const target = (e.target as HTMLElement).closest('[data-team-id]') as HTMLElement | null;
      if (!target) return;
      this.emit<TeamListTeamOpenDetail>('team-open', { id: Number(target.dataset.teamId) });
    };
    this.root.addEventListener('item-activate', open);
    this.root.addEventListener('card-activate', open);
    this.root.addEventListener('click', (e) => {
      const button = (e.target as HTMLElement).closest('[data-action]') as HTMLElement | null;
      if (!button || button.hasAttribute('disabled')) return;
      const action = button.dataset.action;
      if (action === 'footer') this.emit('footer-action', null);
      else if (action === 'group' || action === 'edit') {
        this.emit<TeamListGroupDetail>(action === 'group' ? 'group-action' : 'group-edit', {
          groupId: button.dataset.groupId ?? '',
        });
      }
    });
  }

  static get observedAttributes(): string[] {
    return [
      'ranked',
      'group-editable',
      'group-action-label',
      'footer-action-label',
      'layout',
      'limit',
      'label',
      'empty-message',
      'group-empty-message',
    ];
  }

  get teams(): TeamListTeam[] {
    return structuredClone(this._groups ? this._groups.flatMap((g) => g.teams) : this._teams);
  }

  set teams(value: readonly TeamListTeam[] | null | undefined) {
    this._teams = structuredClone([...(value ?? [])]);
    this._groups = null;
    this.render();
  }

  get groups(): TeamListGroup[] | null {
    return this._groups ? structuredClone(this._groups) : null;
  }

  set groups(value: readonly TeamListGroup[] | null | undefined) {
    this._groups = value ? structuredClone([...value]) : null;
    this._teams = [];
    this.render();
  }

  get ranked(): boolean {
    return this.hasAttribute('ranked');
  }

  set ranked(value: boolean) {
    this.toggleAttribute('ranked', value);
  }

  get groupEditable(): boolean {
    return this.hasAttribute('group-editable');
  }

  set groupEditable(value: boolean) {
    this.toggleAttribute('group-editable', value);
  }

  get layout(): TeamListLayout {
    return this.getAttribute('layout') === 'grid' ? 'grid' : 'list';
  }

  set layout(value: TeamListLayout) {
    this.setAttribute('layout', value);
  }

  /** The most teams in each group, or null for all of them. */
  get limit(): number | null {
    const value = Number(this.getAttribute('limit'));
    return this.hasAttribute('limit') && Number.isInteger(value) && value > 0 ? value : null;
  }

  set limit(value: number | null) {
    if (value === null) this.removeAttribute('limit');
    else this.setAttribute('limit', String(value));
  }

  private text(name: string, fallback = ''): string {
    return this.getAttribute(name)?.trim() || fallback;
  }

  private emit<T>(type: string, detail: T): void {
    this.dispatchEvent(new CustomEvent<T>(type, { detail, bubbles: true, composed: false }));
  }

  // ── Rendering ───────────────────────────────────────────────────────────

  private capped(teams: readonly TeamListTeam[]): TeamListTeam[] {
    return teams.slice(0, this.limit ?? undefined);
  }

  private render(): void {
    if (!this._initialized) return;
    const body = this.root.getElementById('body') as HTMLElement;
    const content = this.layout === 'grid' ? this.renderGrid() : this.renderList();
    const footerLabel = this.text('footer-action-label');
    const nodes: Node[] = [content];
    if (footerLabel) {
      const button = document.createElement('wact-button');
      button.className = 'footer-action';
      button.dataset.action = 'footer';
      button.textContent = footerLabel;
      nodes.push(button);
    }
    body.replaceChildren(...nodes);
  }

  private renderList(): HTMLElement {
    const list = document.createElement('wact-list');
    list.setAttribute('aria-label', this.text('label', DEFAULT_LABEL));
    if (this._groups) {
      if (this._groups.length === 0) list.append(this.emptyState('empty-message'));
      for (const group of this._groups) list.append(this.renderGroup(group));
    } else {
      const teams = this.capped(this._teams);
      if (teams.length === 0) list.append(this.emptyState('empty-message'));
      teams.forEach((entry, index) => list.append(this.renderItem(entry, index + 1)));
    }
    return list;
  }

  private renderGroup(group: TeamListGroup): HTMLElement {
    const el = document.createElement('wact-list-group');
    el.setAttribute('label', group.label);
    el.dataset.groupId = group.id;
    const hasActions = group.actions !== false;
    if (hasActions && this.groupEditable) {
      const edit = document.createElement('wact-button');
      edit.slot = 'action';
      edit.dataset.action = 'edit';
      edit.dataset.groupId = group.id;
      edit.setAttribute('tooltip', `Edit ${group.label}`);
      edit.append(hiddenFromReaders('✎'), visuallyHidden(`Edit ${group.label}`));
      el.append(edit);
    }
    const actionLabel = this.text('group-action-label');
    if (hasActions && actionLabel) {
      const action = document.createElement('wact-button');
      action.slot = 'action';
      action.dataset.action = 'group';
      action.dataset.groupId = group.id;
      // The visible label comes first in the accessible name, then the group it acts on.
      action.append(document.createTextNode(actionLabel), visuallyHidden(` (${group.label})`));
      el.append(action);
    }
    const hint = group.hint?.trim();
    if (!hasActions && hint) {
      const span = document.createElement('span');
      span.slot = 'action';
      span.className = 'hint';
      span.textContent = hint;
      el.append(span);
    }
    const teams = this.capped(group.teams);
    if (teams.length === 0) el.append(this.emptyState('group-empty-message'));
    teams.forEach((entry, index) => el.append(this.renderItem(entry, index + 1)));
    return el;
  }

  private renderItem(entry: TeamListTeam, rank: number): HTMLElement {
    const item = document.createElement('wact-list-item');
    item.setAttribute('interactive', 'link');
    item.setAttribute('chevron', '');
    item.dataset.teamId = String(entry.id);
    if (this.ranked) {
      const span = document.createElement('span');
      span.slot = 'leading';
      span.className = 'rank';
      span.textContent = String(rank);
      item.append(span);
    }
    item.append(identity(entry));
    if (entry.record) {
      const record = document.createElement('span');
      record.slot = 'trailing';
      record.className = 'record';
      record.textContent = recordText(entry.record);
      item.append(record);
    }
    return item;
  }

  private renderGrid(): HTMLElement {
    const teams = this.capped(this._groups ? this._groups.flatMap((g) => g.teams) : this._teams);
    if (teams.length === 0) {
      const list = document.createElement('wact-list');
      list.setAttribute('aria-label', this.text('label', DEFAULT_LABEL));
      list.append(this.emptyState('empty-message'));
      return list;
    }
    const grid = document.createElement('div');
    grid.className = 'grid';
    grid.setAttribute('role', 'list');
    grid.setAttribute('aria-label', this.text('label', DEFAULT_LABEL));
    for (const entry of teams) {
      const cell = document.createElement('div');
      cell.setAttribute('role', 'listitem');
      const card = document.createElement('wact-card');
      card.setAttribute('interactive', 'link');
      card.setAttribute('chevron', '');
      card.dataset.teamId = String(entry.id);
      const content = document.createElement('div');
      content.className = 'card-body';
      content.append(identity(entry));
      if (entry.record) {
        const record = document.createElement('span');
        record.className = 'record';
        record.textContent = recordText(entry.record);
        content.append(record);
      }
      card.append(content);
      cell.append(card);
      grid.append(cell);
    }
    return grid;
  }

  private emptyState(attribute: 'empty-message' | 'group-empty-message'): HTMLElement {
    const empty = document.createElement('wact-empty-state');
    empty.setAttribute('message', this.text(attribute, DEFAULT_EMPTY));
    return empty;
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

/** The team's mark, name and supporting line. */
function identity(entry: TeamListTeam): HTMLElement {
  const el = document.createElement('wact-team-identity');
  el.setAttribute('name', entry.team?.name?.trim() || `Team ${entry.id}`);
  const attrs: [string, string | null | undefined][] = [
    ['meta', entry.supporting],
    ['logo', entry.logo],
    ['color', entry.color],
  ];
  for (const [name, value] of attrs) if (value?.trim()) el.setAttribute(name, value.trim());
  return el;
}

function recordText(record: LeagueTeamRecord): string {
  return `${record.wins}-${record.losses}-${record.ties}`;
}

function hiddenFromReaders(text: string): HTMLElement {
  const span = document.createElement('span');
  span.setAttribute('aria-hidden', 'true');
  span.textContent = text;
  return span;
}

function visuallyHidden(text: string): HTMLElement {
  const span = document.createElement('span');
  span.className = 'visually-hidden';
  span.textContent = text;
  return span;
}

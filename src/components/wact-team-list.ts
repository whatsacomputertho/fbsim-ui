import type { FootballTeam, LeagueTeamRecord } from '@whatsacomputertho/fbsim-core/web';
import { COLOR_CSS, LAYOUT_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import {
  FOCUS_KEY,
  VISUALLY_HIDDEN_CSS,
  hiddenFromReaders,
  keepingFocus,
  plainCopy,
  positiveInteger,
  setOrRemove,
  teamName,
  visuallyHidden,
  headingLevel,
  emit,
  bool,
  reflect,
} from './shared.js';
import type { TeamMark } from './wact-team-mark.js';
import { WACTElement } from './wact-element.js';

/**
 * One team in the list. `team` and `record` are fbsim-core values as they are
 * (`LeagueSeason.teams`, `LeagueSeason.standings`); the rest is what the view adds.
 */
export interface TeamListTeam {
  id: number;
  /** The team's ratings and name, as data or a core object; without it the name is "Team N". */
  team?: FootballTeam | null;
  record?: LeagueTeamRecord | null;
  /** The line under the name: "1 championship", "East · North". */
  supporting?: string | null;
  /** Its logo and color, until fbsim-core's team holds them (doc/fbsim-core-requests.md, 4). */
  mark?: TeamMark | null;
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
const DEFAULT_HEADING_LEVEL = 2;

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
      --wact-comp-team-list-group-gap:   var(--wact-sys-spacing-xl);
      --wact-comp-team-list-action-gap:  var(--wact-sys-spacing-xs);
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

    .grid-groups {
      display: flex;
      flex-direction: column;
      gap: var(--wact-comp-team-list-group-gap);
    }

    .group-actions {
      display: inline-flex;
      align-items: center;
      gap: var(--wact-comp-team-list-action-gap);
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

    ${VISUALLY_HIDDEN_CSS}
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
 * - `layout`: `list` (default) or `grid`, interactive cards for the league dashboard. With
 *   groups, each group's cards sit under its heading (a `wact-section`), with the group's
 *   buttons or hint beside the heading.
 * - `limit`: the most teams in each group, in either layout (the top four on the league
 *   dashboard); without groups, the most teams.
 * - `heading-level`: the level of the group headings in the grid (2 to 6, default 2).
 * - `label`: the list's accessible name (default "Teams").
 * - `empty-message`: shown when there are no teams and no groups (default "No teams yet").
 * - `group-empty-message`: shown in a group with no teams (default "No teams yet").
 *
 * A group with `actions: false` has neither button; its `hint` shows in the bar instead. A row,
 * card or button that has focus when the teams change keeps it.
 *
 * Events (bubble, not composed): `team-open { id }`, `group-action { groupId }`,
 * `group-edit { groupId }`, `footer-action`.
 */
export class WACTTeamList extends WACTElement {
  static readonly tagName = 'wact-team-list' as const;

  private _teams: TeamListTeam[] = [];
  private _groups: TeamListGroup[] | null = null;

  constructor() {
    super(template);
    // Rows, cards and buttons fire inside this shadow root; the host says what they mean.
    const open = (e: Event): void => {
      const target = (e.target as HTMLElement).closest('[data-team-id]') as HTMLElement | null;
      if (!target) return;
      emit<TeamListTeamOpenDetail>(this, 'team-open', { id: Number(target.dataset.teamId) });
    };
    this.root.addEventListener('item-activate', open);
    this.root.addEventListener('card-activate', open);
    this.root.addEventListener('click', (e) => {
      const button = (e.target as HTMLElement).closest('[data-action]') as HTMLElement | null;
      if (!button || button.hasAttribute('disabled')) return;
      const action = button.dataset.action;
      if (action === 'footer') emit(this, 'footer-action');
      else if (action === 'group' || action === 'edit') {
        emit<TeamListGroupDetail>(this, action === 'group' ? 'group-action' : 'group-edit', {
          groupId: button.dataset.groupId ?? '',
        });
      }
    });
  }

  static readonly observedAttributes = [
    'ranked',
    'group-editable',
    'group-action-label',
    'footer-action-label',
    'layout',
    'limit',
    'heading-level',
    'label',
    'empty-message',
    'group-empty-message',
  ] as const;

  get teams(): TeamListTeam[] {
    return plainCopy(this._groups ? this._groups.flatMap((g) => g.teams) : this._teams);
  }

  set teams(value: readonly TeamListTeam[] | null | undefined) {
    this._teams = plainCopy([...(value ?? [])]);
    this._groups = null;
    this.render();
  }

  get groups(): TeamListGroup[] | null {
    return this._groups ? plainCopy(this._groups) : null;
  }

  set groups(value: readonly TeamListGroup[] | null | undefined) {
    this._groups = value ? plainCopy([...value]) : null;
    this._teams = [];
    this.render();
  }

  declare ranked: boolean;
  declare groupEditable: boolean;

  static {
    reflect(this, {
      ranked: bool('ranked'),
      groupEditable: bool('group-editable'),
    });
  }

  get layout(): TeamListLayout {
    return this.getAttribute('layout') === 'grid' ? 'grid' : 'list';
  }

  set layout(value: TeamListLayout) {
    this.setAttribute('layout', value);
  }

  /** The most teams in each group, or null for all of them. */
  get limit(): number | null {
    return positiveInteger(this, 'limit');
  }

  set limit(value: number | null) {
    setOrRemove(this, 'limit', value);
  }

  private get headingLevel(): number {
    return headingLevel(this, { min: 2, fallback: DEFAULT_HEADING_LEVEL });
  }

  private text(name: string, fallback = ''): string {
    return this.getAttribute(name)?.trim() || fallback;
  }

  // ── Rendering ───────────────────────────────────────────────────────────

  private capped(teams: readonly TeamListTeam[]): TeamListTeam[] {
    return teams.slice(0, this.limit ?? undefined);
  }

  private render(): void {
    if (!this._initialized) return;
    const body = this.el('body');
    const content = this.layout === 'grid' ? this.renderGrid() : this.renderList();
    const footerLabel = this.text('footer-action-label');
    const nodes: Node[] = [content];
    if (footerLabel) {
      const button = document.createElement('wact-button');
      button.className = 'footer-action';
      button.dataset.action = 'footer';
      button.setAttribute(FOCUS_KEY, 'footer');
      button.textContent = footerLabel;
      nodes.push(button);
    }
    keepingFocus(this.root, () => body.replaceChildren(...nodes));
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
    for (const node of this.groupActions(group)) {
      node.slot = 'action';
      el.append(node);
    }
    const teams = this.capped(group.teams);
    if (teams.length === 0) el.append(this.emptyState('group-empty-message'));
    teams.forEach((entry, index) => el.append(this.renderItem(entry, index + 1)));
    return el;
  }

  /** The group's ✎ and action buttons, or its hint when it has no actions. */
  private groupActions(group: TeamListGroup): HTMLElement[] {
    const nodes: HTMLElement[] = [];
    const hasActions = group.actions !== false;
    if (hasActions && this.groupEditable) {
      const edit = document.createElement('wact-button');
      edit.dataset.action = 'edit';
      edit.dataset.groupId = group.id;
      edit.setAttribute(FOCUS_KEY, `edit-${group.id}`);
      edit.setAttribute('tooltip', `Edit ${group.label}`);
      edit.append(hiddenFromReaders('✎'), visuallyHidden(`Edit ${group.label}`));
      nodes.push(edit);
    }
    const actionLabel = this.text('group-action-label');
    if (hasActions && actionLabel) {
      const action = document.createElement('wact-button');
      action.dataset.action = 'group';
      action.dataset.groupId = group.id;
      action.setAttribute(FOCUS_KEY, `group-${group.id}`);
      // The visible label comes first in the accessible name, then the group it acts on.
      action.append(document.createTextNode(actionLabel), visuallyHidden(` (${group.label})`));
      nodes.push(action);
    }
    const hint = group.hint?.trim();
    if (!hasActions && hint) {
      const span = document.createElement('span');
      span.className = 'hint';
      span.textContent = hint;
      nodes.push(span);
    }
    return nodes;
  }

  private renderItem(entry: TeamListTeam, rank: number): HTMLElement {
    const item = document.createElement('wact-list-item');
    item.setAttribute('interactive', 'link');
    item.setAttribute('chevron', '');
    item.dataset.teamId = String(entry.id);
    item.setAttribute(FOCUS_KEY, `team-${entry.id}`);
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
    const label = this.text('label', DEFAULT_LABEL);
    if (!this._groups) return this.renderCards(this.capped(this._teams), label, 'empty-message');
    if (this._groups.length === 0) return this.renderCards([], label, 'empty-message');

    // One heading per group, its buttons beside it, then its own grid; `limit` is per group.
    const wrapper = document.createElement('div');
    wrapper.className = 'grid-groups';
    wrapper.setAttribute('role', 'group');
    wrapper.setAttribute('aria-label', label);
    for (const group of this._groups) {
      const section = document.createElement('wact-section');
      section.setAttribute('label', group.label);
      section.setAttribute('heading-level', String(this.headingLevel));
      section.dataset.groupId = group.id;
      const actions = this.groupActions(group);
      if (actions.length > 0) {
        const holder = document.createElement('span');
        holder.slot = 'action';
        holder.className = 'group-actions';
        holder.append(...actions);
        section.append(holder);
      }
      const cards = this.renderCards(this.capped(group.teams), group.label, 'group-empty-message');
      section.append(cards);
      wrapper.append(section);
    }
    return wrapper;
  }

  /** A grid of team cards named `label`, or the empty state when there are none. */
  private renderCards(
    teams: readonly TeamListTeam[],
    label: string,
    empty: 'empty-message' | 'group-empty-message',
  ): HTMLElement {
    if (teams.length === 0) {
      const list = document.createElement('wact-list');
      list.setAttribute('aria-label', label);
      list.append(this.emptyState(empty));
      return list;
    }
    const grid = document.createElement('div');
    grid.className = 'grid';
    grid.setAttribute('role', 'list');
    grid.setAttribute('aria-label', label);
    for (const entry of teams) {
      const cell = document.createElement('div');
      cell.setAttribute('role', 'listitem');
      const card = document.createElement('wact-card');
      card.setAttribute('interactive', 'link');
      card.setAttribute('chevron', '');
      card.dataset.teamId = String(entry.id);
      card.setAttribute(FOCUS_KEY, `team-${entry.id}`);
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
      this.resolveReady();
    }
    this.render();
  }
}

/** The team's mark, name and supporting line. */
function identity(entry: TeamListTeam): HTMLElement {
  const el = document.createElement('wact-team-identity');
  el.setAttribute('name', teamName(entry.team?.name, entry.id));
  const attrs: [string, string | null | undefined][] = [
    ['meta', entry.supporting],
    ['logo', entry.mark?.logo],
    ['color', entry.mark?.color],
  ];
  for (const [name, value] of attrs) if (value?.trim()) el.setAttribute(name, value.trim());
  return el;
}

function recordText(record: LeagueTeamRecord): string {
  return `${record.wins}-${record.losses}-${record.ties}`;
}

import { COLOR_CSS, LAYOUT_CSS, SHAPE_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import type { WACTBracketMatchup } from './wact-bracket-matchup.js';
import type { WACTBracketRound } from './wact-bracket-round.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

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
      --wact-comp-bracket-column-gap:         var(--wact-sys-spacing-3xl);
      --wact-comp-bracket-group-gap:          var(--wact-sys-spacing-xl);
      --wact-comp-bracket-label-gap:          var(--wact-sys-spacing-sm);
      --wact-comp-bracket-line-width:         var(--wact-ref-layout-px-1);
      --wact-comp-bracket-focus-allowance:    var(--wact-ref-layout-px-4);
      --wact-comp-bracket-champion-width:     var(--wact-ref-layout-px-96);
      --wact-comp-bracket-champion-height:    var(--wact-ref-layout-px-32);
      --wact-comp-bracket-champion-padding:   var(--wact-sys-spacing-sm);
      --wact-comp-bracket-border-width:       var(--wact-ref-layout-px-1);

      /* Typeface */
      --wact-comp-bracket-label-size:         var(--wact-sys-typeface-body-small-size);
      --wact-comp-bracket-group-label-size:   var(--wact-sys-typeface-body-small-size);
      --wact-comp-bracket-champion-size:      var(--wact-sys-typeface-body-small-size);

      /* Color palette */
      --wact-comp-bracket-label-color:        var(--wact-sys-color-on-surface-variant);
      --wact-comp-bracket-group-label-color:  var(--wact-sys-color-on-surface);
      --wact-comp-bracket-line-color:         var(--wact-sys-color-outline);
      --wact-comp-bracket-champion-color:     var(--wact-sys-color-surface);
      --wact-comp-bracket-champion-border-color: var(--wact-sys-color-outline-card);
      --wact-comp-bracket-champion-label-color:  var(--wact-sys-color-on-surface);
      --wact-comp-bracket-champion-tbd-label-color: var(--wact-sys-color-on-surface-subtle);

      /* Shape */
      --wact-comp-bracket-champion-shape:     var(--wact-sys-shape-corner-small);

      display: block;
      max-width: 100%;
      font-family: var(--wact-sys-typeface-font-family);
      line-height: var(--wact-sys-typeface-line-height-body);
    }

    :host([hidden]) {
      display: none;
    }

    /* Scrolls sideways when wider than its container; the labels scroll with it. */
    #scroller {
      overflow-x: auto;
      /* Room for the games' focus rings, which the scroll box would otherwise clip. */
      padding: var(--wact-comp-bracket-focus-allowance);
    }

    /* A nested bracket is a group inside its parent's scroll box. */
    #scroller.nested {
      overflow: visible;
      padding: 0;
    }

    /*
     * Columns, left to right: nested brackets stacked in the first, then each round, then the
     * champion slot. With nested brackets there is a header row over them; the rounds after
     * them span every row.
     */
    #grid {
      position: relative;
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: max-content;
      column-gap: var(--wact-comp-bracket-column-gap);
      row-gap: var(--wact-comp-bracket-group-gap);
      width: max-content;
    }

    ::slotted(wact-bracket) {
      grid-column: 1;
    }

    #grid.grouped ::slotted(wact-bracket-round),
    #grid.grouped #champion-column {
      grid-row: 1 / -1;
      /* Puts the first game halfway between the nested brackets' finals, past their labels. */
      --wact-bracket-round-offset: calc(
        2 * var(--wact-comp-bracket-group-label-size) + var(--wact-comp-bracket-group-gap)
      );
    }

    /* Inside a nested bracket the outer bracket labels the columns once. */
    #scroller.nested ::slotted(wact-bracket-round) {
      --wact-bracket-round-label-display: none;
    }

    /* Matches wact-bracket-round's label, so the headers line up. */
    .label {
      box-sizing: border-box;
      height: 2em;
      margin: 0 0 var(--wact-comp-bracket-label-gap);
      font-size: var(--wact-comp-bracket-label-size);
      font-weight: var(--wact-sys-typeface-weight-bold);
      color: var(--wact-comp-bracket-label-color);
      white-space: nowrap;
      /* The source text keeps its case, so screen readers read words rather than letters. */
      text-transform: uppercase;
    }

    #group-labels {
      display: none;
      grid-row: 1;
      grid-column: 1;
      column-gap: var(--wact-comp-bracket-column-gap);
    }

    #grid.grouped #group-labels {
      display: flex;
    }

    /* The nested bracket's own name, e.g. "East Conference". */
    #group-label {
      display: none;
      box-sizing: border-box;
      height: 2em;
      margin: 0;
      font-size: var(--wact-comp-bracket-group-label-size);
      font-weight: var(--wact-sys-typeface-weight-bold);
      color: var(--wact-comp-bracket-group-label-color);
      white-space: nowrap;
      text-transform: uppercase;
    }

    #scroller.nested #group-label {
      display: block;
    }

    #champion-column {
      display: flex;
      flex-direction: column;
    }

    #champion-column[hidden] {
      display: none;
    }

    #champion-area {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: center;
      padding-top: var(--wact-bracket-round-offset, 0);
    }

    #champion {
      display: flex;
      align-items: center;
      box-sizing: border-box;
      width: var(--wact-comp-bracket-champion-width);
      min-height: var(--wact-comp-bracket-champion-height);
      padding: 0 var(--wact-comp-bracket-champion-padding);
      background-color: var(--wact-comp-bracket-champion-color);
      color: var(--wact-comp-bracket-champion-label-color);
      border: var(--wact-comp-bracket-border-width) solid
        var(--wact-comp-bracket-champion-border-color);
      border-radius: var(--wact-comp-bracket-champion-shape);
      font-size: var(--wact-comp-bracket-champion-size);
      font-weight: var(--wact-sys-typeface-weight-bold);
    }

    /* No winner yet: dashed, like a game whose teams are not known (wact-bracket-matchup). */
    #champion.tbd {
      border-style: dashed;
      color: var(--wact-comp-bracket-champion-tbd-label-color);
      font-weight: var(--wact-sys-typeface-weight-normal);
    }

    #champion-name {
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }

    /* Connectors, drawn over the grid from each game to the game it feeds. */
    #lines {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      overflow: visible;
      pointer-events: none;
    }

    #lines path {
      fill: none;
      stroke: var(--wact-comp-bracket-line-color);
      stroke-width: var(--wact-comp-bracket-line-width);
    }

    @media (forced-colors: active) {
      #lines path {
        stroke: CanvasText;
      }

      #champion {
        border-color: CanvasText;
      }

      .label,
      #group-label {
        color: CanvasText;
      }

      #champion.tbd {
        color: GrayText;
      }
    }
  </style>
  <div id="scroller" part="scroller">
    <div id="group-label" part="group-label" aria-hidden="true"></div>
    <div id="grid" part="grid">
      <div id="group-labels" aria-hidden="true"></div>
      <slot></slot>
      <div id="champion-column" part="champion-column" role="group" hidden>
        <div id="champion-label" class="label" aria-hidden="true"></div>
        <div id="champion-area">
          <div id="champion" part="champion" class="tbd">
            <span id="champion-name">TBD</span>
          </div>
        </div>
      </div>
      <svg id="lines" aria-hidden="true" focusable="false"></svg>
    </div>
  </div>
`;

const isRound = (el: Element): el is WACTBracketRound => el.localName === 'wact-bracket-round';
const isBracket = (el: Element): el is WACTBracket => el.localName === 'wact-bracket';
const isBye = (el: Element | null | undefined): boolean => !el || el.hasAttribute('bye');

/*
 * Read from the markup rather than the children's own getters, so the bracket works whatever
 * order the elements are defined in.
 */
const roundsOf = (bracket: Element): WACTBracketRound[] =>
  Array.from(bracket.children).filter(isRound);
const gamesOf = (round: Element): WACTBracketMatchup[] =>
  Array.from(round.children).filter(
    (el): el is WACTBracketMatchup => el.localName === 'wact-bracket-matchup',
  );
const finalOf = (bracket: Element): WACTBracketMatchup | null =>
  gamesOf(roundsOf(bracket).at(-1) ?? bracket).find((game) => !isBye(game)) ?? null;

/**
 * A playoff bracket drawn left to right.
 *
 * `wact-bracket-round` children hold `wact-bracket-matchup`s in bracket order, so games 1 and 2
 * of a round feed game 1 of the next. Each round shares its column's height evenly among its
 * games, so every game sits halfway between its feeders, and the bracket draws the connectors
 * (hidden from assistive technology). A bye is a `wact-bracket-matchup` with `bye`: a gap in the
 * first round, with the seeded team starting in the next and no connector on its side.
 *
 * Nested `wact-bracket` children (with `label`, e.g. "East Conference") stack in the first
 * column, and the final of each feeds the next round in order: conference brackets feeding the
 * Winners Bracket. They need the same number of rounds and first-round slots, as conference
 * brackets do; the first nested bracket's round labels head the column.
 *
 * Attributes: `champion-label` (adds a last slot showing the final's winner, or TBD), `label`
 * (the bracket's name; shown above a nested bracket).
 *
 * Accessibility: a group of rounds, each a group named for the round and its games
 * ("Semifinals, 2 games"), so a screen reader hears where it is. Tab runs round by round, top to
 * bottom, skipping games that cannot be opened yet. Scrolls sideways when wider than its
 * container.
 */
export class WACTBracket extends HTMLElement {
  static readonly tagName = 'wact-bracket' as const;

  readonly root: ShadowRoot;

  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;
  private _layoutPending = false;
  private _mutationObserver: MutationObserver | null = null;
  private _resizeObserver: ResizeObserver | null = null;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));
    this.root.querySelector('slot')?.addEventListener('slotchange', () => this.scheduleLayout());
  }

  static get observedAttributes(): string[] {
    return ['champion-label', 'label'];
  }

  get label(): string {
    return this.getAttribute('label') ?? '';
  }

  set label(value: string) {
    this.setAttribute('label', value);
  }

  get championLabel(): string | null {
    return this.getAttribute('champion-label');
  }

  set championLabel(value: string | null) {
    if (value === null) this.removeAttribute('champion-label');
    else this.setAttribute('champion-label', value);
  }

  /** True inside another `wact-bracket`: a conference bracket feeding the parent's rounds. */
  get nested(): boolean {
    return this.parentElement?.localName === WACTBracket.tagName;
  }

  /** The rounds, in order, not counting those of nested brackets. */
  get rounds(): WACTBracketRound[] {
    return roundsOf(this);
  }

  /** The nested brackets, in the order they feed the first round. */
  get groups(): WACTBracket[] {
    return Array.from(this.children).filter(isBracket);
  }

  /** The bracket's last game: the first game of its last round that is not a bye. */
  get final(): WACTBracketMatchup | null {
    return finalOf(this);
  }

  /** The final's winner, or `null` while the final is not over (or has no game yet). */
  get champion(): string | null {
    const final = this.final;
    return final && 'winner' in final ? (final.winner?.name ?? null) : null;
  }

  private el<T extends Element = HTMLElement>(id: string): T {
    return this.root.getElementById(id) as unknown as T;
  }

  /** Coalesces the changes of one task into one layout pass. */
  private scheduleLayout(): void {
    if (this._layoutPending) return;
    this._layoutPending = true;
    queueMicrotask(() => {
      this._layoutPending = false;
      if (this.isConnected) this.layout();
    });
  }

  private layout(): void {
    const nested = this.nested;
    const groups = this.groups;
    const grid = this.el('grid');

    this.el('scroller').classList.toggle('nested', nested);
    grid.classList.toggle('grouped', groups.length > 0);
    grid.style.gridTemplateRows = groups.length > 0 ? `auto repeat(${groups.length}, auto)` : '';

    this.el('group-label').textContent = nested ? this.label : '';
    this.setAttribute('role', 'group');
    if (this.label.trim()) this.setAttribute('aria-label', this.label.trim());
    else this.removeAttribute('aria-label');

    this.renderGroupLabels(groups);
    this.renderChampion(nested);
    this.drawLines();
  }

  /** Heads the nested brackets' columns with the first nested bracket's round labels. */
  private renderGroupLabels(groups: WACTBracket[]): void {
    const container = this.el('group-labels');
    const rounds = groups[0]?.rounds ?? [];
    container.replaceChildren(
      ...rounds.map((round) => {
        const label = document.createElement('div');
        label.className = 'label';
        label.textContent = round.getAttribute('label') ?? '';
        const width = round.getBoundingClientRect().width;
        if (width > 0) label.style.width = `${width}px`;
        return label;
      }),
    );
  }

  private renderChampion(nested: boolean): void {
    const column = this.el('champion-column');
    const label = this.championLabel;
    column.hidden = nested || label === null;
    if (column.hidden) return;

    const champion = this.champion;
    this.el('champion-label').textContent = label ?? '';
    column.setAttribute('aria-label', label ?? '');
    this.el('champion').classList.toggle('tbd', champion === null);
    const name = this.el('champion-name');
    name.textContent = champion ?? 'TBD';
    name.title = champion ?? '';
  }

  /** Draws a connector from each game to the game it feeds, and from the final to the champion. */
  private drawLines(): void {
    const svg = this.el<SVGSVGElement>('lines');
    const origin = this.el('grid').getBoundingClientRect();
    const paths: string[] = [];
    const connect = (from: Element, to: Element): void => {
      paths.push(connector(from.getBoundingClientRect(), to.getBoundingClientRect(), origin));
    };

    // The nested brackets' finals feed the first round; without them it has no feeders.
    let feeders: (Element | null)[] = this.groups.map(finalOf);
    this.rounds.forEach((round, index) => {
      const games = gamesOf(round);
      if (index > 0 || feeders.length > 0) {
        games.forEach((game, slot) => {
          if (isBye(game)) return;
          for (const feeder of [feeders[2 * slot], feeders[2 * slot + 1]]) {
            if (feeder && !isBye(feeder)) connect(feeder, game);
          }
        });
      }
      feeders = games;
    });

    const final = this.final;
    if (final && !this.el('champion-column').hidden) connect(final, this.el('champion'));

    svg.replaceChildren(
      ...paths.map((d) => {
        const path = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('d', d);
        return path;
      }),
    );
  }

  attributeChangedCallback(_name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return;
    this.scheduleLayout();
  }

  connectedCallback(): void {
    // Games added or removed, byes, and a final ending all change what is drawn.
    this._mutationObserver ??= new MutationObserver(() => this.scheduleLayout());
    this._mutationObserver.observe(this, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['bye', 'status', 'label', 'hidden'],
    });
    // A change of size (text resizing, longer names, fonts loading) moves the games.
    if (typeof ResizeObserver === 'function') {
      this._resizeObserver ??= new ResizeObserver(() => this.scheduleLayout());
      this._resizeObserver.observe(this.el('grid'));
    }
    this.scheduleLayout();

    if (this._initialized) return;
    this._initialized = true;
    this._readyPromise ??= new Promise((r) => (this._resolveReady = r));
    this._resolveReady?.();
  }

  disconnectedCallback(): void {
    this._mutationObserver?.disconnect();
    this._resizeObserver?.disconnect();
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

/**
 * A connector from the side of one box facing the other to the middle of the other: across,
 * then up or down halfway, then across. Works left to right and right to left.
 */
function connector(from: DOMRect, to: DOMRect, origin: DOMRect): string {
  const forward = to.left >= from.right;
  const x1 = (forward ? from.right : from.left) - origin.left;
  const x2 = (forward ? to.left : to.right) - origin.left;
  const y1 = from.top + from.height / 2 - origin.top;
  const y2 = to.top + to.height / 2 - origin.top;
  const xm = (x1 + x2) / 2;
  return `M ${x1} ${y1} H ${xm} V ${y2} H ${x2}`;
}

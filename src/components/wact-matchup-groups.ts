import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import type { WACTMatchupList } from './wact-matchup-list.js';
import type { WACTSection } from './wact-section.js';
import { CONTAINER_WIDTH, headingLevel, emit, bool, reflect, text } from './shared.js';
import { WACTElement } from './wact-element.js';

const LIST_TAG = 'wact-matchup-list';

const DEFAULT_HEADING_LEVEL = 2;

/** The deepest heading a list can take. */
const MAX_HEADING_LEVEL = 6;

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}

    :host {
      /* Layout */
      display: block;
      font-family: var(--wact-sys-typeface-font-family);
      line-height: var(--wact-sys-typeface-line-height-body);
      --wact-comp-matchup-groups-row-gap:     var(--wact-sys-spacing-lg);
      --wact-comp-matchup-groups-column-gap:  var(--wact-sys-spacing-xl);
    }

    :host([hidden]) {
      display: none;
    }

    /* The groups' own width decides the columns, so a narrow dashboard column keeps one. */
    #body {
      container-type: inline-size;
    }

    #groups {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      align-items: start;
      row-gap: var(--wact-comp-matchup-groups-row-gap);
      column-gap: var(--wact-comp-matchup-groups-column-gap);
    }

    /*
     * Expanded: two groups to a row, in conference order, once two fit side by side. The same
     * width as wact-matchup-list's columns; custom properties cannot be used in a container
     * condition, so it is written out.
     */
    @container (min-width: ${CONTAINER_WIDTH.twoColumns}px) {
      #groups {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    /* Stacked: one group per row at any width, so each list spans the whole width. */
    #groups.stacked {
      grid-template-columns: minmax(0, 1fr);
    }

    [hidden] {
      display: none !important;
    }
  </style>
  <wact-section id="section" part="section">
    <span id="meta" slot="meta" hidden></span>
    <a id="action" slot="action" href="#" part="action" hidden></a>
    <div id="body">
      <div id="groups" part="groups"><slot></slot></div>
    </div>
  </wact-section>
`;

/**
 * Several matchup lists under one heading, one per conference: a section (label, meta, action)
 * holding `wact-matchup-list` children, each labelled with its conference. The lists sit two to
 * a row once two fit side by side (the default), or one per row with `stacked`, in the order
 * they are written.
 *
 * Attributes:
 * - `label`: the heading; the section is a region named by it.
 * - `heading-level`: 2 (default) to 5. Each list's heading is set one level below it.
 * - `meta`: a short summary after the heading ("1 of 2 final").
 * - `action-label`: shows a link after the meta; activating it fires `section-action`. The
 *   action belongs to the whole round, so it sits on this heading, not on the lists.
 * - `stacked`: one list per row at any width, instead of two once two fit. Each list still lays
 *   out its own cards (see its own `stacked`).
 *
 * Slot: default (`wact-matchup-list` elements). Each list keeps its own list of cards and its
 * own empty state, so a conference with no game this round stays listed.
 *
 * Events (bubble, not composed): `section-action`; `matchup-open` comes from the cards.
 */
export class WACTMatchupGroups extends WACTElement {
  static readonly tagName = 'wact-matchup-groups' as const;

  constructor() {
    super(template);

    this.listSlot.addEventListener('slotchange', () => this.syncLists());
    this.el('action').addEventListener('click', (e) => {
      // The groups have no address to go to; the view handles the action.
      e.preventDefault();
      emit(this, 'section-action');
    });
  }

  static readonly observedAttributes = [
    'label',
    'heading-level',
    'meta',
    'action-label',
    'stacked',
  ] as const;

  declare label: string;
  declare meta: string;
  declare actionLabel: string;
  /** One list per row at any width, instead of two once two fit. */
  declare stacked: boolean;

  static {
    reflect(this, {
      label: text('label'),
      meta: text('meta'),
      actionLabel: text('action-label'),
      stacked: bool('stacked'),
    });
  }

  /** The heading level, 2 to 5, so every list can sit one level below it. */
  get headingLevel(): number {
    return headingLevel(this, {
      min: 2,
      max: MAX_HEADING_LEVEL - 1,
      fallback: DEFAULT_HEADING_LEVEL,
    });
  }

  set headingLevel(value: number) {
    this.setAttribute('heading-level', String(value));
  }

  /** The lists, in order. */
  get lists(): WACTMatchupList[] {
    return this.listSlot
      .assignedElements()
      .filter((el): el is WACTMatchupList => el.localName === LIST_TAG);
  }

  private get listSlot(): HTMLSlotElement {
    return this.root.querySelector('slot') as HTMLSlotElement;
  }

  /**
   * Puts a header part in its section slot, or takes it out: the section shows a slot only
   * while something is assigned to it. An unassigned part is hidden, not left in the content.
   */
  private assign(part: HTMLElement, slot: string, shown: boolean): void {
    part.hidden = !shown;
    if (shown) part.setAttribute('slot', slot);
    else part.removeAttribute('slot');
  }

  private render(): void {
    const section = this.el<WACTSection>('section');
    if (this.label) section.setAttribute('label', this.label);
    else section.removeAttribute('label');
    section.setAttribute('heading-level', String(this.headingLevel));

    const meta = this.el('meta');
    meta.textContent = this.meta;
    this.assign(meta, 'meta', Boolean(this.meta));

    const action = this.el('action');
    action.textContent = this.actionLabel;
    this.assign(action, 'action', Boolean(this.actionLabel));

    this.el('groups').classList.toggle('stacked', this.stacked);
    this.syncLists();
  }

  /** Each list's heading sits one level below the groups' heading. */
  private syncLists(): void {
    const level = String(this.headingLevel + 1);
    for (const list of this.lists) {
      if (list.getAttribute('heading-level') !== level) list.setAttribute('heading-level', level);
    }
  }

  attributeChangedCallback(_name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return;
    this.render();
  }

  connectedCallback(): void {
    this.render();
    if (this._initialized) return;
    this._initialized = true;
    this.resolveReady();
  }
}

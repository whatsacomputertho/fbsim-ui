import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import type { WACTMatchupCard } from './wact-matchup-card.js';
import type { WACTSection } from './wact-section.js';
import { CONTAINER_WIDTH, emit, bool, reflect, text } from './shared.js';
import { WACTElement } from './wact-element.js';

const CARD_TAG = 'wact-matchup-card';

/** The parent that nests lists, each labelled one heading level below its own. */
const GROUPS_TAG = 'wact-matchup-groups';

const DEFAULT_EMPTY_MESSAGE = 'No games';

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
      --wact-comp-matchup-list-row-gap:     var(--wact-sys-spacing-sm);
      --wact-comp-matchup-list-column-gap:  var(--wact-sys-spacing-lg);
      --wact-comp-matchup-list-note-gap:    var(--wact-sys-spacing-sm);

      /* Typeface */
      --wact-comp-matchup-list-note-size:   var(--wact-sys-typeface-body-small-size);

      /* Color palette */
      --wact-comp-matchup-list-note-color:  var(--wact-sys-color-on-surface-variant);
    }

    :host([hidden]) {
      display: none;
    }

    /* The list's own width decides the columns, so a narrow dashboard column keeps one. */
    #body {
      container-type: inline-size;
    }

    #cards {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      row-gap: var(--wact-comp-matchup-list-row-gap);
      column-gap: var(--wact-comp-matchup-list-column-gap);
    }

    /*
     * Expanded: two columns once two cards fit side by side, in the same order. Custom
     * properties cannot be used in a container condition, so the width is written out.
     */
    @container (min-width: ${CONTAINER_WIDTH.twoColumns}px) {
      #cards {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    /* Stacked: one column at any width, so each card spans the whole list. */
    #cards.stacked {
      grid-template-columns: minmax(0, 1fr);
    }

    #note {
      display: block;
      margin-top: var(--wact-comp-matchup-list-note-gap);
      font-size: var(--wact-comp-matchup-list-note-size);
      color: var(--wact-comp-matchup-list-note-color);
    }

    [hidden] {
      display: none !important;
    }
  </style>
  <wact-section id="section" part="section">
    <span id="meta" slot="meta" hidden></span>
    <a id="action" slot="action" href="#" part="action" hidden></a>
    <div id="body">
      <div id="cards" part="cards" role="list"><slot></slot></div>
      <wact-empty-state id="empty" part="empty" hidden></wact-empty-state>
      <span id="note" part="note" hidden><slot name="note"></slot></span>
    </div>
  </wact-section>
`;

/**
 * A section of matchup cards: a heading with an optional meta ("1 of 2 final") and action
 * ("View week →"), then the cards: in two columns once the list is wide enough for two side by
 * side (the default), or always in one column with `stacked`. It is the list for every screen that shows games: week, schedule,
 * dashboard, the compact bracket and the start playoffs preview.
 *
 * Attributes:
 * - `label`: the heading; the section is a region named by it.
 * - `heading-level`: 2 to 6 (default 2). Inside `wact-matchup-groups` the groups set it one
 *   level below their own heading (3 until they do).
 * - `meta`: a short summary after the heading.
 * - `action-label`: shows a link after the meta; activating it fires `section-action`.
 * - `preview`: every card is a preview (games that do not exist yet).
 * - `stacked`: one card per row at any width, each spanning the list, instead of two columns
 *   once two cards fit.
 * - `empty-message`: shown when there are no cards (default "No games").
 *
 * Slots: default (`wact-matchup-card` elements, in order), `note` (a line under the cards).
 *
 * The cards are a list, so a screen reader announces how many games there are.
 *
 * Events (bubble, not composed): `section-action`; `matchup-open` comes from the cards.
 */
export class WACTMatchupList extends WACTElement {
  static readonly tagName = 'wact-matchup-list' as const;

  /** The cards this list made previews, so removing `preview` restores only those. */
  private _previewed = new WeakSet<WACTMatchupCard>();

  constructor() {
    super(template);

    this.cardSlot.addEventListener('slotchange', () => this.syncCards());
    this.noteSlot.addEventListener('slotchange', () => this.syncNote());
    this.el('action').addEventListener('click', (e) => {
      // The list has no address to go to; the view handles the action.
      e.preventDefault();
      emit(this, 'section-action');
    });
  }

  static readonly observedAttributes = [
    'label',
    'heading-level',
    'meta',
    'action-label',
    'preview',
    'stacked',
    'empty-message',
  ] as const;

  declare label: string;
  declare meta: string;
  declare actionLabel: string;
  declare preview: boolean;
  /** One card per row at any width, instead of two columns once two cards fit. */
  declare stacked: boolean;

  static {
    reflect(this, {
      label: text('label'),
      meta: text('meta'),
      actionLabel: text('action-label'),
      preview: bool('preview'),
      stacked: bool('stacked'),
    });
  }

  get emptyMessage(): string {
    return this.getAttribute('empty-message') || DEFAULT_EMPTY_MESSAGE;
  }

  set emptyMessage(value: string) {
    this.setAttribute('empty-message', value);
  }

  /** Without `heading-level`: one level below a `wact-matchup-groups` heading, else 2. */
  private get defaultHeadingLevel(): number {
    return this.parentElement?.localName === GROUPS_TAG ? 3 : 2;
  }

  /** The cards, in order. */
  get cards(): WACTMatchupCard[] {
    return this.cardSlot
      .assignedElements()
      .filter((el): el is WACTMatchupCard => el.localName === CARD_TAG);
  }

  private get section(): WACTSection {
    return this.el<WACTSection>('section');
  }

  private get cardSlot(): HTMLSlotElement {
    return this.root.querySelector('slot:not([name])') as HTMLSlotElement;
  }

  private get noteSlot(): HTMLSlotElement {
    return this.root.querySelector('slot[name="note"]') as HTMLSlotElement;
  }

  private render(): void {
    const section = this.section;
    if (this.label) section.setAttribute('label', this.label);
    else section.removeAttribute('label');
    // wact-section checks the level's range.
    const level = this.getAttribute('heading-level') ?? String(this.defaultHeadingLevel);
    section.setAttribute('heading-level', level);

    const meta = this.el('meta');
    meta.textContent = this.meta;
    this.assign(meta, 'meta', Boolean(this.meta));

    const action = this.el('action');
    action.textContent = this.actionLabel;
    this.assign(action, 'action', Boolean(this.actionLabel));

    this.el('cards').classList.toggle('stacked', this.stacked);
    this.el('empty').setAttribute('message', this.emptyMessage);
    this.syncCards();
    this.syncNote();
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

  /** Each card is a list item, and a preview when the list is; empty shows the message. */
  private syncCards(): void {
    const cards = this.cards;
    for (const card of cards) {
      card.setAttribute('role', 'listitem');
      if (this.preview) {
        if (!card.preview) {
          card.preview = true;
          this._previewed.add(card);
        }
      } else if (this._previewed.has(card)) {
        card.preview = false;
        this._previewed.delete(card);
      }
    }
    const empty = cards.length === 0;
    this.el('cards').hidden = empty;
    this.el('empty').hidden = !empty;
  }

  private syncNote(): void {
    this.el('note').hidden = this.noteSlot.assignedNodes().length === 0;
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

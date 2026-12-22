import { COLOR_CSS, LAYOUT_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${LAYOUT_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}

    :host {
      /* Layout */
      --wact-comp-bracket-round-gap:              var(--wact-sys-spacing-lg);
      --wact-comp-bracket-round-label-gap:        var(--wact-sys-spacing-sm);

      /* Typeface */
      --wact-comp-bracket-round-label-size:       var(--wact-sys-typeface-body-small-size);

      /* Color palette */
      --wact-comp-bracket-round-label-color:      var(--wact-sys-color-on-surface-variant);

      display: flex;
      flex-direction: column;
      font-family: var(--wact-sys-typeface-font-family);
    }

    :host([hidden]) {
      display: none;
    }

    /*
     * The label is two of its own lines tall, so it scales with text size and a containing
     * bracket can line up headers it draws itself. A nested bracket hides it, as the
     * outer bracket labels the column once.
     */
    #label {
      display: var(--wact-bracket-round-label-display, flex);
      align-items: flex-start;
      box-sizing: border-box;
      height: 2em;
      margin: 0 0 var(--wact-comp-bracket-round-label-gap);
      font-size: var(--wact-comp-bracket-round-label-size);
      font-weight: var(--wact-sys-typeface-weight-bold);
      color: var(--wact-comp-bracket-round-label-color);
      white-space: nowrap;
      /* The source text keeps its case, so screen readers read words rather than letters. */
      text-transform: uppercase;
    }

    /*
     * Games share the column's height evenly. Each round has half the games of the one
     * before, so every game sits halfway between the two that feed it. A containing
     * bracket sets the offset when conference brackets feed this round.
     */
    #games {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: space-around;
      gap: var(--wact-comp-bracket-round-gap);
      padding-top: var(--wact-bracket-round-offset, 0);
    }

    @media (forced-colors: active) {
      #label {
        color: CanvasText;
      }
    }
  </style>
  <div id="label" part="label" aria-hidden="true"></div>
  <div id="games" part="games"><slot></slot></div>
`;

/**
 * One round of a `wact-bracket`: a column with a label ("Semifinals") over its
 * `wact-bracket-matchup` children, in bracket order, so games 1 and 2 feed game 1 of the next
 * round. A bye is a `wact-bracket-matchup` with `bye`, which keeps its slot and draws nothing.
 *
 * Attribute: `label`.
 *
 * Accessibility: a group named for the round and its games, e.g. "Semifinals, 2 games"; byes
 * are not counted. The visible label is hidden from assistive technology, as the group's name
 * carries it.
 */
export class WACTBracketRound extends HTMLElement {
  static readonly tagName = 'wact-bracket-round' as const;

  readonly root: ShadowRoot;

  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;
  private _observer: MutationObserver | null = null;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));
    this.root.querySelector('slot')?.addEventListener('slotchange', () => this.render());
  }

  static get observedAttributes(): string[] {
    return ['label'];
  }

  get label(): string {
    return this.getAttribute('label') ?? '';
  }

  set label(value: string) {
    this.setAttribute('label', value);
  }

  /** The round's games in bracket order, byes included. */
  get matchups(): HTMLElement[] {
    return Array.from(this.children).filter(
      (child): child is HTMLElement =>
        child instanceof HTMLElement && child.localName === 'wact-bracket-matchup',
    );
  }

  /** How many games the round has, byes not counted. */
  get gameCount(): number {
    return this.matchups.filter((matchup) => !matchup.hasAttribute('bye')).length;
  }

  private render(): void {
    const label = this.label.trim();
    (this.root.getElementById('label') as HTMLElement).textContent = label;

    const count = this.gameCount;
    const games = `${count} ${count === 1 ? 'game' : 'games'}`;
    this.setAttribute('role', 'group');
    this.setAttribute('aria-label', label ? `${label}, ${games}` : games);
  }

  attributeChangedCallback(_name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return;
    this.render();
  }

  connectedCallback(): void {
    // A game becoming or ceasing to be a bye changes the count.
    this._observer ??= new MutationObserver(() => this.render());
    this._observer.observe(this, { subtree: true, attributes: true, attributeFilter: ['bye'] });
    this.render();
    if (this._initialized) return;
    this._initialized = true;
    this._readyPromise ??= new Promise((r) => (this._resolveReady = r));
    this._resolveReady?.();
  }

  disconnectedCallback(): void {
    this._observer?.disconnect();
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

import { COLOR_CSS, LAYOUT_CSS, SHAPE_CSS, SPACING_CSS } from '../styles/index.js';
import { WACTTab } from './wact-tab.js';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${LAYOUT_CSS}
    ${SHAPE_CSS}
    ${SPACING_CSS}

    /*
     * One row of equal-width tabs in an outlined bar that fills its container at every screen
     * size. Long labels wrap rather than widening their tab.
     */
    :host {
      /* Layout */
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: minmax(0, 1fr);
      box-sizing: border-box;
      max-width: 100%;
      --wact-comp-tabs-padding:          var(--wact-ref-layout-px-2);
      --wact-comp-tabs-outline-width:    var(--wact-ref-layout-px-1);

      /* Color palette */
      --wact-comp-tabs-container-color:  var(--wact-sys-color-surface);
      --wact-comp-tabs-outline-color:    var(--wact-sys-color-outline);

      /* Shape */
      --wact-comp-tabs-container-shape:  var(--wact-sys-shape-corner-small);

      padding: var(--wact-comp-tabs-padding);
      background-color: var(--wact-comp-tabs-container-color);
      border: var(--wact-comp-tabs-outline-width) solid var(--wact-comp-tabs-outline-color);
      border-radius: var(--wact-comp-tabs-container-shape);
    }

    :host([hidden]) {
      display: none;
    }
  </style>
  <slot></slot>
`;

export interface TabChangeDetail {
  value: string;
}

export type TabsActivation = 'manual' | 'automatic';

/**
 * A tab bar (segmented control), written like a `<select>`: a `wact-tabs` holding `wact-tab`
 * children. The host is the `role="tablist"`; name it with `aria-label` or `aria-labelledby`.
 *
 * Exactly one tab is selected: the one whose value is `selected`, else one marked `selected`,
 * else the first. Only the selected tab is in the tab order. ← / → move focus between tabs
 * (wrapping; reversed right to left) and Home / End jump to the ends. With the default manual
 * activation, Enter or Space (or a click) selects the focused tab; with
 * `activation="automatic"`, moving focus selects too. Choosing a new tab sets `selected` and
 * fires `tab-change`; setting `selected` from code fires nothing.
 *
 * Panels: a tab's `controls` names the element it shows. The bar gives each such element
 * `role="tabpanel"`, names it by its selected tab (`aria-labelledby`) and hides every panel
 * but the selected tab's. Tabs without `controls` leave panels to the host, for example a view
 * that redraws one table for each tab.
 *
 * Attributes: `selected` (a tab's value), `activation` (`manual` or `automatic`).
 * Slot: default (`wact-tab`).
 * Event (bubbles, not composed): `tab-change` with `{ value }`.
 */
export class WACTTabs extends HTMLElement {
  static readonly tagName = 'wact-tabs' as const;

  readonly root: ShadowRoot;

  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;
  private readonly _observer = new MutationObserver(() => this.sync());

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));

    // On the host, so events from the slotted tabs count wherever they are dispatched.
    this.addEventListener('click', (e) => this.onClick(e));
    this.addEventListener('keydown', (e) => this.onKeyDown(e));
  }

  static get observedAttributes(): string[] {
    return ['selected'];
  }

  /** The tabs, in order. */
  get tabs(): WACTTab[] {
    return Array.from(this.children).filter(
      (child): child is WACTTab => child.localName === WACTTab.tagName,
    );
  }

  /** The tabs that can take focus, skipping hidden ones. */
  private get visibleTabs(): WACTTab[] {
    return this.tabs.filter((tab) => !tab.hidden);
  }

  /** The selected tab: by `selected`, else one marked `selected`, else the first. */
  get selectedTab(): WACTTab | null {
    const tabs = this.visibleTabs;
    const wanted = this.getAttribute('selected');
    return (
      (wanted !== null ? tabs.find((tab) => WACTTab.valueOf(tab) === wanted) : undefined) ??
      tabs.find((tab) => tab.hasAttribute('selected')) ??
      tabs[0] ??
      null
    );
  }

  /** The selected tab's value, or an empty string when there are no tabs. */
  get selected(): string {
    const tab = this.selectedTab;
    return tab ? WACTTab.valueOf(tab) : '';
  }

  set selected(value: string) {
    this.setAttribute('selected', value);
  }

  get activation(): TabsActivation {
    return this.getAttribute('activation') === 'automatic' ? 'automatic' : 'manual';
  }

  set activation(value: TabsActivation) {
    this.setAttribute('activation', value);
  }

  /** Focuses the selected tab. */
  override focus(options?: FocusOptions): void {
    this.selectedTab?.focus(options);
  }

  /** The tab an event came from, if it is one of this bar's. */
  private tabFrom(e: Event): WACTTab | null {
    const tabs = this.tabs;
    for (const node of e.composedPath()) {
      if (node === this) break;
      if (tabs.includes(node as WACTTab)) return node as WACTTab;
    }
    return null;
  }

  private onClick(e: MouseEvent): void {
    const tab = this.tabFrom(e);
    if (tab && !tab.hidden) this.choose(tab);
  }

  private onKeyDown(e: KeyboardEvent): void {
    const tab = this.tabFrom(e);
    if (!tab) return;
    const tabs = this.visibleTabs;
    const index = tabs.indexOf(tab);
    if (index < 0) return;

    const rtl = getComputedStyle(this).direction === 'rtl';
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
    const back = rtl ? 'ArrowRight' : 'ArrowLeft';
    let target: WACTTab | undefined;
    switch (e.key) {
      case forward:
        target = tabs[(index + 1) % tabs.length];
        break;
      case back:
        target = tabs[(index - 1 + tabs.length) % tabs.length];
        break;
      case 'Home':
        target = tabs[0];
        break;
      case 'End':
        target = tabs[tabs.length - 1];
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        this.choose(tab);
        return;
      default:
        return;
    }
    e.preventDefault();
    if (!target) return;
    target.focus();
    if (this.activation === 'automatic') this.choose(target);
  }

  /** Selects a tab as the user did: fires `tab-change` when it was not already selected. */
  private choose(tab: WACTTab): void {
    if (tab === this.selectedTab) return;
    const value = WACTTab.valueOf(tab);
    this.setAttribute('selected', value);
    this.dispatchEvent(
      new CustomEvent<TabChangeDetail>('tab-change', {
        detail: { value },
        bubbles: true,
        composed: false,
      }),
    );
  }

  /** Marks the selected tab, keeps it the one tab stop, and shows its panel. */
  private sync(): void {
    const selected = this.selectedTab;
    for (const tab of this.tabs) {
      if (!tab.hasAttribute('role')) tab.setAttribute('role', 'tab');
      WACTTab.ensureId(tab);
      const isSelected = tab === selected;
      if (tab.hasAttribute('selected') !== isSelected) tab.toggleAttribute('selected', isSelected);
      tab.setAttribute('aria-selected', String(isSelected));
      tab.setAttribute('tabindex', isSelected ? '0' : '-1');
    }
    this.syncPanels(selected);
  }

  private syncPanels(selected: WACTTab | null): void {
    const root = this.getRootNode() as Document | ShadowRoot;
    if (typeof root.getElementById !== 'function') return;
    const shown = selected?.getAttribute('controls') ?? '';
    const ids = new Set(
      this.tabs.map((tab) => tab.getAttribute('controls') ?? '').filter((id) => id !== ''),
    );
    for (const id of ids) {
      const panel = root.getElementById(id);
      if (!panel) continue;
      if (!panel.hasAttribute('role')) panel.setAttribute('role', 'tabpanel');
      const visible = id === shown;
      panel.hidden = !visible;
      if (visible && selected) panel.setAttribute('aria-labelledby', selected.id);
    }
  }

  attributeChangedCallback(
    _attribute: string,
    _previousValue: string | null,
    _newValue: string | null,
  ): void {
    if (!this.isConnected) return;
    this.sync();
  }

  connectedCallback(): void {
    if (!this.hasAttribute('role')) this.setAttribute('role', 'tablist');
    this.sync();
    this._observer.observe(this, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['value', 'controls', 'hidden'],
    });
    if (this._initialized) return;
    this._initialized = true;

    if (!this._readyPromise) {
      this._readyPromise = new Promise((r) => (this._resolveReady = r));
    }
    this._resolveReady?.();
  }

  disconnectedCallback(): void {
    this._observer.disconnect();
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

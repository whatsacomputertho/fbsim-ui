/**
 * The base of every wact component: an open shadow root filled from the component's template,
 * a ready promise, and an id lookup in the shadow root.
 *
 * `whenReady()` resolves once the component calls `resolveReady()` (at the end of its first
 * `connectedCallback`). The promise exists from construction, so a caller that awaits it before
 * the element is connected is resolved like any other. `_initialized` is the component's own
 * first-connection flag; the base only declares it.
 */
export abstract class WACTElement extends HTMLElement {
  readonly root: ShadowRoot;
  protected _initialized = false;
  private readonly _ready: Promise<void>;
  private _resolveReady!: () => void;

  constructor(template: HTMLTemplateElement, options: Omit<ShadowRootInit, 'mode'> = {}) {
    super();
    this.root = this.attachShadow({ mode: 'open', ...options });
    this.root.append(template.content.cloneNode(true));
    this._ready = new Promise((resolve) => (this._resolveReady = resolve));
  }

  /** Resolves once the component has rendered for the first time. */
  whenReady(): Promise<void> {
    return this._ready;
  }

  /** Resolves `whenReady()`; later calls do nothing. */
  protected resolveReady(): void {
    this._resolveReady();
  }

  /** The element with this id in the shadow root, typed as the caller expects it. */
  protected el(id: string): HTMLElement;
  protected el<T extends Element>(id: string): T;
  protected el(id: string): Element {
    return this.root.getElementById(id) as Element;
  }
}

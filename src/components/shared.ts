import type { LeagueTeamRecord } from '@whatsacomputertho/fbsim-core/web';

/** Helpers the components share: accessible text, copies of input, attributes and focus. */

/** CSS for `.visually-hidden`: text a screen reader reads that is not drawn. */
export const VISUALLY_HIDDEN_CSS = `
  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip: rect(0 0 0 0);
    clip-path: inset(50%);
    white-space: nowrap;
    border: 0;
  }
`;

/** Text read by a screen reader and not drawn; needs `VISUALLY_HIDDEN_CSS` in the root. */
export function visuallyHidden(text: string): HTMLElement {
  const span = document.createElement('span');
  span.className = 'visually-hidden';
  span.textContent = text;
  return span;
}

/** Text drawn and not read, beside a `visuallyHidden()` that says it in words. */
export function hiddenFromReaders(text: string): HTMLElement {
  const span = document.createElement('span');
  span.setAttribute('aria-hidden', 'true');
  span.textContent = text;
  return span;
}

/**
 * A copy of an input value that later changes to the caller's value cannot reach. fbsim-core's
 * class objects (a `FootballTeam` from `fromOveralls` or `fromJSON`) hold only a pointer into
 * WASM memory, so `structuredClone` copies them as empty objects: each is read through its
 * `toJSON()`, which gives its data (a team's `name`, `short_name` and skills). Maps and arrays
 * are copied with their entries; plain data is copied as it is.
 */
export function plainCopy<T>(value: T): T {
  return toPlain(value) as T;
}

function toPlain(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(toPlain);
  if (value instanceof Map) {
    return new Map([...value].map(([key, entry]) => [toPlain(key), toPlain(entry)]));
  }
  if (value instanceof Set) return new Set([...value].map(toPlain));
  const toJSON = (value as { toJSON?: unknown }).toJSON;
  if (typeof toJSON === 'function') return toPlain(toJSON.call(value));
  const copy: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) copy[key] = toPlain(entry);
  return copy;
}

/** A whole number above 0 from an attribute such as `limit`; `null` when missing or invalid. */
export function positiveInteger(el: Element, name: string): number | null {
  if (!el.hasAttribute(name)) return null;
  const value = Number(el.getAttribute(name));
  return Number.isInteger(value) && value > 0 ? value : null;
}

/** Sets an attribute, or removes it for `null`. */
export function setOrRemove(el: Element, name: string, value: string | number | null): void {
  if (value === null) el.removeAttribute(name);
  else el.setAttribute(name, String(value));
}

/** The name shown for a team: its own, or "Team 3" from its id while it has none. */
export function teamName(name: string | null | undefined, id: number): string {
  return name?.trim() || `Team ${id}`;
}

/**
 * Container widths, in px, where the components change their layout. A container query cannot
 * read a custom property, so the components write these into their CSS.
 */
export const CONTAINER_WIDTH = {
  /** At or below this, a matchup card's score and status columns drop their minimum widths. */
  compact: 240,
  /** From this, a matchup list lays its cards out in two columns. */
  twoColumns: 640,
  /** From this, the playoff picture's race shows its Status column. */
  wide: 720,
} as const;

/** Marks an element a rebuild should return focus to; `keepingFocus()` finds it by the key. */
export const FOCUS_KEY = 'data-focus-key';

/**
 * Runs `update`, which may replace the shadow root's content, and moves focus back to the
 * element with the same `data-focus-key` as the one that had it (the same team's row, the same
 * group's button). When that element is gone, focus goes to the first keyed element left, so it
 * stays in the component instead of falling to the page.
 */
export function keepingFocus(root: ShadowRoot, update: () => void): void {
  const focused = root.activeElement;
  const key = focused?.closest(`[${FOCUS_KEY}]`)?.getAttribute(FOCUS_KEY) ?? null;
  update();
  if (key === null || root.activeElement) return;
  const keyed = Array.from(root.querySelectorAll<HTMLElement>(`[${FOCUS_KEY}]`));
  const target = keyed.find((el) => el.getAttribute(FOCUS_KEY) === key) ?? keyed[0];
  target?.focus();
}

/**
 * The `heading-level` attribute as a level: rounded and clamped to `min`–`max`, or `fallback`
 * when it is missing or not a number. Every component with a heading level uses this rule.
 */
export function headingLevel(
  el: Element,
  { min = 1, max = 6, fallback }: { min?: number; max?: number; fallback: number },
): number {
  const raw = el.getAttribute('heading-level');
  const level = raw === null || raw.trim() === '' ? NaN : Math.round(Number(raw));
  return Number.isFinite(level) ? Math.min(max, Math.max(min, level)) : fallback;
}

/**
 * Gives `target` a tooltip with the full text only while `measured` is cut short (an ellipsis),
 * and removes it otherwise. `text` defaults to the measured element's text.
 */
export function titleIfTruncated(
  measured: HTMLElement,
  text: string = measured.textContent ?? '',
  target: HTMLElement = measured,
): void {
  const truncated = !measured.hidden && measured.scrollWidth > measured.clientWidth;
  if (truncated && text) target.title = text;
  else target.removeAttribute('title');
}

/**
 * Calls `onResize` when a watched element changes size, between `watch()` (in
 * `connectedCallback`) and `stop()` (in `disconnectedCallback`), so a removed component holds
 * no observer. Does nothing where ResizeObserver is missing.
 */
export class ResizeWatch {
  private observer: ResizeObserver | null = null;

  constructor(private readonly onResize: () => void) {}

  watch(...targets: Element[]): void {
    if (typeof ResizeObserver !== 'function') return;
    this.observer ??= new ResizeObserver(() => this.onResize());
    for (const target of targets) this.observer.observe(target);
  }

  stop(): void {
    this.observer?.disconnect();
  }
}

/**
 * Keyboard activation for an element that is one link or button target, as native ones behave:
 * Enter activates at once; Space, on a `role="button"` target only, shows the pressed state
 * (class `pressed` on `surface`) and activates on release. Keys count only while `target()` has
 * focus, and leaving it releases the press.
 */
export class KeyActivation {
  constructor(
    private readonly surface: HTMLElement,
    private readonly options: {
      target: () => HTMLElement;
      enabled: () => boolean;
      activate: () => void;
    },
  ) {
    surface.addEventListener('keydown', (e) => this.onKeyDown(e));
    surface.addEventListener('keyup', (e) => this.onKeyUp(e));
    surface.addEventListener('focusout', () => this.release());
  }

  /** Drops the pressed state (also when the target becomes disabled mid-press). */
  release(): void {
    this.surface.classList.remove('pressed');
  }

  private fromTarget(e: KeyboardEvent): boolean {
    return e.composedPath()[0] === this.options.target();
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (!this.options.enabled() || !this.fromTarget(e)) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      this.options.activate();
    } else if (e.key === ' ' && this.options.target().getAttribute('role') === 'button') {
      // Space activates a button on release, as a native button does; stop the page scrolling.
      e.preventDefault();
      this.surface.classList.add('pressed');
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    if (e.key !== ' ' || !this.fromTarget(e)) return;
    const wasPressed = this.surface.classList.contains('pressed');
    this.release();
    if (wasPressed && this.options.enabled()) this.options.activate();
  }
}

/**
 * Dispatches a component event from `target` the way every wact component does: bubbling and
 * not composed, so it stops at the shadow root of the view holding the component. `init` adds
 * `cancelable`, or `composed` for the few events meant to leave a view. Returns false when a
 * listener cancelled it.
 */
export function emit<T = undefined>(
  target: EventTarget,
  type: string,
  detail?: T,
  init: { cancelable?: boolean; composed?: boolean } = {},
): boolean {
  return target.dispatchEvent(
    new CustomEvent<T>(type, { detail, bubbles: true, composed: false, ...init }),
  );
}

/*
 * Properties that only mirror an attribute. A class declares each one for its type
 * (`declare disabled: boolean;`) and defines them all once, in a static block:
 * `static { reflect(this, { disabled: bool('disabled'), heading: text('heading') }); }`.
 */

/** A boolean property: whether the attribute is present; setting it adds or removes it. */
export function bool(attribute: string): PropertyDescriptor {
  return {
    get(this: Element): boolean {
      return this.hasAttribute(attribute);
    },
    set(this: Element, value: boolean): void {
      this.toggleAttribute(attribute, Boolean(value));
    },
  };
}

/** A string property: the attribute's value, `''` without it; setting it sets the attribute. */
export function text(attribute: string): PropertyDescriptor {
  return {
    get(this: Element): string {
      return this.getAttribute(attribute) ?? '';
    },
    set(this: Element, value: string): void {
      this.setAttribute(attribute, value);
    },
  };
}

/** As `text`, but `null` without the attribute; setting `null` removes it. */
export function nullableText(attribute: string): PropertyDescriptor {
  return {
    get(this: Element): string | null {
      return this.getAttribute(attribute);
    },
    set(this: Element, value: string | null): void {
      if (value === null) this.removeAttribute(attribute);
      else this.setAttribute(attribute, value);
    },
  };
}

/** Defines the given attribute properties on a component class's prototype. */
export function reflect(
  component: abstract new (...args: never[]) => Element,
  properties: Record<string, PropertyDescriptor>,
): void {
  for (const [name, descriptor] of Object.entries(properties)) {
    Object.defineProperty(component.prototype, name, { ...descriptor, configurable: true });
  }
}

/** A team's record as shown everywhere: "4-4-0" (wins, losses, ties). */
export function recordText(record: LeagueTeamRecord): string {
  return `${record.wins}-${record.losses}-${record.ties}`;
}

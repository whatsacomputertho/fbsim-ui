import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import { WACTIcon } from '../../components/wact-icon.js';
import {
  WACTAppShell,
  APP_SHELL_EXPANDED_MIN_WIDTH,
  type NavSelectDetail,
} from '../../components/wact-app-shell.js';

/** Stands in for ResizeObserver so a test can set the shell's width. */
class FakeResizeObserver {
  static instances: FakeResizeObserver[] = [];
  constructor(private readonly callback: ResizeObserverCallback) {
    FakeResizeObserver.instances.push(this);
  }
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
  resize(width: number): void {
    const entry = { contentRect: { width } } as ResizeObserverEntry;
    this.callback([entry], this as unknown as ResizeObserver);
  }
}

describe('WACTAppShell', () => {
  let el: WACTAppShell;

  const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const links =
    '<a slot="nav" href="#/game" data-value="game">Game</a>' +
    '<a slot="nav" href="#/league" data-value="league">League</a>' +
    '<p id="view">View</p>';
  const create = async (
    attrs: Record<string, string> = { brand: 'FootballSim' },
    html = links,
  ): Promise<WACTAppShell> => {
    const shell = document.createElement('wact-app-shell') as WACTAppShell;
    for (const [name, value] of Object.entries(attrs)) shell.setAttribute(name, value);
    shell.innerHTML = html;
    document.body.appendChild(shell);
    await shell.whenReady();
    await tick();
    return shell;
  };
  const part = (id: string): HTMLElement => el.root.getElementById(id) as HTMLElement;
  const link = (value: string): HTMLAnchorElement =>
    el.querySelector(`a[data-value="${value}"]`) as HTMLAnchorElement;
  const resize = (width: number): void =>
    FakeResizeObserver.instances[FakeResizeObserver.instances.length - 1].resize(width);
  const press = (target: Element, key: string): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', {
      key,
      bubbles: true,
      composed: true,
      cancelable: true,
    });
    target.dispatchEvent(event);
    return event;
  };
  const deepActive = (): Element | null => {
    let active = document.activeElement;
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
    return active;
  };

  beforeAll(() => {
    for (const C of [WACTIcon, WACTAppShell]) {
      if (!customElements.get(C.tagName)) customElements.define(C.tagName, C);
    }
  });

  beforeEach(() => {
    FakeResizeObserver.instances = [];
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  });

  afterEach(() => {
    el?.remove();
    vi.unstubAllGlobals();
  });

  describe('structure', () => {
    it('has a skip link as its first focusable element', async () => {
      el = await create();
      const first = el.root.querySelector('a, button, [tabindex]') as HTMLElement;
      expect(first.id).toBe('skip');
      expect(first.textContent).toBe('Skip to content');
    });

    it('provides header, nav and main landmarks, with the view inside main', async () => {
      el = await create();
      expect(part('bar').localName).toBe('header');
      expect(part('nav').localName).toBe('nav');
      expect(part('content').localName).toBe('main');
      const slot = part('content').querySelector('slot:not([name])') as HTMLSlotElement;
      expect(slot.assignedElements()).toContain(el.querySelector('#view'));
    });

    it('names the nav "Main" by default and follows nav-label', async () => {
      el = await create();
      expect(part('nav').getAttribute('aria-label')).toBe('Main');
      el.navLabel = 'Primary';
      expect(part('nav').getAttribute('aria-label')).toBe('Primary');
      el.setAttribute('nav-label', '');
      expect(part('nav').getAttribute('aria-label')).toBe('Main');
    });

    it('shows the brand in the bar and in the nav header', async () => {
      el = await create();
      const brands = Array.from(el.root.querySelectorAll('.brand')).map((b) => b.textContent);
      expect(brands).toEqual(['FootballSim', 'FootballSim']);
      el.brand = 'Sim';
      expect(el.root.querySelector('#nav .brand')?.textContent).toBe('Sim');
    });

    it('labels the menu and close buttons by their action, with decorative icons', async () => {
      el = await create();
      expect(part('menu').getAttribute('aria-label')).toBe('Open navigation');
      expect(part('close').getAttribute('aria-label')).toBe('Close navigation');
      expect(part('menu').querySelector('wact-icon')?.getAttribute('icon')).toBe('menu');
      expect(part('close').querySelector('wact-icon')?.getAttribute('icon')).toBe('x');
      for (const icon of el.root.querySelectorAll('wact-icon')) {
        expect(icon.getAttribute('aria-hidden')).toBe('true');
      }
    });

    it('lists the slotted nav items', async () => {
      el = await create();
      expect(el.items.map((item) => item.textContent)).toEqual(['Game', 'League']);
    });

    it('exposes parts for styling', async () => {
      el = await create();
      for (const name of ['skip-link', 'bar', 'menu-button', 'nav', 'close-button', 'scrim']) {
        expect(el.root.querySelector(`[part~="${name}"]`)).not.toBeNull();
      }
      expect(part('content').getAttribute('part')).toBe('content');
    });

    it('scrolls the content inside a shell that fills the viewport by default', async () => {
      el = await create();
      const css = el.root.querySelector('style')?.textContent ?? '';
      expect(css).toContain('height: 100dvh');
      expect(css).toContain('container: wact-app-shell / inline-size');
      expect(css).toContain(
        `@container wact-app-shell (min-width: ${APP_SHELL_EXPANDED_MIN_WIDTH}px)`,
      );
    });
  });

  describe('active item', () => {
    it('marks the item matching active as the current page', async () => {
      el = await create({ active: 'league' });
      expect(link('league').getAttribute('aria-current')).toBe('page');
      expect(link('game').hasAttribute('aria-current')).toBe(false);
      expect(el.active).toBe('league');
    });

    it('moves aria-current when active changes', async () => {
      el = await create({ active: 'league' });
      el.active = 'game';
      expect(link('game').getAttribute('aria-current')).toBe('page');
      expect(link('league').hasAttribute('aria-current')).toBe(false);
    });

    it('marks no item when active matches none', async () => {
      el = await create({ active: 'league' });
      el.active = 'stats';
      expect(el.querySelectorAll('[aria-current]')).toHaveLength(0);
    });

    it('leaves an authored aria-current alone without active, and reports it', async () => {
      el = await create(
        {},
        '<a slot="nav" href="#/game">Game</a><a slot="nav" href="#/league" aria-current="page">League</a>',
      );
      expect(el.active).toBe('#/league');
      expect(el.items[1].getAttribute('aria-current')).toBe('page');
    });

    it('reads an item value from data-value, then href, then text', async () => {
      const item = document.createElement('a');
      item.textContent = ' Game ';
      expect(WACTAppShell.valueOf(item)).toBe('Game');
      item.setAttribute('href', '#/game');
      expect(WACTAppShell.valueOf(item)).toBe('#/game');
      item.setAttribute('data-value', 'game');
      expect(WACTAppShell.valueOf(item)).toBe('game');
    });

    it('marks an item added later', async () => {
      el = await create({ active: 'stats' });
      el.insertAdjacentHTML(
        'beforeend',
        '<a slot="nav" href="#/stats" data-value="stats">Stats</a>',
      );
      await tick();
      expect(link('stats').getAttribute('aria-current')).toBe('page');
    });

    it('returns an empty string when nothing is current', async () => {
      el = await create();
      expect(el.active).toBe('');
    });
  });

  describe('nav-select', () => {
    it('fires with the item value and href when an item is clicked', async () => {
      el = await create();
      const details: NavSelectDetail[] = [];
      el.addEventListener('nav-select', (e) => details.push((e as CustomEvent).detail));
      link('league').click();
      expect(details).toEqual([{ value: 'league', href: '#/league' }]);
    });

    it('bubbles, is not composed and is cancelable', async () => {
      el = await create();
      let event: CustomEvent | null = null;
      el.addEventListener('nav-select', (e) => (event = e as CustomEvent));
      link('game').click();
      expect(event).not.toBeNull();
      expect(event!.bubbles).toBe(true);
      expect(event!.composed).toBe(false);
      expect(event!.cancelable).toBe(true);
    });

    it('stops the link navigation when the event is cancelled', async () => {
      el = await create();
      el.addEventListener('nav-select', (e) => e.preventDefault());
      const click = new MouseEvent('click', { bubbles: true, cancelable: true });
      link('game').dispatchEvent(click);
      expect(click.defaultPrevented).toBe(true);
    });

    it('lets the link navigate when the event is not cancelled', async () => {
      el = await create();
      const click = new MouseEvent('click', { bubbles: true, cancelable: true });
      link('game').dispatchEvent(click);
      expect(click.defaultPrevented).toBe(false);
    });

    it('does not change active by itself', async () => {
      el = await create({ active: 'league' });
      link('game').click();
      expect(el.active).toBe('league');
    });

    it('ignores clicks outside the nav items', async () => {
      el = await create();
      const spy = vi.fn();
      el.addEventListener('nav-select', spy);
      (el.querySelector('#view') as HTMLElement).click();
      part('menu').click();
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('compact drawer', () => {
    it('starts closed, with the nav out of the tab order', async () => {
      el = await create();
      expect(el.expanded).toBe(false);
      expect(el.drawerOpen).toBe(false);
      expect(part('menu').getAttribute('aria-expanded')).toBe('false');
      expect(part('menu').getAttribute('aria-controls')).toBe('nav');
      expect(part('nav').hasAttribute('inert')).toBe(true);
      expect(part('content').hasAttribute('inert')).toBe(false);
    });

    it('opens from the menu button and focuses the first item', async () => {
      el = await create();
      part('menu').click();
      expect(el.drawerOpen).toBe(true);
      expect(el.hasAttribute('drawer-open')).toBe(true);
      expect(part('menu').getAttribute('aria-expanded')).toBe('true');
      expect(part('nav').hasAttribute('inert')).toBe(false);
      expect(deepActive()).toBe(link('game'));
    });

    it('focuses the close button when there are no items', async () => {
      el = await create({}, '');
      el.openDrawer();
      expect(deepActive()).toBe(part('close'));
    });

    it('puts the scrim beneath the drawer (same layer, earlier in the markup)', async () => {
      el = await create();
      const order = part('scrim').compareDocumentPosition(part('nav'));
      expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('makes the bar and content inert while open, so focus stays in the drawer', async () => {
      el = await create();
      el.openDrawer();
      expect(part('bar').hasAttribute('inert')).toBe(true);
      expect(part('content').hasAttribute('inert')).toBe(true);
      el.closeDrawer();
      expect(part('bar').hasAttribute('inert')).toBe(false);
      expect(part('content').hasAttribute('inert')).toBe(false);
    });

    it('closes from the close button and returns focus to the menu button', async () => {
      el = await create();
      part('menu').click();
      part('close').focus();
      part('close').click();
      expect(el.drawerOpen).toBe(false);
      expect(part('nav').hasAttribute('inert')).toBe(true);
      expect(deepActive()).toBe(part('menu'));
    });

    it('closes from the scrim', async () => {
      el = await create();
      el.openDrawer();
      part('scrim').click();
      expect(el.drawerOpen).toBe(false);
      expect(deepActive()).toBe(part('menu'));
    });

    it('closes on Escape', async () => {
      el = await create();
      el.openDrawer();
      const event = press(link('game'), 'Escape');
      expect(event.defaultPrevented).toBe(true);
      expect(el.drawerOpen).toBe(false);
      expect(deepActive()).toBe(part('menu'));
    });

    it('ignores Escape while closed', async () => {
      el = await create();
      const event = press(el.querySelector('#view') as HTMLElement, 'Escape');
      expect(event.defaultPrevented).toBe(false);
    });

    it('closes when an item is chosen and focuses the content', async () => {
      el = await create();
      el.openDrawer();
      link('league').click();
      expect(el.drawerOpen).toBe(false);
      expect(deepActive()).toBe(part('content'));
    });

    it('does not move focus when opened from markup', async () => {
      const before = document.activeElement;
      el = await create({ 'drawer-open': '' });
      expect(el.drawerOpen).toBe(true);
      expect(part('nav').hasAttribute('inert')).toBe(false);
      expect(document.activeElement).toBe(before);
    });
  });

  describe('expanded sidebar', () => {
    it(`switches to the sidebar from ${APP_SHELL_EXPANDED_MIN_WIDTH} px`, async () => {
      el = await create();
      resize(APP_SHELL_EXPANDED_MIN_WIDTH - 1);
      expect(el.expanded).toBe(false);
      resize(APP_SHELL_EXPANDED_MIN_WIDTH);
      expect(el.expanded).toBe(true);
    });

    it('keeps the nav in the tab order and nothing inert', async () => {
      el = await create();
      resize(1024);
      expect(part('nav').hasAttribute('inert')).toBe(false);
      expect(part('bar').hasAttribute('inert')).toBe(false);
      expect(part('content').hasAttribute('inert')).toBe(false);
    });

    it('closes a drawer left open when the shell widens', async () => {
      el = await create();
      el.openDrawer();
      resize(1024);
      expect(el.drawerOpen).toBe(false);
      expect(part('content').hasAttribute('inert')).toBe(false);
    });

    it('does not open a drawer', async () => {
      el = await create();
      resize(1024);
      el.openDrawer();
      expect(el.drawerOpen).toBe(false);
      el.setAttribute('drawer-open', '');
      expect(el.drawerOpen).toBe(false);
    });

    it('keeps focus on a chosen item', async () => {
      el = await create();
      resize(1024);
      link('league').focus();
      link('league').click();
      expect(deepActive()).toBe(link('league'));
    });

    it('hides the nav again when the shell narrows', async () => {
      el = await create();
      resize(1024);
      resize(400);
      expect(el.expanded).toBe(false);
      expect(part('nav').hasAttribute('inert')).toBe(true);
    });
  });

  describe('skip link', () => {
    it('moves focus to the content', async () => {
      el = await create();
      const click = new MouseEvent('click', { bubbles: true, cancelable: true });
      part('skip').dispatchEvent(click);
      expect(click.defaultPrevented).toBe(true);
      expect(deepActive()).toBe(part('content'));
    });

    it('targets a focusable main', async () => {
      el = await create();
      expect(part('skip').getAttribute('href')).toBe('#content');
      expect(part('content').getAttribute('tabindex')).toBe('-1');
    });
  });

  describe('lifecycle', () => {
    it('resolves whenReady after connecting', async () => {
      const shell = document.createElement('wact-app-shell') as WACTAppShell;
      const ready = shell.whenReady();
      document.body.appendChild(shell);
      await expect(ready).resolves.toBeUndefined();
      el = shell;
    });

    it('stops observing when removed', async () => {
      el = await create();
      const observer = FakeResizeObserver.instances[0];
      const spy = vi.spyOn(observer, 'disconnect');
      el.remove();
      expect(spy).toHaveBeenCalled();
    });

    it('works without ResizeObserver, as compact', async () => {
      vi.stubGlobal('ResizeObserver', undefined);
      el = await create();
      expect(el.expanded).toBe(false);
      el.openDrawer();
      expect(el.drawerOpen).toBe(true);
    });
  });
});

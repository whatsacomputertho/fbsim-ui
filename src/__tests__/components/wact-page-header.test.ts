import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { WACTIcon } from '../../components/wact-icon.js';
import { WACTBreadcrumb } from '../../components/wact-breadcrumb.js';
import {
  WACTPageHeader,
  type BreadcrumbNavigateDetail,
} from '../../components/wact-page-header.js';

describe('WACTPageHeader', () => {
  let el: WACTPageHeader;
  const nativeAssign = HTMLSlotElement.prototype.assign;

  const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const trail =
    '<wact-breadcrumb href="/league/seasons">Seasons</wact-breadcrumb>' +
    '<wact-breadcrumb href="/league/seasons/2025">2025</wact-breadcrumb>' +
    '<wact-breadcrumb>Teams</wact-breadcrumb>';
  const long =
    '<wact-breadcrumb href="/s">Seasons</wact-breadcrumb>' +
    '<wact-breadcrumb href="/s/2025">2025</wact-breadcrumb>' +
    '<wact-breadcrumb>Conferences</wact-breadcrumb>' +
    '<wact-breadcrumb href="/s/2025/east">East</wact-breadcrumb>' +
    '<wact-breadcrumb href="/s/2025/east/teams">Teams</wact-breadcrumb>' +
    '<wact-breadcrumb>The Extraordinarily Long Team Name Club</wact-breadcrumb>';
  const create = async (
    html = trail,
    attrs: Record<string, string> = { heading: '2025 Season' },
  ): Promise<WACTPageHeader> => {
    const header = document.createElement('wact-page-header') as WACTPageHeader;
    for (const [name, value] of Object.entries(attrs)) header.setAttribute(name, value);
    header.innerHTML = html;
    document.body.appendChild(header);
    await header.whenReady();
    await tick();
    return header;
  };
  const part = (id: string): HTMLElement => el.root.getElementById(id) as HTMLElement;
  const slotted = (id: string): Element[] =>
    (part(id) as unknown as HTMLSlotElement).assignedElements();
  const shown = (): string[] =>
    [...slotted('first-crumb'), ...slotted('other-crumbs')].map((c) => c.textContent ?? '');
  const crumb = (label: string): WACTBreadcrumb =>
    el.crumbs.find((c) => c.label === label) as WACTBreadcrumb;
  const link = (label: string): HTMLElement => crumb(label).root.getElementById('crumb')!;
  const deepActive = (): Element | null => {
    let active = document.activeElement;
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
    return active;
  };
  /** Gives the list the crumbs' natural width and the width it has, as the layout would. */
  const setWidths = (header: WACTPageHeader, natural: number, available: number): void => {
    const list = header.root.getElementById('list')!;
    Object.defineProperty(list, 'scrollWidth', { configurable: true, value: natural });
    Object.defineProperty(list, 'clientWidth', { configurable: true, value: available });
  };
  /** Creates a header whose trail is too wide for one line, so the middle crumbs collapse. */
  const createWrapping = async (html = long): Promise<WACTPageHeader> => {
    const header = await create(html);
    setWidths(header, 600, 320);
    header.heading = 'Again';
    header.insertAdjacentHTML('beforeend', '<span hidden></span>');
    await tick();
    return header;
  };
  const navigations = (): (() => BreadcrumbNavigateDetail[]) => {
    const details: BreadcrumbNavigateDetail[] = [];
    document.addEventListener('breadcrumb-navigate', (e) =>
      details.push((e as CustomEvent<BreadcrumbNavigateDetail>).detail),
    );
    return () => details;
  };

  beforeAll(() => {
    // happy-dom's assign() appends to the manual slot instead of replacing its nodes as the
    // spec (and every browser) does. Its manual assignedNodes() returns the live list, so
    // emptying that first gives the spec's behaviour.
    HTMLSlotElement.prototype.assign = function (this: HTMLSlotElement, ...nodes): void {
      this.assignedNodes().length = 0;
      nativeAssign.apply(this, nodes);
    };
    for (const C of [WACTIcon, WACTBreadcrumb, WACTPageHeader]) {
      if (!customElements.get(C.tagName)) customElements.define(C.tagName, C);
    }
  });

  afterAll(() => {
    HTMLSlotElement.prototype.assign = nativeAssign;
  });

  afterEach(() => {
    el?.remove();
    vi.restoreAllMocks();
  });

  describe('title and subtitle', () => {
    it('renders the heading as the page h1', async () => {
      el = await create();
      expect(part('heading').localName).toBe('h1');
      expect(part('heading').textContent).toBe('2025 Season');
    });

    it('updates the heading', async () => {
      el = await create();
      el.heading = 'Week 8';
      expect(part('heading').textContent).toBe('Week 8');
    });

    it('shows the subheading only when set', async () => {
      el = await create();
      expect(part('subheading').hidden).toBe(true);
      el.subheading = 'Regular Season';
      expect(part('subheading').hidden).toBe(false);
      expect(part('subheading').textContent).toBe('Regular Season');
      el.subheading = '';
      expect(part('subheading').hidden).toBe(true);
    });
  });

  describe('trail', () => {
    it('wraps the crumbs in a Breadcrumb nav with a list', async () => {
      el = await create();
      expect(part('trail').localName).toBe('nav');
      expect(part('trail').getAttribute('aria-label')).toBe('Breadcrumb');
      expect(part('trail').hidden).toBe(false);
      expect(part('list').getAttribute('role')).toBe('list');
      expect(shown()).toEqual(['Seasons', '2025', 'Teams']);
    });

    it('is not rendered without crumbs', async () => {
      el = await create('<wact-button slot="actions">Save</wact-button>');
      expect(part('trail').hidden).toBe(true);
    });

    it('lists its crumbs, ignoring other children', async () => {
      el = await create(trail + '<p>Stray</p>');
      expect(el.crumbs.map((c) => c.label)).toEqual(['Seasons', '2025', 'Teams']);
      expect(shown()).not.toContain('Stray');
    });

    it('shows a crumb added later', async () => {
      el = await create();
      el.insertAdjacentHTML('beforeend', '<wact-breadcrumb>Stats</wact-breadcrumb>');
      await tick();
      expect(shown()).toContain('Stats');
    });
  });

  describe('back link', () => {
    it('goes to the parent crumb and is named by it', async () => {
      el = await create();
      expect(part('back').hidden).toBe(false);
      expect(part('back').getAttribute('href')).toBe('/league/seasons/2025');
      expect(part('back').getAttribute('aria-label')).toBe('Back to 2025');
      expect(el.parentCrumb?.label).toBe('2025');
    });

    it('skips a crumb whose href is not a safe link', async () => {
      el = await create(
        '<wact-breadcrumb href="/2025">2025</wact-breadcrumb>' +
          '<wact-breadcrumb href="javascript:alert(1)">Conferences</wact-breadcrumb>' +
          '<wact-breadcrumb>East</wact-breadcrumb>',
      );
      expect(part('back').getAttribute('href')).toBe('/2025');
      expect(part('back').getAttribute('aria-label')).toBe('Back to 2025');
    });

    it('skips an earlier crumb without a page', async () => {
      el = await create(
        '<wact-breadcrumb href="/2025">2025</wact-breadcrumb>' +
          '<wact-breadcrumb>Conferences</wact-breadcrumb>' +
          '<wact-breadcrumb>East</wact-breadcrumb>',
      );
      expect(part('back').getAttribute('aria-label')).toBe('Back to 2025');
    });

    it('goes to Dashboard in a two-crumb trail', async () => {
      el = await create(
        '<wact-breadcrumb href="/league">Dashboard</wact-breadcrumb><wact-breadcrumb>Teams</wact-breadcrumb>',
      );
      expect(part('back').getAttribute('href')).toBe('/league');
    });

    it('is hidden when no earlier crumb has a page', async () => {
      el = await create('<wact-breadcrumb>Teams</wact-breadcrumb>');
      expect(part('back').hidden).toBe(true);
      expect(el.parentCrumb).toBeNull();
    });

    it('follows a change to the parent href', async () => {
      el = await create();
      crumb('2025').href = '/league/seasons/2026';
      await tick();
      expect(part('back').getAttribute('href')).toBe('/league/seasons/2026');
    });

    it('has a decorative arrow icon', async () => {
      el = await create();
      const icon = part('back').querySelector('wact-icon');
      expect(icon?.getAttribute('icon')).toBe('arrow-left');
      expect(icon?.getAttribute('aria-hidden')).toBe('true');
    });
  });

  describe('navigation', () => {
    it('cancels a crumb link click and fires breadcrumb-navigate with its route', async () => {
      el = await create();
      const got = navigations();
      const click = new MouseEvent('click', { bubbles: true, composed: true, cancelable: true });
      link('Seasons').dispatchEvent(click);
      expect(click.defaultPrevented).toBe(true);
      expect(got()).toEqual([{ route: '/league/seasons' }]);
    });

    it('fires for the back link', async () => {
      el = await create();
      const got = navigations();
      part('back').click();
      expect(got()).toEqual([{ route: '/league/seasons/2025' }]);
    });

    it('cancels modifier clicks too', async () => {
      el = await create();
      const click = new MouseEvent('click', {
        bubbles: true,
        composed: true,
        cancelable: true,
        ctrlKey: true,
      });
      link('2025').dispatchEvent(click);
      expect(click.defaultPrevented).toBe(true);
    });

    it('cancels a middle click', async () => {
      el = await create();
      const click = new MouseEvent('auxclick', {
        bubbles: true,
        composed: true,
        cancelable: true,
        button: 1,
      });
      link('2025').dispatchEvent(click);
      expect(click.defaultPrevented).toBe(true);
    });

    it('is composed and bubbles', async () => {
      el = await create();
      let event: CustomEvent | null = null;
      el.addEventListener('breadcrumb-navigate', (e) => (event = e as CustomEvent));
      link('Seasons').click();
      expect(event!.bubbles).toBe(true);
      expect(event!.composed).toBe(true);
    });

    it('ignores the current page, the separators and the title', async () => {
      el = await create();
      const spy = vi.fn();
      el.addEventListener('breadcrumb-navigate', spy);
      link('Teams').click();
      crumb('2025').root.getElementById('separator')!.click();
      part('heading').click();
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('actions', () => {
    it('shows elements with slot="actions"', async () => {
      el = await create(trail + '<wact-button slot="actions">Save</wact-button>');
      expect(part('actions').hidden).toBe(false);
      expect(slotted('actions-slot').map((a) => a.textContent)).toEqual(['Save']);
    });

    it('hides the actions area when there are none', async () => {
      el = await create();
      expect(part('actions').hidden).toBe(true);
    });

    it('comes after the trail and the heading in the tab order', async () => {
      el = await create(trail + '<wact-button slot="actions">Save</wact-button>');
      const order = Array.from(part('header').children).map((c) => c.id);
      expect(order).toEqual(['trail', 'heading', 'actions', 'subheading']);
    });
  });

  describe('collapsing', () => {
    it('keeps the trail on one line until it is expanded', async () => {
      el = await createWrapping();
      const css = el.root.querySelector('style')?.textContent ?? '';
      expect(css).toMatch(/#list \{[^}]*flex-wrap: nowrap/);
      expect(css).toMatch(/#list\.expanded \{[^}]*flex-wrap: wrap/);
      expect(part('list').classList.contains('expanded')).toBe(false);
      part('more-button').click();
      expect(part('list').classList.contains('expanded')).toBe(true);
    });

    it('shortens the current page before the other crumbs', async () => {
      el = await create(long);
      const css = el.root.querySelector('style')?.textContent ?? '';
      expect(css).toMatch(
        /#list ::slotted\(wact-breadcrumb:last-of-type\) \{[^}]*flex-shrink: 1000/,
      );
      // The measuring rule must outrank it, or the last crumb would shrink while measured.
      expect(css).toContain('#list.measuring ::slotted(wact-breadcrumb:last-of-type),');
    });

    it('measures the crumbs at their natural width', async () => {
      el = await create(long);
      const css = el.root.querySelector('style')?.textContent ?? '';
      expect(css).toMatch(/#list\.measuring ::slotted\(\*\) \{[^}]*flex-shrink: 0/);
      expect(part('list').classList.contains('measuring')).toBe(false);
    });

    it('shows every crumb when the trail fits on one line', async () => {
      el = await create(long);
      setWidths(el, 300, 320);
      el.insertAdjacentHTML('beforeend', '<span hidden></span>');
      await tick();
      expect(part('more').hidden).toBe(true);
      expect(shown()).toHaveLength(6);
    });

    it('keeps the first and last two crumbs behind "…" when it wraps', async () => {
      el = await createWrapping();
      expect(part('more').hidden).toBe(false);
      expect(shown()).toEqual(['Seasons', 'Teams', 'The Extraordinarily Long Team Name Club']);
      expect(el.collapsedCrumbs.map((c) => c.label)).toEqual(['2025', 'Conferences', 'East']);
    });

    it('labels the "…" button with the hidden count and the full trail', async () => {
      el = await createWrapping();
      const button = part('more-button');
      expect(button.localName).toBe('button');
      expect(button.getAttribute('aria-label')).toBe('Show 3 more breadcrumbs');
      expect(button.getAttribute('aria-expanded')).toBe('false');
      expect(button.getAttribute('title')).toBe(
        'Seasons / 2025 / Conferences / East / Teams / The Extraordinarily Long Team Name Club',
      );
    });

    it('uses the singular for one hidden crumb', async () => {
      el = await createWrapping(
        '<wact-breadcrumb href="/a">A</wact-breadcrumb><wact-breadcrumb href="/b">B</wact-breadcrumb>' +
          '<wact-breadcrumb href="/c">C</wact-breadcrumb><wact-breadcrumb>D</wact-breadcrumb>',
      );
      expect(part('more-button').getAttribute('aria-label')).toBe('Show 1 more breadcrumb');
    });

    it('does not collapse three crumbs', async () => {
      el = await createWrapping(trail);
      expect(part('more').hidden).toBe(true);
    });

    it('puts the "…" item between the first crumb and the rest, as a list item', async () => {
      el = await createWrapping();
      const list = Array.from(part('list').children).map((c) => c.id);
      expect(list).toEqual(['first-crumb', 'more', 'other-crumbs']);
      expect(part('more').getAttribute('role')).toBe('listitem');
      const separator = part('more').querySelector('.separator');
      expect(separator?.getAttribute('aria-hidden')).toBe('true');
    });

    it('expands on the "…" button and focuses the first hidden crumb', async () => {
      el = await createWrapping();
      part('more-button').click();
      expect(part('more').hidden).toBe(true);
      expect(shown()).toHaveLength(6);
      expect(el.collapsedCrumbs).toEqual([]);
      expect(deepActive()).toBe(link('2025'));
    });

    it('focuses the next linked crumb when the first hidden one has no page', async () => {
      el = await createWrapping(
        '<wact-breadcrumb href="/a">A</wact-breadcrumb><wact-breadcrumb>B</wact-breadcrumb>' +
          '<wact-breadcrumb href="/c">C</wact-breadcrumb><wact-breadcrumb>D</wact-breadcrumb>',
      );
      part('more-button').click();
      expect(deepActive()).toBe(link('C'));
    });

    it('stays expanded on resize, and collapses again when the crumbs change', async () => {
      el = await createWrapping();
      part('more-button').click();
      el.heading = 'Resized';
      el.insertAdjacentHTML('beforeend', '<span hidden></span>');
      await tick();
      expect(part('more').hidden).toBe(true);
      crumb('The Extraordinarily Long Team Name Club').remove();
      el.insertAdjacentHTML('beforeend', '<wact-breadcrumb>Stats</wact-breadcrumb>');
      setWidths(el, 600, 320);
      el.insertAdjacentHTML('beforeend', '<span hidden></span>');
      await tick();
      expect(part('more').hidden).toBe(false);
    });
  });

  describe('lifecycle', () => {
    it('resolves whenReady after connecting', async () => {
      const header = document.createElement('wact-page-header') as WACTPageHeader;
      const ready = header.whenReady();
      document.body.appendChild(header);
      await expect(ready).resolves.toBeUndefined();
      el = header;
    });

    it('exposes parts for styling', async () => {
      el = await create(trail + '<wact-button slot="actions">Save</wact-button>');
      for (const name of [
        'header',
        'trail',
        'back-link',
        'list',
        'more-button',
        'heading',
        'actions',
        'subheading',
      ]) {
        expect(el.root.querySelector(`[part="${name}"]`)).not.toBeNull();
      }
    });
  });
});

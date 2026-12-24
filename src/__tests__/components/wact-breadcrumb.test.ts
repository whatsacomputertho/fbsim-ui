import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { WACTBreadcrumb } from '../../components/wact-breadcrumb.js';

describe('WACTBreadcrumb', () => {
  let list: HTMLElement;

  const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const trail =
    '<wact-breadcrumb href="/league/seasons">Seasons</wact-breadcrumb>' +
    '<wact-breadcrumb href="/league/seasons/2025">2025</wact-breadcrumb>' +
    '<wact-breadcrumb>Teams</wact-breadcrumb>';
  const create = async (html = trail): Promise<WACTBreadcrumb[]> => {
    list = document.createElement('div');
    list.setAttribute('role', 'list');
    list.innerHTML = html;
    document.body.appendChild(list);
    const crumbs = Array.from(list.querySelectorAll<WACTBreadcrumb>('wact-breadcrumb'));
    await Promise.all(crumbs.map((c) => c.whenReady()));
    await tick();
    return crumbs;
  };
  const part = (crumb: WACTBreadcrumb, id: string): HTMLElement =>
    crumb.root.getElementById(id) as HTMLElement;
  /** Makes the label report a width, as the layout would. */
  const setWidths = (crumb: WACTBreadcrumb, scroll: number, client: number): void => {
    const label = part(crumb, 'label');
    Object.defineProperty(label, 'scrollWidth', { configurable: true, value: scroll });
    Object.defineProperty(label, 'clientWidth', { configurable: true, value: client });
  };

  beforeAll(() => {
    if (!customElements.get(WACTBreadcrumb.tagName)) {
      customElements.define(WACTBreadcrumb.tagName, WACTBreadcrumb);
    }
  });

  afterEach(() => {
    list?.remove();
  });

  describe('semantics', () => {
    it('is a list item', async () => {
      const crumbs = await create();
      for (const crumb of crumbs) expect(crumb.getAttribute('role')).toBe('listitem');
    });

    it('keeps an authored role', async () => {
      const [crumb] = await create('<wact-breadcrumb role="none">A</wact-breadcrumb>');
      expect(crumb.getAttribute('role')).toBe('none');
    });

    it('renders a link with href, labelled by its text', async () => {
      const [seasons] = await create();
      const link = part(seasons, 'crumb');
      expect(link.localName).toBe('a');
      expect(link.getAttribute('href')).toBe('/league/seasons');
      const slot = link.querySelector('slot') as HTMLSlotElement;
      expect(slot.assignedNodes()[0].textContent).toBe('Seasons');
    });

    it('renders plain text, not a tab stop, without href', async () => {
      const [, , teams] = await create();
      const text = part(teams, 'crumb');
      expect(text.localName).toBe('span');
      expect(text.hasAttribute('href')).toBe(false);
      expect(text.hasAttribute('tabindex')).toBe(false);
    });

    it('exposes parts for styling', async () => {
      const [, seasons] = await create();
      for (const name of ['separator', 'crumb', 'label']) {
        expect(seasons.root.querySelector(`[part="${name}"]`)).not.toBeNull();
      }
    });
  });

  describe('current page', () => {
    it('marks the last crumb without href as the current page', async () => {
      const [seasons, year, teams] = await create();
      expect(teams.getAttribute('aria-current')).toBe('page');
      expect(teams.current).toBe(true);
      expect(seasons.hasAttribute('aria-current')).toBe(false);
      expect(year.hasAttribute('aria-current')).toBe(false);
    });

    it('renders a javascript: href as plain text, not a link', async () => {
      const crumbs = await create(
        '<wact-breadcrumb href="javascript:alert(1)">2025</wact-breadcrumb>' +
          '<wact-breadcrumb>Teams</wact-breadcrumb>',
      );
      expect(part(crumbs[0], 'crumb').localName).toBe('span');
      expect(part(crumbs[0], 'crumb').hasAttribute('href')).toBe(false);
    });

    it('does not mark a middle crumb without href', async () => {
      const crumbs = await create(
        '<wact-breadcrumb href="/2025">2025</wact-breadcrumb>' +
          '<wact-breadcrumb>Conferences</wact-breadcrumb>' +
          '<wact-breadcrumb>East</wact-breadcrumb>',
      );
      expect(crumbs[1].hasAttribute('aria-current')).toBe(false);
      expect(part(crumbs[1], 'crumb').localName).toBe('span');
      expect(crumbs[2].getAttribute('aria-current')).toBe('page');
    });

    it('does not mark a last crumb that is a link', async () => {
      const [, last] = await create(
        '<wact-breadcrumb href="/a">A</wact-breadcrumb><wact-breadcrumb href="/b">B</wact-breadcrumb>',
      );
      expect(last.current).toBe(false);
      expect(last.hasAttribute('aria-current')).toBe(false);
    });

    it('moves the current page when a crumb is appended', async () => {
      const [, , teams] = await create();
      list.insertAdjacentHTML('beforeend', '<wact-breadcrumb>Stats</wact-breadcrumb>');
      await tick();
      const stats = list.lastElementChild as WACTBreadcrumb;
      expect(teams.hasAttribute('aria-current')).toBe(false);
      expect(stats.getAttribute('aria-current')).toBe('page');
    });

    it('marks the new last crumb when the last one is removed', async () => {
      const crumbs = await create(
        '<wact-breadcrumb href="/a">A</wact-breadcrumb><wact-breadcrumb>B</wact-breadcrumb><wact-breadcrumb>C</wact-breadcrumb>',
      );
      crumbs[2].remove();
      await tick();
      expect(crumbs[1].getAttribute('aria-current')).toBe('page');
    });

    it('ignores other elements when finding the last crumb', async () => {
      const [, a] = await create(
        '<wact-breadcrumb href="/">Home</wact-breadcrumb><wact-breadcrumb>A</wact-breadcrumb><button>…</button>',
      );
      expect(a.last).toBe(true);
      expect(a.getAttribute('aria-current')).toBe('page');
    });
  });

  describe('href changes', () => {
    it('becomes a link when href is added, and is no longer the current page', async () => {
      const [, , teams] = await create();
      teams.href = '/teams';
      expect(part(teams, 'crumb').localName).toBe('a');
      expect(part(teams, 'crumb').getAttribute('href')).toBe('/teams');
      expect(teams.hasAttribute('aria-current')).toBe(false);
    });

    it('becomes text when href is removed', async () => {
      const [, , teams] = await create();
      teams.href = '/teams';
      teams.removeAttribute('href');
      expect(part(teams, 'crumb').localName).toBe('span');
      expect(teams.getAttribute('aria-current')).toBe('page');
    });

    it('updates the link when href changes', async () => {
      const [seasons] = await create();
      seasons.href = '/league';
      expect(part(seasons, 'crumb').getAttribute('href')).toBe('/league');
      expect(seasons.href).toBe('/league');
    });

    it('keeps the label slot when switching between link and text', async () => {
      const [seasons] = await create();
      seasons.removeAttribute('href');
      expect(part(seasons, 'crumb').querySelector('#label slot')).not.toBeNull();
    });
  });

  describe('separator', () => {
    it('is hidden before the first crumb and shown before the others', async () => {
      const [seasons, year, teams] = await create();
      expect(part(seasons, 'separator').hidden).toBe(true);
      expect(part(year, 'separator').hidden).toBe(false);
      expect(part(teams, 'separator').hidden).toBe(false);
    });

    it('is a decorative "/"', async () => {
      const [, year] = await create();
      const separator = part(year, 'separator');
      expect(separator.textContent).toBe('/');
      expect(separator.getAttribute('aria-hidden')).toBe('true');
    });

    it('updates when a crumb is inserted at the start', async () => {
      const [seasons] = await create();
      list.insertAdjacentHTML('afterbegin', '<wact-breadcrumb href="/">Home</wact-breadcrumb>');
      await tick();
      expect(part(seasons, 'separator').hidden).toBe(false);
      expect(seasons.first).toBe(false);
    });
  });

  describe('truncation', () => {
    it('shows the full label as a tooltip only while it is cut short', async () => {
      const [crumb] = await create(
        '<wact-breadcrumb href="/t">The Extraordinarily Long Team Name Club</wact-breadcrumb>',
      );
      expect(part(crumb, 'crumb').hasAttribute('title')).toBe(false);
      setWidths(crumb, 300, 160);
      crumb.textContent = 'The Extraordinarily Long Team Name Club ';
      await tick();
      expect(part(crumb, 'crumb').getAttribute('title')).toBe(
        'The Extraordinarily Long Team Name Club',
      );
      setWidths(crumb, 100, 100);
      crumb.textContent = 'Short';
      await tick();
      expect(part(crumb, 'crumb').hasAttribute('title')).toBe(false);
    });

    it('caps the label width with an ellipsis', async () => {
      const [crumb] = await create('<wact-breadcrumb>A</wact-breadcrumb>');
      const css = crumb.root.querySelector('style')?.textContent ?? '';
      expect(css).toContain(
        '--wact-comp-breadcrumb-label-max-width:    var(--wact-ref-layout-px-160)',
      );
      expect(css).toContain('text-overflow: ellipsis');
    });

    it('reports its trimmed label', async () => {
      const [crumb] = await create('<wact-breadcrumb>  Teams </wact-breadcrumb>');
      expect(crumb.label).toBe('Teams');
    });
  });

  describe('target size', () => {
    it('gives each crumb a 48 px minimum target', async () => {
      const [crumb] = await create('<wact-breadcrumb>A</wact-breadcrumb>');
      const css = crumb.root.querySelector('style')?.textContent ?? '';
      expect(css).toContain(
        '--wact-comp-breadcrumb-target-size:        var(--wact-sys-layout-min-target-size)',
      );
      expect(css).toMatch(/min-width: var\(--wact-comp-breadcrumb-target-size\)/);
      expect(css).toMatch(/min-height: var\(--wact-comp-breadcrumb-target-size\)/);
    });
  });

  describe('activation', () => {
    it('lets a container cancel the link click', async () => {
      const [seasons] = await create();
      list.addEventListener('click', (e) => e.preventDefault());
      const click = new MouseEvent('click', { bubbles: true, composed: true, cancelable: true });
      part(seasons, 'crumb').dispatchEvent(click);
      expect(click.defaultPrevented).toBe(true);
    });
  });

  describe('focus', () => {
    it('focuses its link', async () => {
      const [seasons] = await create();
      seasons.focus();
      expect(seasons.root.activeElement).toBe(part(seasons, 'crumb'));
    });

    it('does nothing without a link', async () => {
      const [, , teams] = await create();
      teams.focus();
      expect(teams.root.activeElement).toBeNull();
    });
  });

  describe('lifecycle', () => {
    it('resolves whenReady after connecting', async () => {
      const crumb = document.createElement('wact-breadcrumb') as WACTBreadcrumb;
      const ready = crumb.whenReady();
      list = document.createElement('div');
      list.appendChild(crumb);
      document.body.appendChild(list);
      await expect(ready).resolves.toBeUndefined();
    });

    it('is first, last and current on its own', async () => {
      const [crumb] = await create('<wact-breadcrumb>Teams</wact-breadcrumb>');
      expect(crumb.first).toBe(true);
      expect(crumb.last).toBe(true);
      expect(crumb.current).toBe(true);
    });
  });
});

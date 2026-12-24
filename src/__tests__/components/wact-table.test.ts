import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { WACTIcon } from '../../components/wact-icon.js';
import {
  WACTTable,
  type TableRowActivateDetail,
  type TableSortChangeDetail,
} from '../../components/wact-table.js';
import { WACTTbody } from '../../components/wact-tbody.js';
import { WACTTd } from '../../components/wact-td.js';
import { WACTTh } from '../../components/wact-th.js';
import { WACTThead } from '../../components/wact-thead.js';
import { WACTTr } from '../../components/wact-tr.js';

describe('WACTTable', () => {
  let el: WACTTable;

  const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const part = (id: string): HTMLElement => el.root.getElementById(id) as HTMLElement;
  const create = async (html: string, attrs: Record<string, string> = {}): Promise<WACTTable> => {
    const table = document.createElement('wact-table') as WACTTable;
    for (const [name, value] of Object.entries(attrs)) table.setAttribute(name, value);
    table.innerHTML = html;
    document.body.appendChild(table);
    await table.whenReady();
    await tick();
    return table;
  };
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
  /** Each body row's first cell text, in order. */
  const firstColumn = (): string[] => el.rows.map((row) => row.cells[0]?.textContent?.trim() ?? '');
  const header = (text: string): WACTTh =>
    el.headers.find((th) => th.textContent?.trim() === text) as WACTTh;
  const record = <T>(type: string): (() => T[]) => {
    const details: T[] = [];
    el.addEventListener(type, (e) => details.push((e as CustomEvent<T>).detail));
    return () => details;
  };

  const passing = `
    <wact-thead>
      <wact-tr>
        <wact-th sortable>Team</wact-th>
        <wact-th numeric sortable>Yds</wact-th>
        <wact-th numeric sortable>Pct</wact-th>
        <wact-th numeric>TD</wact-th>
      </wact-tr>
    </wact-thead>
    <wact-tbody>
      <wact-tr><wact-td>Lions</wact-td><wact-td numeric sort-value="1790">1,790</wact-td><wact-td numeric>63.7%</wact-td><wact-td numeric>12</wact-td></wact-tr>
      <wact-tr><wact-td>Bears</wact-td><wact-td numeric sort-value="1842">1,842</wact-td><wact-td numeric>63.9%</wact-td><wact-td numeric>14</wact-td></wact-tr>
      <wact-tr><wact-td>Vikings</wact-td><wact-td numeric sort-value="1402">1,402</wact-td><wact-td numeric>57.1%</wact-td><wact-td numeric>8</wact-td></wact-tr>
    </wact-tbody>`;

  beforeAll(() => {
    for (const C of [WACTIcon, WACTTable, WACTThead, WACTTbody, WACTTr, WACTTh, WACTTd]) {
      if (!customElements.get(C.tagName)) customElements.define(C.tagName, C);
    }
  });

  afterEach(() => {
    el?.remove();
  });

  describe('semantics', () => {
    it('should give every part its table role', async () => {
      el = await create(passing, { caption: 'Passing' });
      expect(part('table').getAttribute('role')).toBe('table');
      expect(el.querySelector('wact-thead')?.getAttribute('role')).toBe('rowgroup');
      expect(el.querySelector('wact-tbody')?.getAttribute('role')).toBe('rowgroup');
      expect(el.querySelector('wact-tr')?.getAttribute('role')).toBe('row');
      expect(el.querySelector('wact-th')?.getAttribute('role')).toBe('columnheader');
      expect(el.querySelector('wact-td')?.getAttribute('role')).toBe('cell');
    });

    it('should name the table by its caption, which is not shown', async () => {
      el = await create(passing, { caption: 'Passing' });
      expect(part('caption').textContent).toBe('Passing');
      expect(part('caption').classList.contains('visually-hidden')).toBe(true);
      expect(part('table').getAttribute('aria-labelledby')).toBe('caption');
    });

    it('should leave the table unnamed without a caption', async () => {
      el = await create(passing);
      expect(part('table').hasAttribute('aria-labelledby')).toBe(false);
    });

    it('should follow caption changes', async () => {
      el = await create(passing, { caption: 'Passing' });
      el.caption = 'Rushing';
      expect(part('caption').textContent).toBe('Rushing');
    });

    it('should not be a scroll region while it fits', async () => {
      el = await create(passing, { caption: 'Passing' });
      expect(part('region').hasAttribute('role')).toBe(false);
      expect(part('region').hasAttribute('tabindex')).toBe(false);
    });

    it('should become a focusable region named by the caption when it overflows', async () => {
      el = await create(passing, { caption: 'Passing' });
      const region = part('region');
      Object.defineProperty(region, 'scrollWidth', { configurable: true, value: 800 });
      Object.defineProperty(region, 'clientWidth', { configurable: true, value: 360 });
      region.dispatchEvent(new Event('scroll'));
      expect(region.getAttribute('role')).toBe('region');
      expect(region.getAttribute('tabindex')).toBe('0');
      expect(region.getAttribute('aria-labelledby')).toBe('caption');
      expect(part('frame').classList.contains('more')).toBe(true);
    });

    it('should expose its parts', async () => {
      el = await create(passing);
      expect(el.headers).toHaveLength(4);
      expect(el.bodies).toHaveLength(1);
      expect(el.rows).toHaveLength(3);
    });

    it('should reflect dense and sticky-first', async () => {
      el = await create(passing);
      el.dense = true;
      el.stickyFirst = true;
      expect(el.hasAttribute('dense')).toBe(true);
      expect(el.hasAttribute('sticky-first')).toBe(true);
    });
  });

  describe('sorting', () => {
    it('should sort a text column ascending first, by the cell text', async () => {
      el = await create(passing);
      header('Team').sortButton?.click();
      expect(firstColumn()).toEqual(['Bears', 'Lions', 'Vikings']);
      expect(header('Team').sort).toBe('ascending');
      expect(header('Team').getAttribute('aria-sort')).toBe('ascending');
    });

    it('should sort a numeric column descending first, by sort-value', async () => {
      el = await create(passing);
      header('Yds').sortButton?.click();
      expect(firstColumn()).toEqual(['Bears', 'Lions', 'Vikings']);
      expect(header('Yds').sort).toBe('descending');
    });

    it('should reverse the sorted column on a second press', async () => {
      el = await create(passing);
      header('Yds').sortButton?.click();
      header('Yds').sortButton?.click();
      expect(firstColumn()).toEqual(['Vikings', 'Lions', 'Bears']);
      expect(header('Yds').sort).toBe('ascending');
    });

    it('should compare text such as 63.9% as numbers', async () => {
      el = await create(passing);
      header('Pct').sortButton?.click();
      expect(firstColumn()).toEqual(['Bears', 'Lions', 'Vikings']);
    });

    it('should mark only the sorted header', async () => {
      el = await create(passing);
      header('Team').sortButton?.click();
      header('Yds').sortButton?.click();
      expect(header('Team').sort).toBeNull();
      expect(header('Team').hasAttribute('aria-sort')).toBe(false);
      expect(header('Yds').sort).toBe('descending');
    });

    it('should fire sort-change with the column and direction', async () => {
      el = await create(passing);
      const changes = record<TableSortChangeDetail>('sort-change');
      header('Yds').sortButton?.click();
      expect(changes()).toEqual([{ column: 1, direction: 'descending' }]);
    });

    it('should leave the rows alone when sort-change is cancelled, but mark the header', async () => {
      el = await create(passing);
      el.addEventListener('sort-change', (e) => e.preventDefault());
      header('Team').sortButton?.click();
      expect(firstColumn()).toEqual(['Lions', 'Bears', 'Vikings']);
      expect(header('Team').sort).toBe('ascending');
    });

    it('should sort inside each body', async () => {
      el = await create(`
        <wact-thead><wact-tr><wact-th sortable>Team</wact-th></wact-tr></wact-thead>
        <wact-tbody><wact-tr><wact-td>Lions</wact-td></wact-tr><wact-tr><wact-td>Bears</wact-td></wact-tr></wact-tbody>
        <wact-tbody><wact-tr><wact-td>Ravens</wact-td></wact-tr><wact-tr><wact-td>Colts</wact-td></wact-tr></wact-tbody>`);
      header('Team').sortButton?.click();
      expect(firstColumn()).toEqual(['Bears', 'Lions', 'Colts', 'Ravens']);
    });

    it('should keep equal rows in their order', async () => {
      el = await create(`
        <wact-thead><wact-tr><wact-th sortable>Team</wact-th><wact-th numeric sortable>W</wact-th></wact-tr></wact-thead>
        <wact-tbody>
          <wact-tr><wact-td>A</wact-td><wact-td numeric>7</wact-td></wact-tr>
          <wact-tr><wact-td>B</wact-td><wact-td numeric>9</wact-td></wact-tr>
          <wact-tr><wact-td>C</wact-td><wact-td numeric>7</wact-td></wact-tr>
        </wact-tbody>`);
      header('W').sortButton?.click();
      expect(firstColumn()).toEqual(['B', 'A', 'C']);
    });

    it('should put blanks after the numbers in a numeric column', async () => {
      el = await create(`
        <wact-thead><wact-tr><wact-th>Team</wact-th><wact-th numeric sortable>GB</wact-th></wact-tr></wact-thead>
        <wact-tbody>
          <wact-tr><wact-td>A</wact-td><wact-td numeric>—</wact-td></wact-tr>
          <wact-tr><wact-td>B</wact-td><wact-td numeric>2</wact-td></wact-tr>
          <wact-tr><wact-td>C</wact-td><wact-td numeric>1</wact-td></wact-tr>
        </wact-tbody>`);
      el.sortBy(1, 'ascending');
      expect(firstColumn()).toEqual(['C', 'B', 'A']);
    });

    it('should sort from code with sortBy, without an event', async () => {
      el = await create(passing);
      const changes = record<TableSortChangeDetail>('sort-change');
      el.sortBy(0, 'descending');
      expect(firstColumn()).toEqual(['Vikings', 'Lions', 'Bears']);
      expect(header('Team').sort).toBe('descending');
      expect(changes()).toEqual([]);
    });

    it('should not sort from a header that is not sortable', async () => {
      el = await create(passing);
      expect(header('TD').sortButton).toBeNull();
      header('TD').click();
      expect(firstColumn()).toEqual(['Lions', 'Bears', 'Vikings']);
    });
  });

  describe('interactive rows', () => {
    const schedule = `
      <wact-thead><wact-tr><wact-th>Wk</wact-th><wact-th>Opponent</wact-th></wact-tr></wact-thead>
      <wact-tbody>
        <wact-tr href="#/matchups/7"><wact-td>7</wact-td><wact-td>vs Lions</wact-td></wact-tr>
        <wact-tr><wact-td>Bye</wact-td><wact-td></wact-td></wact-tr>
        <wact-tr interactive><wact-td>8</wact-td><wact-td>@ Packers</wact-td></wact-tr>
        <wact-tr interactive muted><wact-td>9</wact-td><wact-td>vs Vikings</wact-td></wact-tr>
      </wact-tbody>`;
    const rows = (): WACTTr[] => el.rows;

    it('should share one roving tab stop', async () => {
      el = await create(schedule);
      expect(rows().map((row) => row.getAttribute('tabindex'))).toEqual(['0', null, '-1', '-1']);
      expect(el.interactiveRows).toHaveLength(3);
    });

    it('should move with the arrow keys, skipping plain rows, without wrapping', async () => {
      el = await create(schedule);
      rows()[0].focus();
      press(rows()[0], 'ArrowDown');
      expect(document.activeElement).toBe(rows()[2]);
      expect(rows()[2].getAttribute('tabindex')).toBe('0');
      expect(rows()[0].getAttribute('tabindex')).toBe('-1');
      press(rows()[2], 'End');
      expect(document.activeElement).toBe(rows()[3]);
      press(rows()[3], 'ArrowDown');
      expect(document.activeElement).toBe(rows()[3]);
      press(rows()[3], 'Home');
      expect(document.activeElement).toBe(rows()[0]);
    });

    it('should fire row-activate from the row on Enter and on click', async () => {
      el = await create(schedule);
      const activations = record<TableRowActivateDetail>('row-activate');
      let target: EventTarget | null = null;
      el.addEventListener('row-activate', (e) => (target = e.target));
      press(rows()[2], 'Enter');
      rows()[3].cells[1].click();
      expect(activations()).toEqual([{ href: null }, { href: null }]);
      expect(target).toBe(rows()[3]);
    });

    it('should give a link row its href and let a listener cancel the navigation', async () => {
      el = await create(schedule);
      const activations = record<TableRowActivateDetail>('row-activate');
      el.addEventListener('row-activate', (e) => e.preventDefault());
      press(rows()[0], 'Enter');
      expect(activations()).toEqual([{ href: '#/matchups/7' }]);
    });

    it('should neither follow nor report a javascript: href', async () => {
      el = await create(schedule);
      rows()[0].setAttribute('href', 'javascript:alert(1)');
      const activations = record<TableRowActivateDetail>('row-activate');
      press(rows()[0], 'Enter');
      expect(activations()).toEqual([{ href: null }]);
    });

    it('should activate an interactive row with Space, but not a link row', async () => {
      el = await create(schedule);
      const activations = record<TableRowActivateDetail>('row-activate');
      el.addEventListener('row-activate', (e) => e.preventDefault());
      expect(press(rows()[2], ' ').defaultPrevented).toBe(true);
      expect(press(rows()[0], ' ').defaultPrevented).toBe(false);
      expect(activations()).toHaveLength(1);
    });

    it('should ignore clicks on plain rows', async () => {
      el = await create(schedule);
      const activations = record<TableRowActivateDetail>('row-activate');
      rows()[1].cells[0].click();
      expect(activations()).toEqual([]);
    });

    it('should move the tab stop to a clicked or focused row', async () => {
      el = await create(schedule);
      el.addEventListener('row-activate', (e) => e.preventDefault());
      rows()[3].click();
      expect(rows()[3].getAttribute('tabindex')).toBe('0');
      rows()[2].focus();
      expect(rows()[2].getAttribute('tabindex')).toBe('0');
    });

    it('should hand the tab stop on when its row stops being interactive', async () => {
      el = await create(schedule);
      rows()[0].removeAttribute('href');
      await tick();
      expect(rows()[0].hasAttribute('tabindex')).toBe(false);
      expect(rows()[2].getAttribute('tabindex')).toBe('0');
    });
  });

  describe('empty slot', () => {
    const empty = `
      <wact-thead><wact-tr><wact-th>Team</wact-th></wact-tr></wact-thead>
      <wact-tbody></wact-tbody>
      <p slot="empty">No teams eliminated yet</p>`;

    it('should show when no body has a row', async () => {
      el = await create(empty);
      expect(part('empty').hidden).toBe(false);
    });

    it('should hide once a row arrives', async () => {
      el = await create(empty);
      el.querySelector('wact-tbody')?.insertAdjacentHTML(
        'beforeend',
        '<wact-tr><wact-td>Bears</wact-td></wact-tr>',
      );
      await tick();
      expect(part('empty').hidden).toBe(true);
    });

    it('should stay hidden without slotted content', async () => {
      el = await create(passing.replace(/<wact-tr><wact-td>[\s\S]*<\/wact-tr>/, ''));
      expect(el.rows).toHaveLength(0);
      expect(part('empty').hidden).toBe(true);
    });
  });

  it('should resolve whenReady after connecting', async () => {
    const table = document.createElement('wact-table') as WACTTable;
    const ready = table.whenReady();
    document.body.appendChild(table);
    await expect(ready).resolves.toBeUndefined();
    el = table;
  });
});

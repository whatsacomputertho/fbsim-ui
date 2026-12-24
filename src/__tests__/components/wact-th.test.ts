import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { WACTIcon } from '../../components/wact-icon.js';
import { WACTTh } from '../../components/wact-th.js';

describe('WACTTh', () => {
  let el: WACTTh;

  const create = (attrs: Record<string, string> = {}, text = 'Yds'): WACTTh => {
    const th = document.createElement('wact-th') as WACTTh;
    for (const [name, value] of Object.entries(attrs)) th.setAttribute(name, value);
    th.textContent = text;
    document.body.appendChild(th);
    return th;
  };
  const icon = (): HTMLElement => el.root.getElementById('icon') as HTMLElement;
  const slotParent = (): string | undefined => el.root.querySelector('slot')?.parentElement?.id;

  beforeAll(() => {
    for (const C of [WACTIcon, WACTTh]) {
      if (!customElements.get(C.tagName)) customElements.define(C.tagName, C);
    }
  });

  afterEach(() => {
    el?.remove();
  });

  it('should be a column header by default', () => {
    el = create();
    expect(el.getAttribute('role')).toBe('columnheader');
  });

  it('should be a row header with scope="row"', () => {
    el = create({ scope: 'row' }, 'Passing Yards');
    expect(el.getAttribute('role')).toBe('rowheader');
  });

  it('should show its label without a button when not sortable', () => {
    el = create();
    expect(el.sortButton).toBeNull();
    expect(slotParent()).toBe('content');
  });

  it('should put its label in a button when sortable', () => {
    el = create({ sortable: '' });
    expect(el.sortButton?.getAttribute('type')).toBe('button');
    expect(slotParent()).toBe('sort');
  });

  it('should show the arrow and aria-sort only on the sorted column', () => {
    el = create({ sortable: '' });
    expect(icon().hidden).toBe(true);
    expect(el.hasAttribute('aria-sort')).toBe(false);
    el.sort = 'descending';
    expect(icon().hidden).toBe(false);
    expect(el.getAttribute('aria-sort')).toBe('descending');
    el.sort = null;
    expect(el.hasAttribute('aria-sort')).toBe(false);
  });

  it('should hide the arrow from assistive technology', () => {
    el = create({ sortable: '', sort: 'ascending' });
    expect(icon().getAttribute('aria-hidden')).toBe('true');
  });

  it('should turn the arrow in place, in a square centred on the label, with a flip', () => {
    el = create({ sortable: '', sort: 'descending' });
    const css = el.root.querySelector('style')?.textContent ?? '';
    const rule = css.match(/#icon \{([^}]*)\}/)?.[1] ?? '';
    expect(rule).toContain('width: var(--wact-comp-table-sort-icon-size)');
    expect(rule).toContain('height: var(--wact-comp-table-sort-icon-size)');
    expect(rule).toContain('transform-origin: center');
    expect(rule).toMatch(/transition: transform var\(--wact-comp-table-sort-duration\)/);
    expect(css).toMatch(/:host\(\[sort="ascending"\]\) #icon \{\s*transform: rotate\(180deg\);/);
  });

  it('should ignore an unknown sort value', () => {
    el = create({ sortable: '', sort: 'sideways' });
    expect(el.sort).toBeNull();
    expect(el.hasAttribute('aria-sort')).toBe(false);
  });

  it('should move the label back out when it stops being sortable', () => {
    el = create({ sortable: '' });
    el.sortable = false;
    expect(slotParent()).toBe('content');
    expect(el.sortButton).toBeNull();
  });

  it('should focus its sort button', () => {
    el = create({ sortable: '' });
    el.focus();
    expect(el.root.activeElement).toBe(el.sortButton);
  });

  it('should reflect numeric and scope', () => {
    el = create();
    el.numeric = true;
    el.scope = 'row';
    expect(el.hasAttribute('numeric')).toBe(true);
    expect(el.getAttribute('scope')).toBe('row');
  });
});

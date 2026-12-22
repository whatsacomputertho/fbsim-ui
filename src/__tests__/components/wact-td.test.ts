import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { WACTTd } from '../../components/wact-td.js';
import { WACTThead } from '../../components/wact-thead.js';

describe('WACTTd', () => {
  let el: WACTTd;

  beforeAll(() => {
    if (!customElements.get(WACTTd.tagName)) customElements.define(WACTTd.tagName, WACTTd);
  });

  afterEach(() => {
    el?.remove();
  });

  it('should be a cell holding its content', () => {
    el = document.createElement('wact-td') as WACTTd;
    el.innerHTML = '<strong>Bears</strong>';
    document.body.appendChild(el);
    expect(el.getAttribute('role')).toBe('cell');
    const slot = el.root.querySelector('slot') as HTMLSlotElement;
    expect(slot.assignedElements()[0]?.localName).toBe('strong');
  });

  it('should reflect numeric and sort-value', () => {
    el = document.createElement('wact-td') as WACTTd;
    document.body.appendChild(el);
    el.numeric = true;
    el.sortValue = '1842';
    expect(el.hasAttribute('numeric')).toBe(true);
    expect(el.getAttribute('sort-value')).toBe('1842');
    el.sortValue = '';
    expect(el.hasAttribute('sort-value')).toBe(false);
  });

  it('should right-align numeric cells in tabular figures', () => {
    el = document.createElement('wact-td') as WACTTd;
    const css = el.root.querySelector('style')?.textContent ?? '';
    expect(css).toMatch(
      /:host\(\[numeric\]\) \{\s*text-align: end;\s*font-variant-numeric: tabular-nums;/,
    );
  });
});

describe('WACTThead', () => {
  beforeAll(() => {
    if (!customElements.get(WACTThead.tagName)) {
      customElements.define(WACTThead.tagName, WACTThead);
    }
  });

  it('should be a row group', () => {
    const head = document.createElement('wact-thead');
    document.body.appendChild(head);
    expect(head.getAttribute('role')).toBe('rowgroup');
    head.remove();
  });
});

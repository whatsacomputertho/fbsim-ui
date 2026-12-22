import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { WACTTbody } from '../../components/wact-tbody.js';
import { WACTTr } from '../../components/wact-tr.js';

describe('WACTTbody', () => {
  let el: WACTTbody;

  const create = (attrs: Record<string, string> = {}): WACTTbody => {
    const body = document.createElement('wact-tbody') as WACTTbody;
    for (const [name, value] of Object.entries(attrs)) body.setAttribute(name, value);
    body.innerHTML = '<wact-tr></wact-tr><span></span><wact-tr></wact-tr>';
    document.body.appendChild(body);
    return body;
  };

  beforeAll(() => {
    for (const C of [WACTTbody, WACTTr]) {
      if (!customElements.get(C.tagName)) customElements.define(C.tagName, C);
    }
  });

  afterEach(() => {
    el?.remove();
  });

  it('should be a row group', () => {
    el = create();
    expect(el.getAttribute('role')).toBe('rowgroup');
  });

  it('should keep a role the author set', () => {
    el = create({ role: 'presentation' });
    expect(el.getAttribute('role')).toBe('presentation');
  });

  it('should list only its rows', () => {
    el = create();
    expect(el.rows.map((row) => row.localName)).toEqual(['wact-tr', 'wact-tr']);
  });

  it('should render nothing but its rows', () => {
    el = create();
    const children = [...el.root.children].map((child) => child.localName);
    expect(children).toEqual(['style', 'slot']);
  });
});

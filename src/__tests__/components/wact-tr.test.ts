import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { WACTTd } from '../../components/wact-td.js';
import { WACTTh } from '../../components/wact-th.js';
import { WACTTr } from '../../components/wact-tr.js';

describe('WACTTr', () => {
  let el: WACTTr;

  const create = (attrs: Record<string, string> = {}): WACTTr => {
    const tr = document.createElement('wact-tr') as WACTTr;
    for (const [name, value] of Object.entries(attrs)) tr.setAttribute(name, value);
    tr.innerHTML =
      '<wact-th scope="row">Rushes</wact-th><wact-td numeric>31</wact-td><span></span>';
    document.body.appendChild(tr);
    return tr;
  };

  beforeAll(() => {
    for (const C of [WACTTr, WACTTh, WACTTd]) {
      if (!customElements.get(C.tagName)) customElements.define(C.tagName, C);
    }
  });

  afterEach(() => {
    el?.remove();
  });

  it('should be a row', () => {
    el = create();
    expect(el.getAttribute('role')).toBe('row');
  });

  it('should list only its cells', () => {
    el = create();
    expect(el.cells.map((cell) => cell.localName)).toEqual(['wact-th', 'wact-td']);
  });

  it('should be activatable with href or interactive', () => {
    el = create();
    expect(el.activatable).toBe(false);
    el.href = '#/matchups/2';
    expect(el.activatable).toBe(true);
    el.href = '';
    expect(el.hasAttribute('href')).toBe(false);
    el.interactive = true;
    expect(el.activatable).toBe(true);
  });

  it('should reflect muted', () => {
    el = create();
    el.muted = true;
    expect(el.hasAttribute('muted')).toBe(true);
  });

  it('should keep a role the author set', () => {
    el = create({ role: 'presentation' });
    expect(el.getAttribute('role')).toBe('presentation');
  });
});

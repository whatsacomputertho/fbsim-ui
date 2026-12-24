import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { WACTTab } from '../../components/wact-tab.js';

describe('WACTTab', () => {
  let el: WACTTab;

  const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const create = async (html = 'Passing', attrs: Record<string, string> = {}): Promise<WACTTab> => {
    const tab = document.createElement('wact-tab') as WACTTab;
    for (const [name, value] of Object.entries(attrs)) tab.setAttribute(name, value);
    tab.innerHTML = html;
    document.body.appendChild(tab);
    await tab.whenReady();
    return tab;
  };
  const label = (): HTMLElement => el.root.getElementById('label') as HTMLElement;

  beforeAll(() => {
    if (!customElements.get(WACTTab.tagName)) customElements.define(WACTTab.tagName, WACTTab);
  });

  afterEach(() => {
    el?.remove();
  });

  describe('semantics', () => {
    it('should be a focusable tab that is not a tab stop', async () => {
      el = await create();
      expect(el.getAttribute('role')).toBe('tab');
      expect(el.getAttribute('tabindex')).toBe('-1');
      expect(el.getAttribute('aria-selected')).toBe('false');
    });

    it('should keep a role, tabindex and id the author set', async () => {
      el = await create('Passing', { role: 'option', tabindex: '0', id: 'passing-tab' });
      expect(el.getAttribute('role')).toBe('option');
      expect(el.getAttribute('tabindex')).toBe('0');
      expect(el.id).toBe('passing-tab');
    });

    it('should get a unique id when it has none', async () => {
      el = await create();
      const other = await create('Rushing');
      expect(el.id).toMatch(/^wact-tab-\d+$/);
      expect(other.id).not.toBe(el.id);
      other.remove();
    });

    it('should reflect selected as aria-selected', async () => {
      el = await create();
      el.selected = true;
      expect(el.getAttribute('aria-selected')).toBe('true');
      el.selected = false;
      expect(el.getAttribute('aria-selected')).toBe('false');
    });

    it('should point aria-controls at its panel', async () => {
      el = await create('Passing', { controls: 'passing-panel' });
      expect(el.getAttribute('aria-controls')).toBe('passing-panel');
      el.controls = '';
      expect(el.hasAttribute('aria-controls')).toBe(false);
    });
  });

  describe('value and label', () => {
    it('should collapse white space in the label', async () => {
      el = await create('  Passing \n  Stats ');
      expect(el.label).toBe('Passing Stats');
    });

    it('should default the value to the label', async () => {
      el = await create('Passing');
      expect(el.value).toBe('Passing');
      el.value = 'passing';
      expect(el.getAttribute('value')).toBe('passing');
      expect(el.value).toBe('passing');
    });

    it('should read the value of a tab that is not upgraded', () => {
      const plain = document.createElement('div');
      plain.textContent = ' Rushing ';
      expect(WACTTab.valueOf(plain)).toBe('Rushing');
      plain.setAttribute('value', 'rushing');
      expect(WACTTab.valueOf(plain)).toBe('rushing');
    });
  });

  describe('stable width', () => {
    it('should reserve the bold width of its text', async () => {
      el = await create('Passing');
      expect(label().getAttribute('data-text')).toBe('Passing');
    });

    it('should follow changes to its text', async () => {
      el = await create('Passing');
      el.textContent = 'Receiving';
      await tick();
      expect(label().getAttribute('data-text')).toBe('Receiving');
    });
  });

  describe('anatomy', () => {
    it('should slot its label inside the tab part', async () => {
      el = await create();
      const tab = el.root.getElementById('tab') as HTMLElement;
      expect(tab.getAttribute('part')).toBe('tab');
      expect(tab.querySelector('slot')).not.toBeNull();
    });
  });
});

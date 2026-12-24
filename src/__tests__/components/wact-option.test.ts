import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { WACTIcon } from '../../components/wact-icon.js';
import { WACTOption } from '../../components/wact-option.js';

describe('WACTOption', () => {
  let el: WACTOption;

  const create = async (
    html = 'East Conference',
    attrs: Record<string, string> = {},
  ): Promise<WACTOption> => {
    const option = document.createElement('wact-option') as WACTOption;
    for (const [name, value] of Object.entries(attrs)) option.setAttribute(name, value);
    option.innerHTML = html;
    document.body.appendChild(option);
    await option.whenReady();
    return option;
  };
  const check = (): HTMLElement => el.root.getElementById('check') as HTMLElement;

  beforeAll(() => {
    for (const C of [WACTIcon, WACTOption]) {
      if (!customElements.get(C.tagName)) customElements.define(C.tagName, C);
    }
  });

  afterEach(() => {
    el?.remove();
  });

  describe('semantics', () => {
    it('should be a focusable option that is not a tab stop', async () => {
      el = await create();
      expect(el.getAttribute('role')).toBe('option');
      expect(el.getAttribute('tabindex')).toBe('-1');
    });

    it('should keep a role and tabindex the author set', async () => {
      el = await create('East', { role: 'menuitemradio', tabindex: '0' });
      expect(el.getAttribute('role')).toBe('menuitemradio');
      expect(el.getAttribute('tabindex')).toBe('0');
    });

    it('should report aria-selected from selected', async () => {
      el = await create();
      expect(el.getAttribute('aria-selected')).toBe('false');
      el.selected = true;
      expect(el.getAttribute('aria-selected')).toBe('true');
    });

    it('should set aria-disabled from disabled', async () => {
      el = await create('West Conference (full)', { disabled: '' });
      expect(el.getAttribute('aria-disabled')).toBe('true');
      el.disabled = false;
      expect(el.hasAttribute('aria-disabled')).toBe(false);
    });

    it('should leave aria-selected off an action', async () => {
      el = await create('+ Add Conference', { action: '', selected: '' });
      expect(el.hasAttribute('aria-selected')).toBe(false);
    });

    it('should hide the check from assistive technology', async () => {
      el = await create();
      expect(check().getAttribute('aria-hidden')).toBe('true');
      expect(check().querySelector('wact-icon')?.getAttribute('icon')).toBe('check');
    });
  });

  describe('value and label', () => {
    it('should default the value to the text, as <option> does', async () => {
      el = await create('  East\n   Conference  ');
      expect(el.label).toBe('East Conference');
      expect(el.value).toBe('East Conference');
    });

    it('should use the value attribute when set', async () => {
      el = await create('East Conference', { value: 'east' });
      expect(el.value).toBe('east');
      el.value = 'e';
      expect(el.getAttribute('value')).toBe('e');
    });

    it('should reflect selected, disabled and action', async () => {
      el = await create();
      el.selected = true;
      el.disabled = true;
      el.action = true;
      expect(el.hasAttribute('selected')).toBe(true);
      expect(el.hasAttribute('disabled')).toBe(true);
      expect(el.hasAttribute('action')).toBe(true);
    });
  });

  it('should resolve whenReady after connecting', async () => {
    const option = document.createElement('wact-option') as WACTOption;
    const ready = option.whenReady();
    document.body.appendChild(option);
    await expect(ready).resolves.toBeUndefined();
    el = option;
  });
});

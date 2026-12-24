import { describe, it, expect } from 'vitest';
import { WACTMenuItem, type MenuItemActivateDetail } from '../../components/wact-menu-item.js';

describe('WACTMenuItem', () => {
  let el: WACTMenuItem;

  const key = (type: 'keydown' | 'keyup', k: string): KeyboardEvent => {
    const event = new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true });
    el.dispatchEvent(event);
    return event;
  };
  const activations = (): (() => string[]) => {
    const values: string[] = [];
    el.addEventListener('menu-item-activate', (e) =>
      values.push((e as CustomEvent<MenuItemActivateDetail>).detail.value),
    );
    return () => values;
  };
  const item = (): HTMLElement => el.root.getElementById('item') as HTMLElement;
  const create = async (attrs: Record<string, string> = {}, html = ''): Promise<WACTMenuItem> => {
    const menuItem = document.createElement('wact-menu-item') as WACTMenuItem;
    for (const [name, value] of Object.entries(attrs)) menuItem.setAttribute(name, value);
    menuItem.innerHTML = html;
    document.body.appendChild(menuItem);
    await menuItem.whenReady();
    return menuItem;
  };

  beforeAll(() => {
    if (!customElements.get('wact-menu-item')) {
      customElements.define('wact-menu-item', WACTMenuItem);
    }
  });

  afterEach(() => {
    el?.remove();
  });

  describe('default', () => {
    beforeEach(async () => {
      el = await create({ value: 'east' }, 'East Conference');
    });

    it('should have the correct tag name and an open shadow root', () => {
      expect(WACTMenuItem.tagName).toBe('wact-menu-item');
      expect(el.root.mode).toBe('open');
    });

    it('should be a menuitem the menu can focus, but not a Tab stop', () => {
      expect(el.getAttribute('role')).toBe('menuitem');
      expect(el.getAttribute('tabindex')).toBe('-1');
      expect(el.hasAttribute('aria-disabled')).toBe(false);
    });

    it('should take focus itself', () => {
      el.focus();
      expect(document.activeElement).toBe(el);
    });

    it('should slot the label', () => {
      const slot = item().querySelector('slot') as HTMLSlotElement;
      expect(slot.assignedNodes()[0].textContent).toBe('East Conference');
      expect(el.root.querySelector('[part="item"]')).toBe(item());
    });

    it('should reflect value', () => {
      expect(el.value).toBe('east');
      el.value = 'west';
      expect(el.getAttribute('value')).toBe('west');
    });

    it('should fire menu-item-activate with its value on click, bubbling but not composed', () => {
      let event: CustomEvent<MenuItemActivateDetail> | null = null;
      el.addEventListener('menu-item-activate', (e) => {
        event = e as CustomEvent<MenuItemActivateDetail>;
      });
      el.click();
      expect(event!.detail).toEqual({ value: 'east' });
      expect(event!.bubbles).toBe(true);
      expect(event!.composed).toBe(false);
    });

    it('should activate when its slotted content is clicked', async () => {
      el.innerHTML = '<span>East Conference</span>';
      const values = activations();
      (el.querySelector('span') as HTMLElement).click();
      expect(values()).toEqual(['east']);
    });

    it('should activate on Enter and stop the default action', () => {
      const values = activations();
      const event = key('keydown', 'Enter');
      expect(values()).toEqual(['east']);
      expect(event.defaultPrevented).toBe(true);
    });

    it('should activate on Space release and show pressed while held', () => {
      const values = activations();
      expect(key('keydown', ' ').defaultPrevented).toBe(true);
      expect(item().classList.contains('pressed')).toBe(true);
      expect(values()).toEqual([]);
      key('keyup', ' ');
      expect(item().classList.contains('pressed')).toBe(false);
      expect(values()).toEqual(['east']);
    });

    it('should not activate on Space when focus left during the press', () => {
      const values = activations();
      key('keydown', ' ');
      el.dispatchEvent(new FocusEvent('focusout'));
      key('keyup', ' ');
      expect(values()).toEqual([]);
    });

    it('should leave arrow keys, letters and Escape to the menu', () => {
      const values = activations();
      for (const k of ['ArrowDown', 'ArrowUp', 'Home', 'End', 'a', 'Escape', 'Tab']) {
        expect(key('keydown', k).defaultPrevented).toBe(false);
      }
      expect(values()).toEqual([]);
    });

    it('should report an empty value when it has none', async () => {
      el.remove();
      el = await create({}, 'Team Stats');
      const values = activations();
      el.click();
      expect(values()).toEqual(['']);
    });
  });

  describe('host attributes', () => {
    it('should keep a role and tabindex the host set', async () => {
      el = await create({ role: 'menuitemcheckbox', tabindex: '0' }, 'Show logos');
      expect(el.getAttribute('role')).toBe('menuitemcheckbox');
      expect(el.getAttribute('tabindex')).toBe('0');
    });
  });

  describe('disabled', () => {
    beforeEach(async () => {
      el = await create({ value: 'start', disabled: '' }, 'Start Playoffs…');
    });

    it('should be aria-disabled but stay focusable, so it is announced', () => {
      expect(el.getAttribute('aria-disabled')).toBe('true');
      // A tabindex keeps it focusable in browsers: `disabled` only blocks focus on form controls.
      // (happy-dom refuses focus to any element whose `disabled` property is true, so focus()
      // itself is not checked here.)
      expect(el.getAttribute('tabindex')).toBe('-1');
    });

    it('should not activate by click, Enter or Space', () => {
      const values = activations();
      el.click();
      key('keydown', 'Enter');
      key('keydown', ' ');
      key('keyup', ' ');
      expect(values()).toEqual([]);
      expect(item().classList.contains('pressed')).toBe(false);
    });

    it('should activate again once enabled', () => {
      const values = activations();
      el.disabled = false;
      expect(el.hasAttribute('aria-disabled')).toBe(false);
      el.click();
      expect(values()).toEqual(['start']);
    });

    it('should drop a held press when it becomes disabled', () => {
      el.disabled = false;
      key('keydown', ' ');
      el.disabled = true;
      expect(item().classList.contains('pressed')).toBe(false);
      key('keyup', ' ');
    });
  });

  describe('whenReady', () => {
    it('should resolve when connected', async () => {
      el = document.createElement('wact-menu-item') as WACTMenuItem;
      const ready = el.whenReady();
      document.body.appendChild(el);
      await expect(ready).resolves.toBeUndefined();
    });
  });
});

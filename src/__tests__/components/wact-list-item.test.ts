import { describe, it, expect, vi } from 'vitest';
import { WACTIcon } from '../../components/wact-icon.js';
import { WACTListItem } from '../../components/wact-list-item.js';

describe('WACTListItem', () => {
  let el: WACTListItem;

  const part = <T extends HTMLElement = HTMLElement>(id: string): T =>
    el.root.getElementById(id) as T;
  const key = (target: HTMLElement, type: 'keydown' | 'keyup', k: string): KeyboardEvent => {
    const event = new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event;
  };
  const activations = (): (() => number) => {
    let count = 0;
    el.addEventListener('item-activate', () => count++);
    return () => count;
  };
  const create = async (attrs: Record<string, string> = {}, html = ''): Promise<WACTListItem> => {
    const item = document.createElement('wact-list-item') as WACTListItem;
    for (const [name, value] of Object.entries(attrs)) item.setAttribute(name, value);
    item.innerHTML = html;
    document.body.appendChild(item);
    await item.whenReady();
    return item;
  };
  const anatomy =
    '<span slot="leading">1</span><img slot="leading" alt="">Bears' +
    '<span slot="supporting">1 championship</span><span slot="trailing">6-2-0</span>';

  beforeAll(() => {
    if (!customElements.get('wact-icon')) customElements.define('wact-icon', WACTIcon);
    if (!customElements.get('wact-list-item')) {
      customElements.define('wact-list-item', WACTListItem);
    }
  });

  afterEach(() => {
    el?.remove();
  });

  describe('structure', () => {
    beforeEach(async () => {
      el = await create({}, anatomy);
    });

    it('should have the correct tag name and an open shadow root', () => {
      expect(WACTListItem.tagName).toBe('wact-list-item');
      expect(el.root.mode).toBe('open');
    });

    it('should be a listitem', () => {
      expect(el.getAttribute('role')).toBe('listitem');
    });

    it('should keep a role the host set', async () => {
      el.remove();
      el = await create({ role: 'presentation' });
      expect(el.getAttribute('role')).toBe('presentation');
    });

    it('should place leading, title, supporting and trailing in reading order', () => {
      const order = ['leading', 'title', 'supporting', 'trailing'].map((id) => part(id));
      for (let i = 1; i < order.length; i++) {
        expect(
          order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      }
    });

    it('should show the wrappers of slots that have content', () => {
      expect(part('leading').hidden).toBe(false);
      expect(part('supporting').hidden).toBe(false);
      expect(part('trailing').hidden).toBe(false);
    });

    it('should expose the parts for styling', () => {
      for (const name of ['row', 'leading', 'title', 'supporting', 'trailing']) {
        expect(el.root.querySelector(`[part="${name}"]`)).not.toBeNull();
      }
    });
  });

  describe('title only', () => {
    beforeEach(async () => {
      el = await create({}, 'Default Conference');
    });

    it('should hide the empty slot wrappers so they add no gap', () => {
      expect(part('leading').hidden).toBe(true);
      expect(part('supporting').hidden).toBe(true);
      expect(part('trailing').hidden).toBe(true);
    });

    it('should not be interactive: no role, no tab stop, no event', () => {
      const count = activations();
      expect(part('row').hasAttribute('role')).toBe(false);
      expect(part('row').hasAttribute('tabindex')).toBe(false);
      expect(el.enabled).toBe(false);
      part('row').click();
      key(part('row'), 'keydown', 'Enter');
      expect(count()).toBe(0);
    });

    it('should not show a chevron unless interactive', () => {
      el.chevron = true;
      expect(part('chevron').hidden).toBe(true);
    });

    it('should show a slot wrapper once content arrives', async () => {
      const span = document.createElement('span');
      span.slot = 'trailing';
      span.textContent = '5-3-0';
      el.append(span);
      await new Promise((r) => setTimeout(r, 0));
      expect(part('trailing').hidden).toBe(false);
    });
  });

  describe('interactive', () => {
    beforeEach(async () => {
      el = await create({ interactive: '', chevron: '' }, anatomy);
    });

    it('should be a focusable button', () => {
      expect(part('row').getAttribute('role')).toBe('button');
      expect(part('row').getAttribute('tabindex')).toBe('0');
      expect(part('row').classList.contains('enabled')).toBe(true);
      expect(el.enabled).toBe(true);
    });

    it('should show the chevron, hidden from screen readers', () => {
      expect(part('chevron').hidden).toBe(false);
      expect(part('chevron').getAttribute('aria-hidden')).toBe('true');
    });

    it('should fire item-activate on click, bubbling but not composed', () => {
      let event: Event | null = null;
      el.addEventListener('item-activate', (e) => (event = e));
      part('row').click();
      expect(event).not.toBeNull();
      expect(event!.bubbles).toBe(true);
      expect(event!.composed).toBe(false);
    });

    it('should fire item-activate when slotted content is clicked', () => {
      const count = activations();
      (el.querySelector('[slot="trailing"]') as HTMLElement).click();
      expect(count()).toBe(1);
    });

    it('should activate on Enter and stop the default action', () => {
      const count = activations();
      const event = key(part('row'), 'keydown', 'Enter');
      expect(count()).toBe(1);
      expect(event.defaultPrevented).toBe(true);
    });

    it('should activate on Space release and show pressed while held', () => {
      const count = activations();
      const down = key(part('row'), 'keydown', ' ');
      expect(down.defaultPrevented).toBe(true);
      expect(part('row').classList.contains('pressed')).toBe(true);
      expect(count()).toBe(0);
      key(part('row'), 'keyup', ' ');
      expect(part('row').classList.contains('pressed')).toBe(false);
      expect(count()).toBe(1);
    });

    it('should not activate on Space when the press moved away', () => {
      const count = activations();
      key(part('row'), 'keydown', ' ');
      part('row').dispatchEvent(new FocusEvent('focusout'));
      key(part('row'), 'keyup', ' ');
      expect(count()).toBe(0);
    });

    it('should ignore other keys', () => {
      const count = activations();
      key(part('row'), 'keydown', 'a');
      key(part('row'), 'keydown', 'ArrowDown');
      expect(count()).toBe(0);
    });

    it('should leave the role to the row and keep listitem on the host', () => {
      expect(el.getAttribute('role')).toBe('listitem');
      expect(el.hasAttribute('tabindex')).toBe(false);
    });

    it('should focus the row with focus()', () => {
      el.focus();
      expect(el.root.activeElement).toBe(part('row'));
    });

    it('should leave the Tab order when tabStop is cleared, and return', () => {
      el.tabStop = false;
      expect(part('row').getAttribute('tabindex')).toBe('-1');
      el.focus();
      expect(el.root.activeElement).toBe(part('row'));
      el.tabStop = true;
      expect(part('row').getAttribute('tabindex')).toBe('0');
    });

    it('should stop being interactive when the attribute is removed', () => {
      el.interactive = false;
      expect(part('row').hasAttribute('role')).toBe(false);
      expect(part('row').hasAttribute('tabindex')).toBe(false);
      expect(part('chevron').hidden).toBe(true);
    });
  });

  describe('interactive="link"', () => {
    beforeEach(async () => {
      el = await create({ interactive: 'link' }, 'Dynasty League');
    });

    it('should be a link that activates on Enter', () => {
      const count = activations();
      expect(part('row').getAttribute('role')).toBe('link');
      key(part('row'), 'keydown', 'Enter');
      expect(count()).toBe(1);
    });

    it('should not activate on Space, as a link does not', () => {
      const count = activations();
      const down = key(part('row'), 'keydown', ' ');
      key(part('row'), 'keyup', ' ');
      expect(down.defaultPrevented).toBe(false);
      expect(count()).toBe(0);
    });
  });

  describe('disabled', () => {
    beforeEach(async () => {
      el = await create({ interactive: '', chevron: '', disabled: '' }, 'Vikings');
    });

    it('should be aria-disabled and out of the Tab order', () => {
      expect(part('row').getAttribute('role')).toBe('button');
      expect(part('row').getAttribute('aria-disabled')).toBe('true');
      expect(part('row').hasAttribute('tabindex')).toBe(false);
      expect(part('row').classList.contains('enabled')).toBe(false);
      expect(part('row').classList.contains('disabled')).toBe(true);
      expect(el.enabled).toBe(false);
    });

    it('should not activate by click, Enter or Space', () => {
      const count = activations();
      part('row').click();
      key(part('row'), 'keydown', 'Enter');
      key(part('row'), 'keydown', ' ');
      key(part('row'), 'keyup', ' ');
      expect(count()).toBe(0);
    });

    it('should not take focus from focus()', () => {
      el.focus();
      expect(el.root.activeElement).toBeNull();
    });

    it('should take precedence over muted', () => {
      el.muted = true;
      expect(part('row').classList.contains('muted')).toBe(false);
    });

    it('should become focusable and active again when enabled', () => {
      const count = activations();
      el.disabled = false;
      expect(part('row').hasAttribute('aria-disabled')).toBe(false);
      expect(part('row').getAttribute('tabindex')).toBe('0');
      part('row').click();
      expect(count()).toBe(1);
    });

    it('should drop a held press when it becomes disabled', async () => {
      el.disabled = false;
      key(part('row'), 'keydown', ' ');
      el.disabled = true;
      expect(part('row').classList.contains('pressed')).toBe(false);
    });
  });

  describe('muted', () => {
    beforeEach(async () => {
      el = await create(
        { interactive: '', chevron: '', muted: '' },
        'Vikings<span slot="trailing">Eliminated</span>',
      );
    });

    it('should mark the row muted while keeping it enabled', () => {
      expect(part('row').classList.contains('muted')).toBe(true);
      expect(part('row').hasAttribute('aria-disabled')).toBe(false);
      expect(part('row').getAttribute('tabindex')).toBe('0');
    });

    it('should still activate', () => {
      const count = activations();
      part('row').click();
      expect(count()).toBe(1);
    });

    it('should clear the muted look when the attribute is removed', () => {
      el.muted = false;
      expect(part('row').classList.contains('muted')).toBe(false);
    });
  });

  describe('truncation', () => {
    const overflow = (box: HTMLElement, truncated: boolean): void => {
      Object.defineProperty(box, 'scrollWidth', {
        configurable: true,
        value: truncated ? 300 : 100,
      });
      Object.defineProperty(box, 'clientWidth', { configurable: true, value: 100 });
    };
    const resync = async (): Promise<void> => {
      // A slot change re-measures, as a resize does.
      el.append(document.createTextNode(''));
      await new Promise((r) => setTimeout(r, 0));
    };

    beforeEach(async () => {
      el = await create(
        { interactive: '' },
        'The Extraordinarily   Long Team Name Club' +
          '<span slot="supporting">dynasty.json · Local file · Opened today</span>',
      );
    });

    it('should show the full title as a tooltip only when it is truncated', async () => {
      overflow(part('title'), true);
      await resync();
      expect(part('title').getAttribute('title')).toBe('The Extraordinarily Long Team Name Club');

      overflow(part('title'), false);
      await resync();
      expect(part('title').hasAttribute('title')).toBe(false);
    });

    it('should show the full supporting line as a tooltip when it is truncated', async () => {
      overflow(part('supporting'), true);
      await resync();
      expect(part('supporting').getAttribute('title')).toBe(
        'dynasty.json · Local file · Opened today',
      );
    });

    it('should keep the full text in the DOM for screen readers', () => {
      expect(el.textContent).toContain('The Extraordinarily');
      expect(el.textContent).toContain('Long Team Name Club');
    });
  });

  describe('whenReady', () => {
    it('should resolve when connected', async () => {
      el = document.createElement('wact-list-item') as WACTListItem;
      const ready = el.whenReady();
      document.body.appendChild(el);
      await expect(ready).resolves.toBeUndefined();
    });
  });

  describe('cleanup', () => {
    it('watches its text for truncation only while connected', async () => {
      const observe = vi.fn();
      const disconnect = vi.fn();
      const original = globalThis.ResizeObserver;
      globalThis.ResizeObserver = class {
        observe = observe;
        unobserve(): void {}
        disconnect = disconnect;
      } as unknown as typeof ResizeObserver;
      try {
        el = await create({}, 'Bears');
        expect(observe).toHaveBeenCalledWith(part('title'));
        el.remove();
        expect(disconnect).toHaveBeenCalledTimes(1);
        observe.mockClear();
        document.body.appendChild(el);
        expect(observe).toHaveBeenCalledWith(part('title'));
      } finally {
        globalThis.ResizeObserver = original;
      }
    });
  });
});

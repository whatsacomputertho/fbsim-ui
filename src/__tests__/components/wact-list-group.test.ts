import { describe, it, expect } from 'vitest';
import { WACTButton } from '../../components/wact-button.js';
import { WACTEmptyState } from '../../components/wact-empty-state.js';
import { WACTIcon } from '../../components/wact-icon.js';
import { WACTListGroup } from '../../components/wact-list-group.js';
import { WACTListItem } from '../../components/wact-list-item.js';

describe('WACTListGroup', () => {
  let el: WACTListGroup;

  const part = (id: string): HTMLElement => el.root.getElementById(id) as HTMLElement;
  const create = async (attrs: Record<string, string> = {}, html = ''): Promise<WACTListGroup> => {
    const group = document.createElement('wact-list-group') as WACTListGroup;
    for (const [name, value] of Object.entries(attrs)) group.setAttribute(name, value);
    group.innerHTML = html;
    document.body.appendChild(group);
    await group.whenReady();
    return group;
  };
  const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const items = '<wact-list-item interactive chevron>Bears</wact-list-item>';

  beforeAll(() => {
    for (const C of [WACTIcon, WACTButton, WACTEmptyState, WACTListItem, WACTListGroup]) {
      if (!customElements.get(C.tagName)) customElements.define(C.tagName, C);
    }
  });

  afterEach(() => {
    el?.remove();
  });

  describe('label only', () => {
    beforeEach(async () => {
      el = await create({ label: 'Default Conference' }, items);
    });

    it('should have the correct tag name and an open shadow root', () => {
      expect(WACTListGroup.tagName).toBe('wact-list-group');
      expect(el.root.mode).toBe('open');
    });

    it('should show the label in the bar', () => {
      expect(part('label').textContent).toBe('Default Conference');
      expect(part('bar').contains(part('label'))).toBe(true);
    });

    it('should be one entry of the list that contains it', () => {
      expect(el.getAttribute('role')).toBe('listitem');
    });

    it('should keep a role the host set', async () => {
      el.remove();
      el = await create({ role: 'none', label: 'East' });
      expect(el.getAttribute('role')).toBe('none');
    });

    it('should name its items with the label', () => {
      expect(part('items').getAttribute('role')).toBe('list');
      expect(part('items').getAttribute('aria-labelledby')).toBe('label');
    });

    it('should slot the items after the bar', () => {
      const slot = part('items').querySelector('slot') as HTMLSlotElement;
      expect(slot.assignedElements()).toHaveLength(1);
      expect(
        part('bar').compareDocumentPosition(part('items')) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    it('should hide the empty actions box', () => {
      expect(part('actions').hidden).toBe(true);
    });

    it('should not put the bar in the Tab order', () => {
      expect(part('bar').hasAttribute('tabindex')).toBe(false);
      expect(part('label').hasAttribute('tabindex')).toBe(false);
    });

    it('should update the label when the attribute changes', () => {
      el.label = 'East Conference';
      expect(part('label').textContent).toBe('East Conference');
      expect(el.getAttribute('label')).toBe('East Conference');
    });

    it('should expose the parts for styling', () => {
      for (const name of ['bar', 'label', 'actions', 'items']) {
        expect(el.root.querySelector(`[part="${name}"]`)).not.toBeNull();
      }
    });
  });

  describe('with actions', () => {
    beforeEach(async () => {
      el = await create(
        { label: 'East Conference' },
        '<wact-button slot="action" id="edit" aria-label="Edit East Conference">E</wact-button>' +
          '<wact-button slot="action" id="add">+ Add Team</wact-button>' +
          items,
      );
    });

    it('should show the actions in the bar after the label', () => {
      expect(part('actions').hidden).toBe(false);
      expect(part('bar').contains(part('actions'))).toBe(true);
      expect(
        part('label').compareDocumentPosition(part('actions')) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    it('should keep the actions in their source order', () => {
      const slot = part('actions').querySelector('slot') as HTMLSlotElement;
      expect(slot.assignedElements().map((e) => e.id)).toEqual(['edit', 'add']);
    });

    it('should keep the actions out of the items', () => {
      const slot = part('items').querySelector('slot') as HTMLSlotElement;
      expect(slot.assignedElements().map((e) => e.tagName.toLowerCase())).toEqual([
        'wact-list-item',
      ]);
    });

    it('should hide the actions box when the actions are removed', async () => {
      for (const action of el.querySelectorAll('[slot="action"]')) action.remove();
      await tick();
      expect(part('actions').hidden).toBe(true);
    });

    it('should show the actions box when an action is added later', async () => {
      el.remove();
      el = await create({ label: 'North Division' }, items);
      const button = document.createElement('wact-button');
      button.slot = 'action';
      button.textContent = '+ Assign Team';
      el.append(button);
      await tick();
      expect(part('actions').hidden).toBe(false);
    });
  });

  describe('empty group', () => {
    it('should show the bar and the slotted empty state before it has items', async () => {
      el = await create(
        { label: 'East Conference' },
        '<wact-empty-state message="No teams yet."></wact-empty-state>',
      );
      const slot = part('items').querySelector('slot') as HTMLSlotElement;
      expect(part('label').textContent).toBe('East Conference');
      expect(slot.assignedElements()[0].tagName.toLowerCase()).toBe('wact-empty-state');
    });
  });

  describe('variant', () => {
    it('should default to bar', async () => {
      el = await create({ label: 'East' });
      expect(el.variant).toBe('bar');
    });

    it('should report subtle when set', async () => {
      el = await create({ label: 'Semifinals', variant: 'subtle' });
      expect(el.variant).toBe('subtle');
    });

    it('should fall back to bar for an unknown value', async () => {
      el = await create({ label: 'East', variant: 'loud' });
      expect(el.variant).toBe('bar');
    });

    it('should keep the label text as written, so it is read as words', async () => {
      el = await create({ label: 'Semifinals', variant: 'subtle' });
      expect(part('label').textContent).toBe('Semifinals');
    });

    it('should set the attribute from the property', async () => {
      el = await create({ label: 'Semifinals' });
      el.variant = 'subtle';
      expect(el.getAttribute('variant')).toBe('subtle');
    });
  });

  describe('whenReady', () => {
    it('should resolve when connected', async () => {
      el = document.createElement('wact-list-group') as WACTListGroup;
      const ready = el.whenReady();
      document.body.appendChild(el);
      await expect(ready).resolves.toBeUndefined();
    });
  });
});

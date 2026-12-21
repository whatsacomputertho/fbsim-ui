import { describe, it, expect } from 'vitest';
import { WACTEmptyState } from '../../components/wact-empty-state.js';
import { WACTButton } from '../../components/wact-button.js';

/** Lets slotchange and MutationObserver callbacks run. */
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('WACTEmptyState', () => {
  let el: WACTEmptyState;

  const part = (id: string): HTMLElement => el.root.getElementById(id) as HTMLElement;
  const create = async (message: string | null, html = ''): Promise<WACTEmptyState> => {
    const e = document.createElement('wact-empty-state') as WACTEmptyState;
    if (message !== null) e.setAttribute('message', message);
    e.innerHTML = html;
    document.body.appendChild(e);
    await e.whenReady();
    await flush();
    return e;
  };
  const action = <T extends Element = WACTButton>(): T =>
    el.querySelector('[slot="action"]') as unknown as T;

  beforeAll(() => {
    if (!customElements.get('wact-button')) customElements.define('wact-button', WACTButton);
    if (!customElements.get('wact-empty-state')) {
      customElements.define('wact-empty-state', WACTEmptyState);
    }
  });

  afterEach(() => {
    el?.remove();
    document.body.innerHTML = '';
  });

  describe('message only', () => {
    beforeEach(async () => {
      el = await create('No teams eliminated yet');
    });

    it('should have the correct tag name and an open shadow root', () => {
      expect(WACTEmptyState.tagName).toBe('wact-empty-state');
      expect(el.root.mode).toBe('open');
    });

    it('should render the message in a paragraph', () => {
      expect(part('message').tagName).toBe('P');
      expect(part('message').textContent).toBe('No teams eliminated yet');
    });

    it('should not be a live region, since the message is static', () => {
      for (const node of [el, part('container'), part('message')]) {
        expect(node.hasAttribute('role')).toBe(false);
        expect(node.hasAttribute('aria-live')).toBe(false);
      }
    });

    it('should hide the action row when nothing is slotted', () => {
      expect(part('action').classList.contains('empty')).toBe(true);
    });

    it('should update the message', () => {
      el.message = 'No teams yet';
      expect(part('message').textContent).toBe('No teams yet');
      expect(el.getAttribute('message')).toBe('No teams yet');
    });

    it('should hide the message line when the message is empty', () => {
      el.removeAttribute('message');
      expect(el.message).toBe('');
      expect(part('message').classList.contains('empty')).toBe(true);
    });

    it('should expose its parts for styling', () => {
      expect(part('container').getAttribute('part')).toBe('container');
      expect(part('message').getAttribute('part')).toBe('message');
      expect(part('action').getAttribute('part')).toBe('action');
    });
  });

  describe('with an action', () => {
    beforeEach(async () => {
      el = await create(
        'No schedule yet',
        '<wact-button slot="action" variant="primary">Generate Schedule</wact-button>',
      );
    });

    it('should project the action into the action slot and show its row', () => {
      const slot = el.root.querySelector('slot[name="action"]') as HTMLSlotElement;
      expect(slot.assignedElements()).toEqual([action()]);
      expect(part('action').classList.contains('empty')).toBe(false);
    });

    it('should not describe an enabled action', () => {
      expect(action().hasAttribute('description')).toBe(false);
    });

    it('should hide the action row again when the action is removed', async () => {
      action().remove();
      await flush();
      expect(part('action').classList.contains('empty')).toBe(true);
    });
  });

  describe('disabled action', () => {
    beforeEach(async () => {
      el = await create(
        'Add at least 4 teams to generate a schedule',
        '<wact-button slot="action" disabled>Generate Schedule</wact-button>',
      );
    });

    it('should describe the disabled action with the message', () => {
      expect(action().getAttribute('description')).toBe(
        'Add at least 4 teams to generate a schedule',
      );
    });

    it('should reach the native button through aria-describedby', () => {
      const button = action().root.getElementById('btn') as HTMLButtonElement;
      const id = button.getAttribute('aria-describedby') as string;
      expect(action().root.getElementById(id)?.textContent).toBe(
        'Add at least 4 teams to generate a schedule',
      );
    });

    it('should keep the description in step with the message', () => {
      el.message = 'Add at least 2 more teams';
      expect(action().getAttribute('description')).toBe('Add at least 2 more teams');
    });

    it('should remove the description when the action is enabled', async () => {
      action().disabled = false;
      await flush();
      expect(action().hasAttribute('description')).toBe(false);
    });

    it('should describe the action again when it is disabled again', async () => {
      action().disabled = false;
      await flush();
      action().disabled = true;
      await flush();
      expect(action().getAttribute('description')).toBe(
        'Add at least 4 teams to generate a schedule',
      );
    });

    it('should remove its description from an action that leaves the slot', async () => {
      const button = action();
      button.removeAttribute('slot');
      await flush();
      expect(button.hasAttribute('description')).toBe(false);
    });

    it('should not describe the action when there is no message', () => {
      el.removeAttribute('message');
      expect(action().hasAttribute('description')).toBe(false);
    });
  });

  describe('descriptions it does not own', () => {
    it('should leave a description the host set', async () => {
      el = await create(
        'Add at least 4 teams to generate a schedule',
        '<wact-button slot="action" disabled description="Host reason">Generate</wact-button>',
      );
      expect(action().getAttribute('description')).toBe('Host reason');
      action().disabled = false;
      await flush();
      expect(action().getAttribute('description')).toBe('Host reason');
    });

    it('should use aria-description on a native element', async () => {
      el = await create('Nothing to export', '<button slot="action" disabled>Export</button>');
      expect(action<HTMLButtonElement>().getAttribute('aria-description')).toBe(
        'Nothing to export',
      );
    });
  });

  describe('whenReady', () => {
    it('should resolve for an element created before connecting', async () => {
      el = document.createElement('wact-empty-state') as WACTEmptyState;
      const ready = el.whenReady();
      document.body.appendChild(el);
      await expect(ready).resolves.toBeUndefined();
    });
  });
});

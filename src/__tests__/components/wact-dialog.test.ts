import { describe, it, expect, vi } from 'vitest';
import { WACTDialog } from '../../components/wact-dialog.js';
import { WACTButton } from '../../components/wact-button.js';

describe('WACTDialog', () => {
  let el: WACTDialog;

  const part = <T extends HTMLElement = HTMLElement>(id: string): T =>
    el.root.getElementById(id) as T;
  const dialog = (): HTMLDialogElement => part<HTMLDialogElement>('dialog');
  const heading = (): HTMLElement => el.root.querySelector('.dialog__heading') as HTMLElement;
  const create = async (attrs: Record<string, string> = {}, html = ''): Promise<WACTDialog> => {
    const d = document.createElement('wact-dialog') as WACTDialog;
    for (const [name, value] of Object.entries({ heading: 'Simulate Week 8?', ...attrs })) {
      d.setAttribute(name, value);
    }
    d.innerHTML = html;
    // Close at once; the animation tests set their own duration.
    d.style.setProperty('--wact-comp-dialog-duration', '0ms');
    document.body.appendChild(d);
    await d.whenReady();
    return d;
  };
  const events = (type: 'dialog-confirm' | 'dialog-cancel'): (() => number) => {
    let count = 0;
    el.addEventListener(type, () => count++);
    return () => count;
  };
  const pressEscape = (): Event => {
    const event = new Event('cancel', { cancelable: true });
    dialog().dispatchEvent(event);
    return event;
  };

  beforeAll(() => {
    if (!customElements.get('wact-button')) customElements.define('wact-button', WACTButton);
    if (!customElements.get('wact-dialog')) customElements.define('wact-dialog', WACTDialog);
  });

  afterEach(() => {
    el?.remove();
    document.body.innerHTML = '';
    vi.useRealTimers();
  });

  describe('structure', () => {
    beforeEach(async () => {
      el = await create(
        { 'confirm-label': 'Simulate' },
        'The 1 remaining game will be simulated.<span slot="detail">Cannot be undone.</span>',
      );
    });

    it('should have the correct tag name and an open shadow root', () => {
      expect(WACTDialog.tagName).toBe('wact-dialog');
      expect(el.root.mode).toBe('open');
    });

    it('should use a native dialog, closed by default', () => {
      expect(dialog().tagName).toBe('DIALOG');
      expect(dialog().open).toBe(false);
      expect(el.open).toBe(false);
    });

    it('should render the heading in an h2 by default', () => {
      expect(heading().tagName).toBe('H2');
      expect(heading().textContent).toBe('Simulate Week 8?');
    });

    it('should change the heading level and keep its id', () => {
      el.headingLevel = 3;
      expect(heading().tagName).toBe('H3');
      expect(heading().id).toBe('heading');
      expect(heading().textContent).toBe('Simulate Week 8?');
    });

    it('should clamp heading-level to 6 and fall back to h2 for a non-number', () => {
      el.setAttribute('heading-level', '9');
      expect(heading().tagName).toBe('H6');
      el.setAttribute('heading-level', 'abc');
      expect(heading().tagName).toBe('H2');
    });

    it('should be named by its heading and described by body and detail', () => {
      expect(dialog().getAttribute('aria-labelledby')).toBe('heading');
      expect(dialog().getAttribute('aria-describedby')).toBe('body detail');
    });

    it('should project the body and the detail into their slots', () => {
      const body = el.root.querySelector('slot:not([name])') as HTMLSlotElement;
      const detail = el.root.querySelector('slot[name="detail"]') as HTMLSlotElement;
      expect(body.assignedNodes().map((n) => n.textContent)).toContain(
        'The 1 remaining game will be simulated.',
      );
      expect(detail.assignedElements()[0].textContent).toBe('Cannot be undone.');
      expect(part('detail').classList.contains('empty')).toBe(false);
    });

    it('should label the buttons, with defaults', async () => {
      expect(part('confirm').textContent).toBe('Simulate');
      expect(part('cancel').textContent).toBe('Cancel');
      el.removeAttribute('confirm-label');
      el.setAttribute('cancel-label', 'Not now');
      expect(part('confirm').textContent).toBe('Confirm');
      expect(part('cancel').textContent).toBe('Not now');
    });

    it('should make Confirm the primary button and Cancel the default one', () => {
      expect(part('confirm').getAttribute('variant')).toBe('primary');
      expect(part('cancel').hasAttribute('variant')).toBe(false);
    });
  });

  describe('detail slot', () => {
    it('should hide the detail line when nothing is slotted', async () => {
      el = await create({}, 'Body only');
      expect(part('detail').classList.contains('empty')).toBe(true);
    });
  });

  describe('opening and closing', () => {
    beforeEach(async () => {
      el = await create({}, 'Body');
    });

    it('should open modally when open is set', () => {
      const spy = vi.spyOn(dialog(), 'showModal');
      el.open = true;
      expect(spy).toHaveBeenCalledTimes(1);
      expect(dialog().open).toBe(true);
    });

    it('should open from show() and close from close()', () => {
      el.show();
      expect(dialog().open).toBe(true);
      el.close();
      expect(el.open).toBe(false);
      expect(dialog().open).toBe(false);
    });

    it('should open if it starts with the open attribute', async () => {
      el.remove();
      el = await create({ open: '' }, 'Body');
      expect(dialog().open).toBe(true);
    });

    it('should move focus to the dialog itself when it opens', () => {
      const spy = vi.spyOn(dialog(), 'focus');
      el.open = true;
      expect(spy).toHaveBeenCalled();
      expect(dialog().getAttribute('tabindex')).toBe('-1');
    });

    it('should return focus to the opener when it closes', () => {
      const opener = document.createElement('button');
      document.body.appendChild(opener);
      opener.focus();
      el.open = true;
      const spy = vi.spyOn(opener, 'focus');
      el.open = false;
      expect(spy).toHaveBeenCalled();
    });

    it('should wait for the close animation before closing the native dialog', () => {
      vi.useFakeTimers();
      el.style.setProperty('--wact-comp-dialog-duration', '200ms');
      el.open = true;
      el.open = false;
      expect(dialog().classList.contains('closing')).toBe(true);
      expect(dialog().open).toBe(true);
      vi.advanceTimersByTime(200);
      expect(dialog().classList.contains('closing')).toBe(false);
      expect(dialog().open).toBe(false);
    });

    it('should cancel a pending close when reopened', () => {
      vi.useFakeTimers();
      el.style.setProperty('--wact-comp-dialog-duration', '200ms');
      el.open = true;
      el.open = false;
      el.open = true;
      vi.advanceTimersByTime(200);
      expect(dialog().open).toBe(true);
      expect(dialog().classList.contains('closing')).toBe(false);
    });
  });

  describe('removed from and put back in the page', () => {
    beforeEach(async () => {
      el = await create({}, 'Body');
    });

    it('does not throw when opened while detached, and opens modally once connected', () => {
      el.remove();
      expect(() => (el.open = true)).not.toThrow();
      expect(dialog().open).toBe(false);
      const spy = vi.spyOn(dialog(), 'showModal');
      document.body.appendChild(el);
      expect(spy).toHaveBeenCalledTimes(1);
      expect(dialog().open).toBe(true);
    });

    it('closes at once when closed while detached', () => {
      el.open = true;
      el.remove();
      el.open = false;
      expect(dialog().open).toBe(false);
      document.body.appendChild(el);
      expect(dialog().open).toBe(false);
    });

    it('finishes a close animation when removed during it', () => {
      vi.useFakeTimers();
      el.style.setProperty('--wact-comp-dialog-duration', '200ms');
      el.open = true;
      el.open = false;
      expect(dialog().classList.contains('closing')).toBe(true);
      el.remove();
      expect(dialog().classList.contains('closing')).toBe(false);
      expect(dialog().open).toBe(false);
      document.body.appendChild(el);
      expect(dialog().open).toBe(false);
    });

    it('stays open, as a modal again, when moved while open', async () => {
      el.open = true;
      const cancels = events('dialog-cancel');
      const other = document.createElement('div');
      document.body.appendChild(other);
      const spy = vi.spyOn(dialog(), 'showModal');
      other.appendChild(el);
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(spy).toHaveBeenCalledTimes(1);
      expect(el.open).toBe(true);
      expect(dialog().open).toBe(true);
      expect(cancels()).toBe(0);
    });
  });

  describe('confirm and cancel', () => {
    beforeEach(async () => {
      el = await create({ open: '' }, 'Body');
    });

    it('should fire dialog-confirm and stay open', () => {
      const confirms = events('dialog-confirm');
      part('confirm').click();
      expect(confirms()).toBe(1);
      expect(el.open).toBe(true);
      expect(dialog().open).toBe(true);
    });

    it('should fire dialog-cancel and close when Cancel is clicked', () => {
      const cancels = events('dialog-cancel');
      part('cancel').click();
      expect(cancels()).toBe(1);
      expect(el.open).toBe(false);
    });

    it('should cancel on Escape through its own path', () => {
      const cancels = events('dialog-cancel');
      const event = pressEscape();
      expect(event.defaultPrevented).toBe(true);
      expect(cancels()).toBe(1);
      expect(el.open).toBe(false);
    });

    it('should treat a close it did not start as a cancel', () => {
      const cancels = events('dialog-cancel');
      dialog().close();
      dialog().dispatchEvent(new Event('close'));
      expect(el.open).toBe(false);
      expect(cancels()).toBe(1);
    });

    it('should not fire dialog-cancel when the host closes it', () => {
      const cancels = events('dialog-cancel');
      el.open = false;
      dialog().dispatchEvent(new Event('close'));
      expect(cancels()).toBe(0);
    });

    it('should fire events that bubble but are not composed', () => {
      const handler = vi.fn();
      document.body.addEventListener('dialog-confirm', handler, { once: true });
      part('confirm').click();
      const event = handler.mock.calls[0][0] as CustomEvent;
      expect(event.bubbles).toBe(true);
      expect(event.composed).toBe(false);
    });

    it('should ignore the buttons while closed', () => {
      el.open = false;
      const confirms = events('dialog-confirm');
      const cancels = events('dialog-cancel');
      part('confirm').click();
      part('cancel').click();
      expect(confirms()).toBe(0);
      expect(cancels()).toBe(0);
    });
  });

  describe('busy', () => {
    beforeEach(async () => {
      el = await create({ open: '', 'confirm-label': 'Simulate' }, 'Body');
      el.busy = true;
    });

    it('should set aria-busy on the dialog', () => {
      expect(dialog().getAttribute('aria-busy')).toBe('true');
    });

    it('should show the spinner on Confirm and disable both buttons', () => {
      const confirm = part<WACTButton>('confirm');
      const spinner = confirm.root.getElementById('btn-spinner') as HTMLElement;
      expect(spinner.classList.contains('hidden')).toBe(false);
      expect(confirm.hasAttribute('disabled')).toBe(true);
      expect(part('cancel').hasAttribute('disabled')).toBe(true);
    });

    it('should ignore Confirm, Cancel and Escape', () => {
      const confirms = events('dialog-confirm');
      const cancels = events('dialog-cancel');
      part('confirm').click();
      part('cancel').click();
      const escape = pressEscape();
      expect(escape.defaultPrevented).toBe(true);
      expect(confirms()).toBe(0);
      expect(cancels()).toBe(0);
      expect(el.open).toBe(true);
    });

    it('should reopen if the browser closes it anyway', () => {
      dialog().close();
      dialog().dispatchEvent(new Event('close'));
      expect(el.open).toBe(true);
      expect(dialog().open).toBe(true);
    });

    it('should restore the buttons when busy is cleared', () => {
      el.busy = false;
      const confirm = part<WACTButton>('confirm');
      const spinner = confirm.root.getElementById('btn-spinner') as HTMLElement;
      expect(dialog().getAttribute('aria-busy')).toBe('false');
      expect(spinner.classList.contains('hidden')).toBe(true);
      expect(confirm.hasAttribute('disabled')).toBe(false);
      expect(part('cancel').hasAttribute('disabled')).toBe(false);
    });

    it('should let the host close it once the work is done', () => {
      el.busy = false;
      el.open = false;
      expect(dialog().open).toBe(false);
    });
  });

  describe('slotted controls', () => {
    it('should keep slotted fields in the light DOM so the host can read them', async () => {
      el = await create({ open: '' }, '<input id="copy" type="checkbox" checked>');
      const field = el.querySelector('#copy') as HTMLInputElement;
      let checkedOnConfirm: boolean | null = null;
      el.addEventListener('dialog-confirm', () => (checkedOnConfirm = field.checked));
      part('confirm').click();
      expect(checkedOnConfirm).toBe(true);
    });
  });

  describe('whenReady', () => {
    it('should resolve for an element created before connecting', async () => {
      el = document.createElement('wact-dialog') as WACTDialog;
      el.style.setProperty('--wact-comp-dialog-duration', '0ms');
      const ready = el.whenReady();
      document.body.appendChild(el);
      await expect(ready).resolves.toBeUndefined();
    });
  });
});

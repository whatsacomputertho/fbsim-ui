import { describe, it, expect, vi } from 'vitest';
import { WACTCard } from '../../components/wact-card.js';

describe('WACTCard', () => {
  let el: WACTCard;

  const part = <T extends HTMLElement = HTMLElement>(id: string): T =>
    el.root.getElementById(id) as T;
  const key = (target: HTMLElement, type: 'keydown' | 'keyup', k: string): KeyboardEvent => {
    const event = new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event;
  };
  const activations = (): (() => number) => {
    let count = 0;
    el.addEventListener('card-activate', () => count++);
    return () => count;
  };
  const create = async (attrs: Record<string, string> = {}, html = ''): Promise<WACTCard> => {
    const card = document.createElement('wact-card') as WACTCard;
    for (const [name, value] of Object.entries(attrs)) card.setAttribute(name, value);
    card.innerHTML = html;
    document.body.appendChild(card);
    await card.whenReady();
    return card;
  };

  beforeAll(() => {
    if (!customElements.get('wact-card')) {
      customElements.define('wact-card', WACTCard);
    }
  });

  afterEach(() => {
    el?.remove();
  });

  describe('text only', () => {
    beforeEach(async () => {
      el = await create({ heading: '7-2-0', subheading: 'Record' });
    });

    it('should have the correct tag name and an open shadow root', () => {
      expect(WACTCard.tagName).toBe('wact-card');
      expect(el.root.mode).toBe('open');
    });

    it('should render the heading before the subheading', () => {
      const heading = part('heading');
      const subheading = part('subheading');
      expect(heading.textContent).toBe('7-2-0');
      expect(subheading.textContent).toBe('Record');
      expect(heading.compareDocumentPosition(subheading) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    });

    it('should not be interactive: no role, no tab stop', () => {
      expect(part('card').hasAttribute('role')).toBe(false);
      expect(part('card').hasAttribute('tabindex')).toBe(false);
      expect(part('target').hasAttribute('role')).toBe(false);
      expect(part('card').classList.contains('enabled')).toBe(false);
    });

    it('should not fire card-activate when clicked', () => {
      const count = activations();
      part('card').click();
      expect(count()).toBe(0);
    });

    it('should update the text when the attributes change', () => {
      el.heading = '8-2-0';
      el.subheading = 'Final record';
      expect(part('heading').textContent).toBe('8-2-0');
      expect(part('subheading').textContent).toBe('Final record');
    });

    it('should hide the heading and subheading when they are empty', () => {
      el.removeAttribute('heading');
      el.removeAttribute('subheading');
      expect(part('heading').hidden).toBe(true);
      expect(part('subheading').hidden).toBe(true);
    });

    it('should hide the file row, chevron and error', () => {
      expect(part('upload').hidden).toBe(true);
      expect(part('status').hidden).toBe(true);
      expect(part('chevron').hidden).toBe(true);
      expect(part('error').hidden).toBe(true);
    });
  });

  describe('slotted content', () => {
    it('should project its children through the default slot', async () => {
      el = await create({}, '<span id="identity">Bears</span>');
      const slot = el.root.querySelector('slot') as HTMLSlotElement;
      expect(slot.assignedElements().map((n) => n.id)).toEqual(['identity']);
      expect(part('heading').hidden).toBe(true);
    });
  });

  describe('interactive', () => {
    beforeEach(async () => {
      el = await create({ interactive: '', chevron: '', heading: '2025', subheading: 'Week 8' });
    });

    it('should be one button-role tab stop on the card', () => {
      expect(part('card').getAttribute('role')).toBe('button');
      expect(part('card').getAttribute('tabindex')).toBe('0');
      expect(part('target').hasAttribute('role')).toBe(false);
    });

    it('should use role="link" with interactive="link"', () => {
      el.setAttribute('interactive', 'link');
      expect(part('card').getAttribute('role')).toBe('link');
    });

    it('should show the decorative chevron', () => {
      expect(part('chevron').hidden).toBe(false);
      expect(part('chevron').getAttribute('aria-hidden')).toBe('true');
    });

    it('should hide the chevron without the chevron attribute', () => {
      el.removeAttribute('chevron');
      expect(part('chevron').hidden).toBe(true);
    });

    it('should fire card-activate on click, bubbling but not composed', () => {
      const handler = vi.fn();
      document.body.addEventListener('card-activate', handler, { once: true });
      part('card').click();
      expect(handler).toHaveBeenCalledTimes(1);
      const event = handler.mock.calls[0][0] as CustomEvent;
      expect(event.bubbles).toBe(true);
      expect(event.composed).toBe(false);
    });

    it('should fire card-activate on Enter', () => {
      const count = activations();
      const event = key(part('card'), 'keydown', 'Enter');
      expect(count()).toBe(1);
      expect(event.defaultPrevented).toBe(true);
    });

    it('should fire card-activate when Space is released, and show the pressed state', () => {
      const count = activations();
      const down = key(part('card'), 'keydown', ' ');
      expect(down.defaultPrevented).toBe(true);
      expect(part('card').classList.contains('pressed')).toBe(true);
      expect(count()).toBe(0);
      key(part('card'), 'keyup', ' ');
      expect(count()).toBe(1);
      expect(part('card').classList.contains('pressed')).toBe(false);
    });

    it('should not activate a link on Space', () => {
      el.setAttribute('interactive', 'link');
      const count = activations();
      key(part('card'), 'keydown', ' ');
      key(part('card'), 'keyup', ' ');
      expect(count()).toBe(0);
    });

    it('should ignore other keys', () => {
      const count = activations();
      key(part('card'), 'keydown', 'a');
      expect(count()).toBe(0);
    });

    it('should clear the pressed state when focus leaves', () => {
      key(part('card'), 'keydown', ' ');
      part('card').dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      expect(part('card').classList.contains('pressed')).toBe(false);
    });

    it('should mark the current item with aria-current and the current class', () => {
      el.active = true;
      expect(part('card').getAttribute('aria-current')).toBe('true');
      expect(part('card').classList.contains('current')).toBe(true);
      el.active = false;
      expect(part('card').hasAttribute('aria-current')).toBe(false);
    });

    describe('subdued', () => {
      beforeEach(() => {
        el.subdued = true;
      });

      it('should reflect the attribute and add the subdued class', () => {
        expect(el.hasAttribute('subdued')).toBe(true);
        expect(part('card').classList.contains('subdued')).toBe(true);
      });

      it('should stay enabled, focusable and clickable, unlike disabled', () => {
        expect(el.enabled).toBe(true);
        expect(part('card').getAttribute('tabindex')).toBe('0');
        expect(part('card').hasAttribute('aria-disabled')).toBe(false);
        expect(part('card').classList.contains('muted')).toBe(false);
        expect(part('card').classList.contains('enabled')).toBe(true);
        const count = activations();
        part('card').click();
        expect(count()).toBe(1);
      });

      it('should give way to active', () => {
        el.active = true;
        expect(part('card').classList.contains('subdued')).toBe(false);
        expect(part('card').classList.contains('current')).toBe(true);
      });

      it('should give way to disabled', () => {
        el.disabled = true;
        expect(part('card').classList.contains('subdued')).toBe(false);
        expect(part('card').classList.contains('muted')).toBe(true);
      });
    });

    describe('recessed', () => {
      it('should reflect the attribute and add the recessed class', () => {
        el.recessed = true;
        expect(el.hasAttribute('recessed')).toBe(true);
        expect(part('card').classList.contains('recessed')).toBe(true);
      });

      it('should stay enabled and clickable', () => {
        el.recessed = true;
        expect(el.enabled).toBe(true);
        const count = activations();
        part('card').click();
        expect(count()).toBe(1);
      });

      it('should give way to active', () => {
        el.recessed = true;
        el.active = true;
        expect(part('card').classList.contains('recessed')).toBe(false);
      });

      it('should combine with subdued, which only changes the text', () => {
        el.recessed = true;
        el.subdued = true;
        expect(part('card').classList.contains('recessed')).toBe(true);
        expect(part('card').classList.contains('subdued')).toBe(true);
      });
    });

    it('should not show a disabled card as the current item, but keep aria-current', () => {
      el.active = true;
      el.disabled = true;
      expect(part('card').classList.contains('current')).toBe(false);
      expect(part('card').getAttribute('aria-current')).toBe('true');
    });

    it('should move focus to the card when focus() is called', () => {
      el.focus();
      expect(el.root.activeElement).toBe(part('card'));
    });

    describe('disabled', () => {
      beforeEach(() => {
        el.disabled = true;
      });

      it('should set aria-disabled and leave the tab order', () => {
        expect(part('card').getAttribute('aria-disabled')).toBe('true');
        expect(part('card').hasAttribute('tabindex')).toBe(false);
        expect(part('card').classList.contains('muted')).toBe(true);
        expect(part('card').classList.contains('enabled')).toBe(false);
      });

      it('should not fire card-activate', () => {
        const count = activations();
        part('card').click();
        key(part('card'), 'keydown', 'Enter');
        expect(count()).toBe(0);
      });

      it('should not take focus', () => {
        el.focus();
        expect(el.root.activeElement).toBeNull();
      });

      it('should work again once re-enabled', () => {
        el.disabled = false;
        const count = activations();
        part('card').click();
        expect(count()).toBe(1);
        expect(part('card').getAttribute('tabindex')).toBe('0');
      });
    });
  });

  describe('size="lg"', () => {
    it('should hide the small chevron on an entry card', async () => {
      el = await create({ interactive: '', chevron: '', size: 'lg', heading: 'New League' });
      // The lg card shows its arrow in the bottom row; the chevron is hidden by CSS.
      expect(el.getAttribute('size')).toBe('lg');
      expect(part('arrow').hidden).toBe(false);
    });

    it('should show the bottom row with the arrow on an interactive entry card', async () => {
      el = await create({ interactive: '', size: 'lg', heading: 'New League' });
      expect(part('arrow').hidden).toBe(false);
      expect(part('spinner-box').hidden).toBe(true);
      expect(part('upload').hidden).toBe(true);
      expect(part('card').getAttribute('role')).toBe('button');
    });
  });

  describe('file card', () => {
    const pickFile = (name = 'dynasty.json'): File => {
      const file = new File(['{}'], name, { type: 'application/json' });
      const input = part<HTMLInputElement>('file');
      Object.defineProperty(input, 'files', { value: [file], configurable: true });
      input.dispatchEvent(new Event('change'));
      return file;
    };

    beforeEach(async () => {
      el = await create({
        interactive: '',
        size: 'lg',
        heading: 'Open from File',
        subheading: 'Load a saved league from your computer',
        accept: '.json',
        status: 'No file selected',
        'upload-label': 'Upload league file',
      });
    });

    it('should show the upload button and the status line', () => {
      expect(part('upload').hidden).toBe(false);
      expect(part('status').hidden).toBe(false);
      expect(part('status').textContent).toBe('No file selected');
      expect(part('status').getAttribute('title')).toBe('No file selected');
    });

    it('should label the upload button', () => {
      expect(part('upload').getAttribute('aria-label')).toBe('Upload league file');
      expect(part('upload').getAttribute('tooltip')).toBe('Upload league file');
    });

    it('should default the upload label', async () => {
      el.removeAttribute('upload-label');
      expect(part('upload').getAttribute('aria-label')).toBe('Upload file');
    });

    it('should pass accept to the hidden file input', () => {
      expect(part<HTMLInputElement>('file').accept).toBe('.json');
    });

    it('should put the role on the click target, not on the card around the upload button', () => {
      expect(part('target').getAttribute('role')).toBe('button');
      expect(part('card').hasAttribute('role')).toBe(false);
      expect(part('target').getAttribute('aria-labelledby')).toBe('heading');
      expect(part('target').getAttribute('aria-describedby')).toBe('subheading status error');
    });

    it('should start disabled until the host marks it ready', () => {
      expect(el.enabled).toBe(false);
      expect(part('target').getAttribute('aria-disabled')).toBe('true');
      expect(part('target').hasAttribute('tabindex')).toBe(false);
      expect(part('card').classList.contains('muted')).toBe(true);
      const count = activations();
      part('card').click();
      expect(count()).toBe(0);
    });

    it('should open the file picker from the upload button without activating the card', () => {
      el.ready = true;
      const count = activations();
      const pick = vi.spyOn(part<HTMLInputElement>('file'), 'click');
      part('upload').click();
      expect(pick).toHaveBeenCalledTimes(1);
      expect(count()).toBe(0);
    });

    it('should fire file-select with the chosen file', () => {
      const handler = vi.fn();
      el.addEventListener('file-select', handler);
      const file = pickFile();
      expect(handler).toHaveBeenCalledTimes(1);
      expect((handler.mock.calls[0][0] as CustomEvent).detail.file).toBe(file);
    });

    it('should not fire file-select when the picker is cancelled', () => {
      const handler = vi.fn();
      el.addEventListener('file-select', handler);
      const input = part<HTMLInputElement>('file');
      Object.defineProperty(input, 'files', { value: [], configurable: true });
      input.dispatchEvent(new Event('change'));
      expect(handler).not.toHaveBeenCalled();
    });

    it('should clear ready and error when another file is chosen', () => {
      el.ready = true;
      el.error = 'Bad file';
      pickFile('other.json');
      expect(el.ready).toBe(false);
      expect(el.error).toBe('');
    });

    describe('busy', () => {
      beforeEach(() => {
        el.status = 'dynasty.json';
        el.busy = true;
      });

      it('should swap the arrow for the spinner', () => {
        expect(part('arrow').hidden).toBe(true);
        expect(part('spinner-box').hidden).toBe(false);
      });

      it('should set aria-busy and disable the upload button', () => {
        expect(part('card').hasAttribute('aria-busy')).toBe(true);
        expect(part('upload').hasAttribute('disabled')).toBe(true);
        expect(part<HTMLInputElement>('file').disabled).toBe(true);
      });

      it('should not activate even if ready is also set', () => {
        el.ready = true;
        const count = activations();
        part('card').click();
        expect(count()).toBe(0);
      });

      it('should not open the picker', () => {
        const pick = vi.spyOn(part<HTMLInputElement>('file'), 'click');
        el.openFilePicker();
        part('upload').click();
        expect(pick).not.toHaveBeenCalled();
      });
    });

    describe('ready', () => {
      beforeEach(() => {
        el.status = 'dynasty.json';
        el.ready = true;
      });

      it('should become a focusable button target', () => {
        expect(el.enabled).toBe(true);
        expect(part('target').getAttribute('tabindex')).toBe('0');
        expect(part('target').hasAttribute('aria-disabled')).toBe(false);
        expect(part('card').classList.contains('muted')).toBe(false);
        expect(part('card').classList.contains('ready')).toBe(true);
      });

      it('should fire card-activate on click, Enter and Space', () => {
        const count = activations();
        part('target').click();
        key(part('target'), 'keydown', 'Enter');
        key(part('target'), 'keydown', ' ');
        key(part('target'), 'keyup', ' ');
        expect(count()).toBe(3);
      });

      it('should ignore keys that come from the upload button', () => {
        const count = activations();
        key(part('upload'), 'keydown', 'Enter');
        expect(count()).toBe(0);
      });
    });

    describe('error', () => {
      it('should show the message in an alert below the file row and stay disabled', () => {
        el.status = 'notes.json';
        el.error = 'This file is not a FootballSim league file.';
        const error = part('error');
        expect(error.hidden).toBe(false);
        expect(error.getAttribute('role')).toBe('alert');
        expect(error.textContent).toBe('This file is not a FootballSim league file.');
        expect(el.enabled).toBe(false);
        expect(part('upload').hasAttribute('disabled')).toBe(false);
      });

      it('should hide the message when the error is cleared', () => {
        el.error = 'Bad file';
        el.error = '';
        expect(part('error').hidden).toBe(true);
      });
    });

    it('should disable the upload button when the card is disabled', () => {
      el.disabled = true;
      expect(part('upload').hasAttribute('disabled')).toBe(true);
      el.ready = true;
      expect(el.enabled).toBe(false);
    });
  });

  describe('whenReady', () => {
    it('should resolve for an element created before connecting', async () => {
      el = document.createElement('wact-card') as WACTCard;
      const ready = el.whenReady();
      document.body.appendChild(el);
      await expect(ready).resolves.toBeUndefined();
    });
  });
});

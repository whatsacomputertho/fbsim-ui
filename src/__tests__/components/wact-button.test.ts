import { describe, it, expect } from 'vitest';
import { WACTButton } from '../../components/wact-button.js';

describe('WACTButton', () => {
  let el: WACTButton;

  const btn = (): HTMLButtonElement => el.root.getElementById('btn') as HTMLButtonElement;
  const description = (): HTMLElement => el.root.getElementById('btn-description') as HTMLElement;

  beforeAll(() => {
    if (!customElements.get('wact-button')) customElements.define('wact-button', WACTButton);
  });

  beforeEach(async () => {
    el = document.createElement('wact-button') as WACTButton;
    el.textContent = 'Generate Schedule';
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    el.remove();
  });

  it('should mirror disabled onto the native button', () => {
    el.disabled = true;
    expect(btn().disabled).toBe(true);
    el.disabled = false;
    expect(btn().disabled).toBe(false);
  });

  describe('popup state', () => {
    it('should mirror aria-haspopup and aria-expanded onto the native button', () => {
      el.setAttribute('aria-haspopup', 'menu');
      el.setAttribute('aria-expanded', 'true');
      expect(btn().getAttribute('aria-haspopup')).toBe('menu');
      expect(btn().getAttribute('aria-expanded')).toBe('true');
      el.removeAttribute('aria-expanded');
      expect(btn().hasAttribute('aria-expanded')).toBe(false);
    });

    it('should mirror attributes set before it connected', async () => {
      el.remove();
      el = document.createElement('wact-button') as WACTButton;
      el.setAttribute('aria-expanded', 'false');
      document.body.appendChild(el);
      await el.whenReady();
      expect(btn().getAttribute('aria-expanded')).toBe('false');
    });

    it('should focus the native button from focus()', () => {
      el.focus();
      expect(document.activeElement === btn() || document.activeElement === el).toBe(true);
    });
  });

  describe('description', () => {
    it('should have no description by default', () => {
      expect(el.description).toBe('');
      expect(btn().hasAttribute('aria-describedby')).toBe(false);
      expect(description().textContent).toBe('');
    });

    it('should describe the native button with a visually hidden text', () => {
      el.description = 'Add at least 4 teams to generate a schedule';
      expect(btn().getAttribute('aria-describedby')).toBe('btn-description');
      expect(description().textContent).toBe('Add at least 4 teams to generate a schedule');
      expect(description().classList.contains('visually-hidden')).toBe(true);
    });

    it('should keep the description out of the button label', () => {
      el.description = 'Reason';
      expect(btn().contains(description())).toBe(false);
    });

    it('should remove the description', () => {
      el.description = 'Reason';
      el.description = '';
      expect(el.hasAttribute('description')).toBe(false);
      expect(btn().hasAttribute('aria-describedby')).toBe(false);
      expect(description().textContent).toBe('');
    });

    it('should apply a description set before connecting', async () => {
      el.remove();
      el = document.createElement('wact-button') as WACTButton;
      el.setAttribute('description', 'Reason');
      document.body.appendChild(el);
      await el.whenReady();
      expect(btn().getAttribute('aria-describedby')).toBe('btn-description');
    });
  });
});

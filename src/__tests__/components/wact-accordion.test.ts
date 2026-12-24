import { describe, it, expect } from 'vitest';
import { WACTAccordion } from '../../components/wact-accordion.js';

describe('WACTAccordion', () => {
  let el: WACTAccordion;

  const header = (): HTMLButtonElement => el.root.getElementById('header') as HTMLButtonElement;
  const region = (): HTMLDivElement => el.root.getElementById('region') as HTMLDivElement;
  const heading = (): HTMLElement => el.root.querySelector('.accordion__heading') as HTMLElement;

  beforeEach(async () => {
    if (!customElements.get('wact-accordion')) {
      customElements.define('wact-accordion', WACTAccordion);
    }
    el = document.createElement('wact-accordion') as WACTAccordion;
    el.setAttribute('label', 'Offense');
    el.innerHTML = '<input id="slotted" type="number" value="50">';
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    el.remove();
  });

  describe('structure', () => {
    it('should have the correct tag name', () => {
      expect(WACTAccordion.tagName).toBe('wact-accordion');
    });

    it('should create an open shadow root', () => {
      expect(el.root).toBeDefined();
      expect(el.root.mode).toBe('open');
    });

    it('should render the label in the header button', () => {
      expect(el.root.getElementById('label')?.textContent).toBe('Offense');
    });

    it('should update the label when the attribute changes', () => {
      el.label = 'Defense';
      expect(el.root.getElementById('label')?.textContent).toBe('Defense');
      expect(el.getAttribute('label')).toBe('Defense');
    });

    it('should project light DOM content through the default slot', () => {
      const slot = el.root.querySelector('slot') as HTMLSlotElement;
      const assigned = slot.assignedElements();
      expect(assigned).toHaveLength(1);
      expect(assigned[0].id).toBe('slotted');
    });

    it('should mark the chevron as decorative', () => {
      expect(el.root.getElementById('chevron')?.getAttribute('aria-hidden')).toBe('true');
    });
  });

  describe('accessibility', () => {
    it('should use a native button of type button for the header', () => {
      expect(header().tagName).toBe('BUTTON');
      expect(header().getAttribute('type')).toBe('button');
    });

    it('should point aria-controls at the region', () => {
      expect(header().getAttribute('aria-controls')).toBe('region');
      expect(region().getAttribute('role')).toBe('region');
    });

    it('should label the region by the header', () => {
      expect(region().getAttribute('aria-labelledby')).toBe('header');
    });

    it('should place the header inside an h3 by default', () => {
      expect(heading().tagName).toBe('H3');
      expect(heading().contains(header())).toBe(true);
    });

    it('should change the heading tag with heading-level', () => {
      el.setAttribute('heading-level', '2');
      expect(heading().tagName).toBe('H2');
      expect(heading().contains(header())).toBe(true);
      expect(el.headingLevel).toBe(2);
    });

    it('should keep the header listener after the heading tag changes', () => {
      el.headingLevel = 4;
      header().click();
      expect(el.open).toBe(true);
    });

    it.each([
      ['abc', 3],
      ['', 3],
      ['0', 1],
      ['7', 6],
      ['2.4', 2],
    ])('should read heading-level="%s" as h%i (rounded, clamped to 1–6)', (value, level) => {
      el.setAttribute('heading-level', value);
      expect(el.headingLevel).toBe(level);
      expect(heading().tagName).toBe(`H${level}`);
    });

    it('should honour heading-level set before connecting', async () => {
      const other = document.createElement('wact-accordion') as WACTAccordion;
      other.setAttribute('heading-level', '5');
      document.body.appendChild(other);
      await other.whenReady();
      expect(other.root.querySelector('.accordion__heading')?.tagName).toBe('H5');
      other.remove();
    });
  });

  describe('open state', () => {
    it('should be closed by default', () => {
      expect(el.open).toBe(false);
      expect(header().getAttribute('aria-expanded')).toBe('false');
    });

    it('should reflect the open property to the attribute and aria-expanded', () => {
      el.open = true;
      expect(el.hasAttribute('open')).toBe(true);
      expect(header().getAttribute('aria-expanded')).toBe('true');
      el.open = false;
      expect(el.hasAttribute('open')).toBe(false);
      expect(header().getAttribute('aria-expanded')).toBe('false');
    });

    it('should start open when the open attribute is present', async () => {
      const other = document.createElement('wact-accordion') as WACTAccordion;
      other.setAttribute('open', '');
      document.body.appendChild(other);
      await other.whenReady();
      const button = other.root.getElementById('header') as HTMLButtonElement;
      expect(button.getAttribute('aria-expanded')).toBe('true');
      other.remove();
    });

    it('should toggle when the header is clicked', () => {
      header().click();
      expect(el.open).toBe(true);
      header().click();
      expect(el.open).toBe(false);
    });

    it('should toggle from code with toggle() and accept a forced value', () => {
      el.toggle();
      expect(el.open).toBe(true);
      el.toggle(true);
      expect(el.open).toBe(true);
      el.toggle(false);
      expect(el.open).toBe(false);
    });
  });

  describe('accordion-toggle event', () => {
    it('should fire with the new open state when the user toggles', () => {
      const details: boolean[] = [];
      el.addEventListener('accordion-toggle', (e) => {
        details.push((e as CustomEvent<{ open: boolean }>).detail.open);
      });
      header().click();
      header().click();
      expect(details).toEqual([true, false]);
    });

    it('should bubble but not cross shadow boundaries', () => {
      let event: CustomEvent | null = null;
      document.body.addEventListener(
        'accordion-toggle',
        (e) => {
          event = e as CustomEvent;
        },
        { once: true },
      );
      header().click();
      expect(event).not.toBeNull();
      expect(event!.bubbles).toBe(true);
      expect(event!.composed).toBe(false);
    });

    it('should not fire when open is set from code', () => {
      let fired = false;
      el.addEventListener('accordion-toggle', () => (fired = true));
      el.open = true;
      el.toggle();
      expect(fired).toBe(false);
    });
  });

  describe('disabled', () => {
    it('should disable the header button', () => {
      el.disabled = true;
      expect(header().disabled).toBe(true);
      expect(el.hasAttribute('disabled')).toBe(true);
    });

    it('should not toggle or fire when disabled', () => {
      let fired = false;
      el.addEventListener('accordion-toggle', () => (fired = true));
      el.disabled = true;
      header().click();
      expect(el.open).toBe(false);
      expect(fired).toBe(false);
    });

    it('should keep its content state when disabled', () => {
      el.open = true;
      el.disabled = true;
      header().click();
      expect(el.open).toBe(true);
    });

    it('should re-enable the header when disabled is removed', () => {
      el.disabled = true;
      el.disabled = false;
      expect(header().disabled).toBe(false);
      header().click();
      expect(el.open).toBe(true);
    });
  });

  describe('independence', () => {
    it('should not close sibling accordions when one opens', async () => {
      const other = document.createElement('wact-accordion') as WACTAccordion;
      other.setAttribute('open', '');
      document.body.appendChild(other);
      await other.whenReady();
      header().click();
      expect(el.open).toBe(true);
      expect(other.open).toBe(true);
      other.remove();
    });
  });

  describe('whenReady', () => {
    it('should resolve for an element created before connecting', async () => {
      const other = document.createElement('wact-accordion') as WACTAccordion;
      const ready = other.whenReady();
      document.body.appendChild(other);
      await expect(ready).resolves.toBeUndefined();
      other.remove();
    });
  });
});

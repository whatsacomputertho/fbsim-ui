import { describe, it, expect, vi } from 'vitest';
import {
  WACTNumberField,
  type NumberFieldChangeDetail,
} from '../../components/wact-number-field.js';

describe('WACTNumberField', () => {
  let el: WACTNumberField;

  const part = <T extends HTMLElement = HTMLElement>(id: string): T =>
    el.root.getElementById(id) as T;
  const input = (): HTMLInputElement => part<HTMLInputElement>('input');
  const create = async (attrs: Record<string, string> = {}): Promise<WACTNumberField> => {
    const f = document.createElement('wact-number-field') as WACTNumberField;
    for (const [name, value] of Object.entries(attrs)) f.setAttribute(name, value);
    document.body.appendChild(f);
    await f.whenReady();
    return f;
  };
  const type = (text: string): void => {
    input().value = text;
    input().dispatchEvent(new Event('input', { bubbles: true }));
  };
  const key = (k: string): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
    input().dispatchEvent(event);
    return event;
  };
  const blur = (): void => {
    input().dispatchEvent(new Event('blur'));
  };
  const changes = (): NumberFieldChangeDetail[] => {
    const details: NumberFieldChangeDetail[] = [];
    el.addEventListener('field-change', (e) =>
      details.push((e as CustomEvent<NumberFieldChangeDetail>).detail),
    );
    return details;
  };

  beforeAll(() => {
    if (!customElements.get('wact-number-field')) {
      customElements.define('wact-number-field', WACTNumberField);
    }
  });

  afterEach(() => {
    el?.remove();
    document.body.innerHTML = '';
  });

  describe('structure', () => {
    beforeEach(async () => {
      el = await create({
        name: 'weeks',
        label: 'Weeks (3-9 for 4 teams)',
        min: '3',
        max: '9',
        value: '9',
      });
    });

    it('should have the correct tag name and an open shadow root', () => {
      expect(WACTNumberField.tagName).toBe('wact-number-field');
      expect(WACTNumberField.formAssociated).toBe(true);
      expect(el.root.mode).toBe('open');
    });

    it('should delegate focus to the input', async () => {
      const spy = vi.spyOn(Element.prototype, 'attachShadow');
      document.createElement('wact-number-field');
      expect(spy).toHaveBeenCalledWith({ mode: 'open', delegatesFocus: true });
      spy.mockRestore();
    });

    it('should name the input with a native label', () => {
      const label = part<HTMLLabelElement>('label');
      expect(label.tagName).toBe('LABEL');
      expect(label.htmlFor).toBe('input');
      expect(label.textContent).toBe('Weeks (3-9 for 4 teams)');
    });

    it('should be a spinbutton text input with a numeric keyboard', () => {
      expect(input().type).toBe('text');
      expect(input().getAttribute('role')).toBe('spinbutton');
      expect(input().inputMode).toBe('numeric');
    });

    it('should show the value and expose the range to assistive technology', () => {
      expect(input().value).toBe('9');
      expect(el.value).toBe(9);
      expect(input().getAttribute('aria-valuenow')).toBe('9');
      expect(input().getAttribute('aria-valuemin')).toBe('3');
      expect(input().getAttribute('aria-valuemax')).toBe('9');
    });

    it('should drop aria-valuemin and -valuemax when the range is removed', () => {
      el.removeAttribute('min');
      el.removeAttribute('max');
      expect(input().hasAttribute('aria-valuemin')).toBe(false);
      expect(input().hasAttribute('aria-valuemax')).toBe(false);
    });

    it('should describe the input with the hint, help and error', () => {
      expect(input().getAttribute('aria-describedby')).toBe('hint help error');
    });

    it('should hide the hint, help and error when they are not set', () => {
      expect(part('hint').hidden).toBe(true);
      expect(part('help').hidden).toBe(true);
      expect(part('error').hidden).toBe(true);
    });
  });

  describe('hint and help', () => {
    beforeEach(async () => {
      el = await create({ label: 'Playoff Teams', hint: 'per conference', min: '1', max: '4' });
    });

    it('should show the hint in the label row', () => {
      expect(part('hint').hidden).toBe(false);
      expect(part('hint').textContent).toBe('per conference');
      expect(part('label-row').contains(part('hint'))).toBe(true);
    });

    it('should show and remove the help text', () => {
      el.help = 'Teams are seeded by record.';
      expect(part('help').hidden).toBe(false);
      expect(part('help').textContent).toBe('Teams are seeded by record.');
      el.help = '';
      expect(part('help').hidden).toBe(true);
    });

    it('should start empty with a null value', () => {
      expect(input().value).toBe('');
      expect(el.value).toBeNull();
      expect(input().hasAttribute('aria-valuenow')).toBe(false);
    });
  });

  describe('value', () => {
    beforeEach(async () => {
      el = await create({ name: 'teams', label: 'Playoff Teams', min: '1', max: '4' });
    });

    it('should set the value from code without firing field-change', () => {
      const events = changes();
      el.value = 3;
      expect(input().value).toBe('3');
      expect(el.getAttribute('value')).toBe('3');
      el.value = null;
      expect(input().value).toBe('');
      expect(el.hasAttribute('value')).toBe(false);
      expect(events).toHaveLength(0);
    });

    it('should update the value and fire field-change as the user types', () => {
      const events = changes();
      type('2');
      expect(el.value).toBe(2);
      expect(events).toEqual([{ name: 'teams', value: 2 }]);
    });

    it('should report null while the text is not a number, and keep the text', () => {
      const events = changes();
      type('-');
      expect(el.value).toBeNull();
      expect(input().value).toBe('-');
      expect(events).toEqual([{ name: 'teams', value: null }]);
    });

    it('should fire field-change events that bubble but are not composed', () => {
      const handler = vi.fn();
      document.body.addEventListener('field-change', handler, { once: true });
      type('2');
      const event = handler.mock.calls[0][0] as CustomEvent;
      expect(event.bubbles).toBe(true);
      expect(event.composed).toBe(false);
    });
  });

  describe('keyboard stepping', () => {
    beforeEach(async () => {
      el = await create({ name: 'weeks', label: 'Weeks', min: '3', max: '9', value: '5' });
    });

    it('should step up and down by 1 by default', () => {
      const events = changes();
      expect(key('ArrowUp').defaultPrevented).toBe(true);
      expect(el.value).toBe(6);
      key('ArrowDown');
      key('ArrowDown');
      expect(el.value).toBe(4);
      expect(events.map((e) => e.value)).toEqual([6, 5, 4]);
    });

    it('should step by the step attribute', () => {
      el.step = 2;
      key('ArrowUp');
      expect(el.value).toBe(7);
    });

    it('should clamp to the range and fire nothing at the edge', () => {
      el.value = 9;
      const events = changes();
      key('ArrowUp');
      expect(el.value).toBe(9);
      expect(events).toHaveLength(0);
    });

    it('should move ten steps on PageUp and PageDown, clamped', () => {
      key('PageDown');
      expect(el.value).toBe(3);
      key('PageUp');
      expect(el.value).toBe(9);
    });

    it('should go to min on Home and max on End', () => {
      key('End');
      expect(el.value).toBe(9);
      key('Home');
      expect(el.value).toBe(3);
    });

    it('should leave Home and End to the caret when there is no bound', async () => {
      el.remove();
      el = await create({ label: 'Seed', value: '5' });
      expect(key('Home').defaultPrevented).toBe(false);
      expect(key('End').defaultPrevented).toBe(false);
    });

    it('should start from min when the field is empty', () => {
      el.value = null;
      key('ArrowUp');
      expect(el.value).toBe(3);
    });

    it('should avoid floating-point noise with a fractional step', async () => {
      el.remove();
      el = await create({ label: 'Ratio', min: '0', max: '1', step: '0.1', value: '0.2' });
      key('ArrowUp');
      expect(el.value).toBe(0.3);
      expect(input().inputMode).toBe('decimal');
    });

    it('should ignore other keys', () => {
      expect(key('a').defaultPrevented).toBe(false);
      expect(el.value).toBe(5);
    });
  });

  describe('validation', () => {
    beforeEach(async () => {
      el = await create({ name: 'weeks', label: 'Weeks', min: '3', max: '9', value: '9' });
    });

    it('should not check the rules on blur before the user changes the value', () => {
      el.value = 16;
      blur();
      expect(el.error).toBe('');
    });

    it('should check min and max on blur and keep the value', () => {
      type('16');
      expect(el.error).toBe('');
      blur();
      expect(el.error).toBe('Must be between 3 and 9');
      expect(input().value).toBe('16');
      expect(part('error').hidden).toBe(false);
      expect(input().getAttribute('aria-invalid')).toBe('true');
    });

    it('should update a shown error as the user types and clear it when valid', () => {
      type('16');
      blur();
      type('1');
      expect(el.error).toBe('Must be between 3 and 9');
      type('7');
      expect(el.error).toBe('');
      expect(part('error').hidden).toBe(true);
      expect(input().hasAttribute('aria-invalid')).toBe(false);
    });

    it('should word one-sided ranges', () => {
      el.removeAttribute('max');
      type('1');
      expect(el.validationMessage).toBe('Must be at least 3');
      el.removeAttribute('min');
      el.max = 9;
      type('10');
      expect(el.validationMessage).toBe('Must be at most 9');
    });

    it('should reject text that is not a number', () => {
      type('abc');
      blur();
      expect(el.error).toBe('Enter a number.');
    });

    it('should require whole numbers with the default step', () => {
      type('4.5');
      expect(el.validationMessage).toBe('Must be a whole number');
    });

    it('should check the step from min', () => {
      el.step = 2;
      type('6');
      expect(el.validationMessage).toBe('Must be in steps of 2 from 3');
      type('7');
      expect(el.validationMessage).toBe('');
    });

    it('should write the required message from the label', () => {
      el.required = true;
      type('');
      blur();
      expect(el.error).toBe('Enter a value for "Weeks".');
    });

    it('should allow an empty value when not required', () => {
      type('');
      expect(el.checkValidity()).toBe(true);
    });

    it('should run the validator after the built-in rules', () => {
      el.validator = (value: number | null): string | null =>
        value === 4 ? 'Four weeks is not allowed' : null;
      type('4');
      expect(el.validationMessage).toBe('Four weeks is not allowed');
      type('20');
      expect(el.validationMessage).toBe('Must be between 3 and 9');
    });

    it('should show the message from reportValidity()', () => {
      el.value = 2;
      expect(el.reportValidity()).toBe(false);
      expect(part('error').textContent).toBe('Must be between 3 and 9');
      el.value = 5;
      expect(el.reportValidity()).toBe(true);
      expect(part('error').hidden).toBe(true);
    });

    it('should show an error the host sets', () => {
      el.error = 'Too many weeks for this schedule';
      expect(part('error').textContent).toBe('Too many weeks for this schedule');
      expect(input().getAttribute('aria-invalid')).toBe('true');
    });
  });

  describe('disabled and readonly', () => {
    beforeEach(async () => {
      el = await create({ label: 'Playoff Teams', min: '1', max: '4', value: '2' });
    });

    it('should disable the input', () => {
      el.disabled = true;
      expect(input().disabled).toBe(true);
      const events = changes();
      key('ArrowUp');
      expect(el.value).toBe(2);
      expect(events).toHaveLength(0);
    });

    it('should make the input read-only but keep it focusable', () => {
      el.readOnly = true;
      expect(input().readOnly).toBe(true);
      expect(input().disabled).toBe(false);
      expect(input().getAttribute('aria-readonly')).toBe('true');
      key('ArrowUp');
      expect(el.value).toBe(2);
    });

    it('should mirror required onto the input', () => {
      el.required = true;
      expect(input().required).toBe(true);
    });

    it('should follow a disabled fieldset', () => {
      el.formDisabledCallback(true);
      expect(input().disabled).toBe(true);
      el.formDisabledCallback(false);
      expect(input().disabled).toBe(false);
    });
  });

  describe('form callbacks', () => {
    it('should reset to the starting value and clear the error', async () => {
      el = await create({ label: 'Weeks', min: '3', max: '9', value: '9' });
      type('16');
      blur();
      el.formResetCallback();
      expect(el.value).toBe(9);
      expect(input().value).toBe('9');
      expect(el.error).toBe('');
    });

    it('should restore a saved value', async () => {
      el = await create({ label: 'Weeks' });
      el.formStateRestoreCallback('6');
      expect(el.value).toBe(6);
      el.formStateRestoreCallback(null);
      expect(el.value).toBeNull();
    });
  });

  describe('stepBy', () => {
    it('should step from code without firing field-change', async () => {
      el = await create({ label: 'Weeks', min: '3', max: '9', value: '5' });
      const events = changes();
      el.stepBy(2);
      expect(el.value).toBe(7);
      el.stepBy(10);
      expect(el.value).toBe(9);
      expect(events).toHaveLength(0);
    });
  });

  describe('whenReady', () => {
    it('should resolve for an element created before connecting', async () => {
      el = document.createElement('wact-number-field') as WACTNumberField;
      const ready = el.whenReady();
      document.body.appendChild(el);
      await expect(ready).resolves.toBeUndefined();
    });
  });
});

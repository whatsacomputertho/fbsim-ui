import { describe, it, expect, vi } from 'vitest';
import { WACTFormField, type FormFieldChangeDetail } from '../../components/wact-form-field.js';

describe('WACTFormField', () => {
  let el: WACTFormField;

  const part = <T extends HTMLElement = HTMLElement>(id: string): T =>
    el.root.getElementById(id) as T;
  const input = (): HTMLInputElement => part<HTMLInputElement>('input');
  const create = async (attrs: Record<string, string> = {}): Promise<WACTFormField> => {
    const f = document.createElement('wact-form-field') as WACTFormField;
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
  const changes = (): FormFieldChangeDetail[] => {
    const details: FormFieldChangeDetail[] = [];
    el.addEventListener('field-change', (e) =>
      details.push((e as CustomEvent<FormFieldChangeDetail>).detail),
    );
    return details;
  };

  beforeAll(() => {
    if (!customElements.get('wact-form-field')) {
      customElements.define('wact-form-field', WACTFormField);
    }
  });

  afterEach(() => {
    el?.remove();
    document.body.innerHTML = '';
  });

  describe('type="text" and "url"', () => {
    describe('structure', () => {
      beforeEach(async () => {
        el = await create({
          name: 'name',
          label: 'Conference Name',
          placeholder: 'e.g., East Conference',
        });
      });

      it('should have the correct tag name and an open shadow root', () => {
        expect(WACTFormField.tagName).toBe('wact-form-field');
        expect(WACTFormField.formAssociated).toBe(true);
        expect(el.root.mode).toBe('open');
      });

      it('should delegate focus to the input', () => {
        const spy = vi.spyOn(Element.prototype, 'attachShadow');
        document.createElement('wact-form-field');
        expect(spy).toHaveBeenCalledWith({ mode: 'open', delegatesFocus: true });
        spy.mockRestore();
      });

      it('should name the input with a native label', () => {
        const label = part<HTMLLabelElement>('label');
        expect(label.tagName).toBe('LABEL');
        expect(label.htmlFor).toBe('input');
        expect(part('label-text').textContent).toBe('Conference Name');
      });

      it('should be a text input with the placeholder', () => {
        expect(input().type).toBe('text');
        expect(input().placeholder).toBe('e.g., East Conference');
        expect(input().value).toBe('');
        expect(el.value).toBe('');
      });

      it('should describe the input with the hint, help and error', () => {
        expect(input().getAttribute('aria-describedby')).toBe('hint help error');
      });

      it('should not be a spinbutton', () => {
        expect(input().hasAttribute('role')).toBe(false);
        expect(input().hasAttribute('aria-valuenow')).toBe(false);
        expect(input().spellcheck).toBe(true);
      });

      it('should hide the footer, help, counter and error when they are not needed', () => {
        expect(part('footer').hidden).toBe(true);
        expect(part('help').hidden).toBe(true);
        expect(part('counter').hidden).toBe(true);
        expect(part('error').hidden).toBe(true);
      });

      it('should update the label and placeholder', () => {
        el.label = 'Division Name';
        el.placeholder = 'e.g., North';
        expect(part('label-text').textContent).toBe('Division Name');
        expect(input().placeholder).toBe('e.g., North');
      });
    });

    describe('value', () => {
      it('should show the value attribute', async () => {
        el = await create({ label: 'Conference Name', value: 'East Conference' });
        expect(input().value).toBe('East Conference');
        expect(el.value).toBe('East Conference');
      });

      it('should update the input when the value is set from code', async () => {
        el = await create({ label: 'Conference Name' });
        el.value = 'West';
        expect(input().value).toBe('West');
        el.value = '';
        expect(input().value).toBe('');
        expect(el.hasAttribute('value')).toBe(false);
      });

      it('should keep the typed text and fire field-change on input', async () => {
        el = await create({ name: 'name', label: 'Conference Name' });
        const details = changes();
        type('East');
        expect(el.value).toBe('East');
        expect(details).toEqual([{ name: 'name', value: 'East', valueAsNumber: null }]);
      });

      it('should fire field-change that bubbles but does not cross shadow roots', async () => {
        el = await create({ name: 'name', label: 'Conference Name' });
        let event: CustomEvent | null = null;
        el.addEventListener('field-change', (e) => (event = e as CustomEvent));
        type('E');
        expect(event).not.toBeNull();
        expect(event!.bubbles).toBe(true);
        expect(event!.composed).toBe(false);
      });

      it('should not fire field-change when the value is set from code', async () => {
        el = await create({ name: 'name', label: 'Conference Name' });
        const details = changes();
        el.value = 'East';
        expect(details).toEqual([]);
      });
    });

    describe('help and counter', () => {
      it('should show and remove the help text', async () => {
        el = await create({ label: 'Team Name', value: 'Bears' });
        el.help = 'Shown in schedules and standings';
        expect(part('footer').hidden).toBe(false);
        expect(part('help').hidden).toBe(false);
        expect(part('help').textContent).toBe('Shown in schedules and standings');
        el.help = '';
        expect(part('help').hidden).toBe(true);
        expect(part('footer').hidden).toBe(true);
      });

      it('should show a counter with maxlength and limit the input', async () => {
        el = await create({ label: 'Short Name', value: 'CHI', maxlength: '4' });
        expect(part('footer').hidden).toBe(false);
        expect(part('counter').hidden).toBe(false);
        expect(part('counter').textContent).toBe('3 / 4');
        expect(input().maxLength).toBe(4);
        type('CHIC');
        expect(part('counter').textContent).toBe('4 / 4');
      });

      it('should hide the counter from assistive technology', async () => {
        el = await create({ label: 'Short Name', maxlength: '4' });
        expect(part('counter').getAttribute('aria-hidden')).toBe('true');
      });

      it('should announce what is left only near the limit', async () => {
        el = await create({ label: 'Name', maxlength: '20' });
        const status = part('counter-status');
        expect(status.getAttribute('aria-live')).toBe('polite');
        type('East');
        expect(status.textContent).toBe('');
        type('East Conference Fo');
        expect(status.textContent).toBe('2 characters left');
        type('East Conference Fou');
        expect(status.textContent).toBe('1 character left');
        type('East Conference Four');
        expect(status.textContent).toBe('No characters left');
      });

      it('should not announce on first render', async () => {
        el = await create({ label: 'Short Name', value: 'CHI', maxlength: '4' });
        expect(part('counter-status').textContent).toBe('');
      });

      it('should remove the counter when maxlength is removed', async () => {
        el = await create({ label: 'Short Name', value: 'CHI', maxlength: '4' });
        el.maxLength = null;
        expect(part('counter').hidden).toBe(true);
        expect(input().hasAttribute('maxlength')).toBe(false);
        expect(part('footer').hidden).toBe(true);
      });
    });

    describe('type', () => {
      it('should use a URL input without spellcheck for type="url"', async () => {
        el = await create({ label: 'Logo URL', type: 'url' });
        expect(el.type).toBe('url');
        expect(input().type).toBe('url');
        expect(input().inputMode).toBe('url');
        expect(input().spellcheck).toBe(false);
      });

      it('should fall back to text for an unsupported type', async () => {
        el = await create({ label: 'Name', type: 'password' });
        expect(el.type).toBe('text');
        expect(input().type).toBe('text');
      });
    });

    describe('validation', () => {
      it('should require a value, ignoring spaces', async () => {
        el = await create({ label: 'Conference Name', required: '' });
        expect(el.checkValidity()).toBe(false);
        expect(el.validationMessage).toBe('Enter a value for "Conference Name".');
        type('   ');
        expect(el.checkValidity()).toBe(false);
        type('East');
        expect(el.checkValidity()).toBe(true);
      });

      it('should accept an empty optional field', async () => {
        el = await create({ label: 'Nickname', minlength: '2', pattern: '[A-Z]+' });
        expect(el.checkValidity()).toBe(true);
      });

      it('should check minlength and maxlength', async () => {
        el = await create({ label: 'Abbreviation', minlength: '2', maxlength: '4' });
        type('C');
        expect(el.validationMessage).toBe('Must be at least 2 characters');
        el.value = 'CHICAGO';
        expect(el.validationMessage).toBe('Must be at most 4 characters');
        el.value = 'CHI';
        expect(el.validationMessage).toBe('');
      });

      it('should use the singular for one character', async () => {
        el = await create({ label: 'Initial', maxlength: '1', value: 'AB' });
        expect(el.validationMessage).toBe('Must be at most 1 character');
      });

      it('should check a URL', async () => {
        el = await create({ label: 'Logo URL', type: 'url' });
        type('example.com/logo.png');
        expect(el.validationMessage).toBe('Enter a full URL, like https://example.com');
        type('https://example.com/logo.png');
        expect(el.checkValidity()).toBe(true);
      });

      it('should match the pattern against the whole value', async () => {
        el = await create({ label: 'Abbreviation', pattern: '[A-Z]+' });
        type('CHi');
        expect(el.validationMessage).toBe('Use the expected format');
        type('CHI');
        expect(el.checkValidity()).toBe(true);
      });

      it('should ignore an invalid pattern', async () => {
        el = await create({ label: 'Name', pattern: '[' });
        type('anything');
        expect(el.checkValidity()).toBe(true);
      });

      it('should run the validator after the attribute rules', async () => {
        el = await create({ label: 'Conference Name', required: '' });
        const validator = vi.fn((value: string) =>
          value === 'East' ? 'A conference with this name already exists' : null,
        );
        el.validator = validator;
        expect(el.validationMessage).toBe('Enter a value for "Conference Name".');
        expect(validator).not.toHaveBeenCalled();
        type('East');
        expect(el.validationMessage).toBe('A conference with this name already exists');
        type('West');
        expect(el.checkValidity()).toBe(true);
      });

      it('should not show an error before the user leaves a changed field', async () => {
        el = await create({ label: 'Conference Name', required: '' });
        blur();
        expect(el.error).toBe('');
        type('E');
        type('');
        expect(el.error).toBe('');
        blur();
        expect(el.error).toBe('Enter a value for "Conference Name".');
      });

      it('should update a shown error as the user types and clear it when valid', async () => {
        el = await create({ label: 'Abbreviation', minlength: '2', required: '' });
        el.reportValidity();
        expect(el.error).toBe('Enter a value for "Abbreviation".');
        type('C');
        expect(el.error).toBe('Must be at least 2 characters');
        type('CH');
        expect(el.error).toBe('');
      });

      it('should show the error in the error container and mark the input invalid', async () => {
        el = await create({ label: 'Conference Name', error: 'Enter a conference name' });
        expect(part('error').hidden).toBe(false);
        expect(part('error').textContent).toBe('Enter a conference name');
        expect(input().getAttribute('aria-invalid')).toBe('true');
        el.error = '';
        expect(part('error').hidden).toBe(true);
        expect(input().hasAttribute('aria-invalid')).toBe(false);
      });
    });

    describe('state', () => {
      it('should show a decorative required marker and require the input', async () => {
        el = await create({ label: 'Conference Name', required: '' });
        const marker = part('required');
        expect(marker.hidden).toBe(false);
        expect(marker.getAttribute('aria-hidden')).toBe('true');
        expect(input().required).toBe(true);
        el.required = false;
        expect(marker.hidden).toBe(true);
        expect(input().required).toBe(false);
      });

      it('should disable the input', async () => {
        el = await create({ label: 'Team Name', value: 'Packers', disabled: '' });
        expect(input().disabled).toBe(true);
        el.disabled = false;
        expect(input().disabled).toBe(false);
      });

      it('should make the input read-only but keep it focusable', async () => {
        el = await create({ label: 'Team Name', value: 'Packers', readonly: '' });
        expect(input().readOnly).toBe(true);
        expect(input().disabled).toBe(false);
      });

      it('should ignore input while read-only', async () => {
        el = await create({ name: 'team', label: 'Team Name', value: 'Packers', readonly: '' });
        const details = changes();
        type('Bears');
        expect(el.value).toBe('Packers');
        expect(details).toEqual([]);
      });

      it('should be disabled by a disabled fieldset', async () => {
        el = await create({ label: 'Team Name' });
        el.formDisabledCallback(true);
        expect(input().disabled).toBe(true);
        el.formDisabledCallback(false);
        expect(input().disabled).toBe(false);
      });
    });

    describe('form callbacks', () => {
      it('should reset to the starting value and clear the error', async () => {
        el = await create({ label: 'Conference Name', value: 'East', required: '' });
        type('');
        blur();
        expect(el.error).not.toBe('');
        el.formResetCallback();
        expect(el.value).toBe('East');
        expect(input().value).toBe('East');
        expect(el.error).toBe('');
      });

      it('should not check the rules on blur after a reset', async () => {
        el = await create({ label: 'Conference Name', required: '' });
        type('E');
        el.formResetCallback();
        blur();
        expect(el.error).toBe('');
      });

      it('should restore saved state', async () => {
        el = await create({ label: 'Conference Name' });
        el.formStateRestoreCallback('West');
        expect(input().value).toBe('West');
        el.formStateRestoreCallback(null);
        expect(input().value).toBe('');
      });

      it('should report no owning form without ElementInternals', async () => {
        el = await create({ label: 'Conference Name' });
        expect(el.form).toBeNull();
      });
    });

    describe('whenReady', () => {
      it('should resolve once connected', async () => {
        el = document.createElement('wact-form-field') as WACTFormField;
        const ready = el.whenReady();
        document.body.appendChild(el);
        await expect(ready).resolves.toBeUndefined();
      });
    });
  });

  describe('type="number"', () => {
    describe('structure', () => {
      beforeEach(async () => {
        el = await create({
          type: 'number',
          name: 'weeks',
          label: 'Weeks (3-9 for 4 teams)',
          min: '3',
          max: '9',
          value: '9',
        });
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
        expect(el.valueAsNumber).toBe(9);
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
        el = await create({
          type: 'number',
          label: 'Playoff Teams',
          hint: 'per conference',
          min: '1',
          max: '4',
        });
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
        expect(el.valueAsNumber).toBeNull();
        expect(input().hasAttribute('aria-valuenow')).toBe(false);
      });
    });

    describe('value', () => {
      beforeEach(async () => {
        el = await create({
          type: 'number',
          name: 'teams',
          label: 'Playoff Teams',
          min: '1',
          max: '4',
        });
      });

      it('should set the value from code without firing field-change', () => {
        const events = changes();
        el.valueAsNumber = 3;
        expect(input().value).toBe('3');
        expect(el.getAttribute('value')).toBe('3');
        el.valueAsNumber = null;
        expect(input().value).toBe('');
        expect(el.hasAttribute('value')).toBe(false);
        expect(events).toHaveLength(0);
      });

      it('should update the value and fire field-change as the user types', () => {
        const events = changes();
        type('2');
        expect(el.valueAsNumber).toBe(2);
        expect(events).toEqual([{ name: 'teams', value: '2', valueAsNumber: 2 }]);
      });

      it('should report null while the text is not a number, and keep the text', () => {
        const events = changes();
        type('-');
        expect(el.valueAsNumber).toBeNull();
        expect(input().value).toBe('-');
        expect(events).toEqual([{ name: 'teams', value: '-', valueAsNumber: null }]);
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
        el = await create({
          type: 'number',
          name: 'weeks',
          label: 'Weeks',
          min: '3',
          max: '9',
          value: '5',
        });
      });

      it('should step up and down by 1 by default', () => {
        const events = changes();
        expect(key('ArrowUp').defaultPrevented).toBe(true);
        expect(el.valueAsNumber).toBe(6);
        key('ArrowDown');
        key('ArrowDown');
        expect(el.valueAsNumber).toBe(4);
        expect(events.map((e) => e.valueAsNumber)).toEqual([6, 5, 4]);
      });

      it('should step by the step attribute', () => {
        el.step = 2;
        key('ArrowUp');
        expect(el.valueAsNumber).toBe(7);
      });

      it('should clamp to the range and fire nothing at the edge', () => {
        el.valueAsNumber = 9;
        const events = changes();
        key('ArrowUp');
        expect(el.valueAsNumber).toBe(9);
        expect(events).toHaveLength(0);
      });

      it('should move ten steps on PageUp and PageDown, clamped', () => {
        key('PageDown');
        expect(el.valueAsNumber).toBe(3);
        key('PageUp');
        expect(el.valueAsNumber).toBe(9);
      });

      it('should go to min on Home and max on End', () => {
        key('End');
        expect(el.valueAsNumber).toBe(9);
        key('Home');
        expect(el.valueAsNumber).toBe(3);
      });

      it('should leave Home and End to the caret when there is no bound', async () => {
        el.remove();
        el = await create({ type: 'number', label: 'Seed', value: '5' });
        expect(key('Home').defaultPrevented).toBe(false);
        expect(key('End').defaultPrevented).toBe(false);
      });

      it('should start from min when the field is empty', () => {
        el.valueAsNumber = null;
        key('ArrowUp');
        expect(el.valueAsNumber).toBe(3);
      });

      it('should avoid floating-point noise with a fractional step', async () => {
        el.remove();
        el = await create({
          type: 'number',
          label: 'Ratio',
          min: '0',
          max: '1',
          step: '0.1',
          value: '0.2',
        });
        key('ArrowUp');
        expect(el.valueAsNumber).toBe(0.3);
        expect(input().inputMode).toBe('decimal');
      });

      it('should ignore other keys', () => {
        expect(key('a').defaultPrevented).toBe(false);
        expect(el.valueAsNumber).toBe(5);
      });
    });

    describe('validation', () => {
      beforeEach(async () => {
        el = await create({
          type: 'number',
          name: 'weeks',
          label: 'Weeks',
          min: '3',
          max: '9',
          value: '9',
        });
      });

      it('should not check the rules on blur before the user changes the value', () => {
        el.valueAsNumber = 16;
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
        el.validator = (_value: string, n: number | null): string | null =>
          n === 4 ? 'Four weeks is not allowed' : null;
        type('4');
        expect(el.validationMessage).toBe('Four weeks is not allowed');
        type('20');
        expect(el.validationMessage).toBe('Must be between 3 and 9');
      });

      it('should show the message from reportValidity()', () => {
        el.valueAsNumber = 2;
        expect(el.reportValidity()).toBe(false);
        expect(part('error').textContent).toBe('Must be between 3 and 9');
        el.valueAsNumber = 5;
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
        el = await create({
          type: 'number',
          label: 'Playoff Teams',
          min: '1',
          max: '4',
          value: '2',
        });
      });

      it('should disable the input', () => {
        el.disabled = true;
        expect(input().disabled).toBe(true);
        const events = changes();
        key('ArrowUp');
        expect(el.valueAsNumber).toBe(2);
        expect(events).toHaveLength(0);
      });

      it('should make the input read-only but keep it focusable', () => {
        el.readOnly = true;
        expect(input().readOnly).toBe(true);
        expect(input().disabled).toBe(false);
        expect(input().getAttribute('aria-readonly')).toBe('true');
        key('ArrowUp');
        expect(el.valueAsNumber).toBe(2);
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
        el = await create({ type: 'number', label: 'Weeks', min: '3', max: '9', value: '9' });
        type('16');
        blur();
        el.formResetCallback();
        expect(el.valueAsNumber).toBe(9);
        expect(input().value).toBe('9');
        expect(el.error).toBe('');
      });

      it('should restore a saved value', async () => {
        el = await create({ type: 'number', label: 'Weeks' });
        el.formStateRestoreCallback('6');
        expect(el.valueAsNumber).toBe(6);
        el.formStateRestoreCallback(null);
        expect(el.valueAsNumber).toBeNull();
      });
    });

    describe('stepBy', () => {
      it('should step from code without firing field-change', async () => {
        el = await create({ type: 'number', label: 'Weeks', min: '3', max: '9', value: '5' });
        const events = changes();
        el.stepBy(2);
        expect(el.valueAsNumber).toBe(7);
        el.stepBy(10);
        expect(el.valueAsNumber).toBe(9);
        expect(events).toHaveLength(0);
      });
    });

    describe('switching type', () => {
      it('should become a spinbutton and back', async () => {
        el = await create({ label: 'Weeks', value: '9', min: '3', max: '9' });
        expect(input().hasAttribute('role')).toBe(false);
        expect(input().hasAttribute('aria-valuemin')).toBe(false);
        el.type = 'number';
        expect(input().getAttribute('role')).toBe('spinbutton');
        expect(input().getAttribute('aria-valuenow')).toBe('9');
        expect(input().getAttribute('aria-valuemin')).toBe('3');
        el.type = 'text';
        expect(input().hasAttribute('role')).toBe(false);
        expect(input().hasAttribute('aria-valuenow')).toBe(false);
        expect(input().hasAttribute('aria-valuemax')).toBe(false);
      });

      it('should drop the counter and length rules for numbers', async () => {
        el = await create({ label: 'Code', value: '12345', maxlength: '4' });
        expect(part('counter').hidden).toBe(false);
        expect(el.checkValidity()).toBe(false);
        el.type = 'number';
        expect(part('counter').hidden).toBe(true);
        expect(input().hasAttribute('maxlength')).toBe(false);
        expect(el.checkValidity()).toBe(true);
      });

      it('should leave the arrow keys and stepBy alone for text', async () => {
        el = await create({ label: 'Name', value: '5' });
        expect(key('ArrowUp').defaultPrevented).toBe(false);
        el.stepBy(1);
        expect(el.value).toBe('5');
      });

      it('should pass the validator a number only for numbers', async () => {
        el = await create({ label: 'Name' });
        const validator = vi.fn(() => null);
        el.validator = validator;
        type('7');
        el.checkValidity();
        expect(validator).toHaveBeenLastCalledWith('7', null);
        el.type = 'number';
        el.checkValidity();
        expect(validator).toHaveBeenLastCalledWith('7', 7);
      });
    });

    describe('whenReady', () => {
      it('should resolve for an element created before connecting', async () => {
        el = document.createElement('wact-form-field') as WACTFormField;
        const ready = el.whenReady();
        document.body.appendChild(el);
        await expect(ready).resolves.toBeUndefined();
      });
    });
  });
});

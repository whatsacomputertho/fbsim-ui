import { describe, it, expect, vi } from 'vitest';
import { WACTCheckbox } from '../../components/wact-checkbox.js';

const LABEL = 'Guarantee a spot for division winners';
const HELP = 'Division winners are seeded first, then remaining spots go to the best records';

describe('WACTCheckbox', () => {
  let el: WACTCheckbox;

  const part = <T extends HTMLElement = HTMLElement>(id: string): T =>
    el.root.getElementById(id) as T;
  const input = (): HTMLInputElement => part<HTMLInputElement>('input');
  const create = async (attrs: Record<string, string> = {}): Promise<WACTCheckbox> => {
    const box = document.createElement('wact-checkbox') as WACTCheckbox;
    for (const [name, value] of Object.entries({ name: 'guarantee', label: LABEL, ...attrs })) {
      box.setAttribute(name, value);
    }
    document.body.appendChild(box);
    await box.whenReady();
    return box;
  };
  const changes = (): CustomEvent[] => {
    const events: CustomEvent[] = [];
    el.addEventListener('field-change', (e) => events.push(e as CustomEvent));
    return events;
  };

  beforeAll(() => {
    if (!customElements.get('wact-checkbox')) {
      customElements.define('wact-checkbox', WACTCheckbox);
    }
  });

  afterEach(() => {
    el?.remove();
  });

  describe('structure', () => {
    beforeEach(async () => {
      el = await create();
    });

    it('should have the correct tag name and be form-associated', () => {
      expect(WACTCheckbox.tagName).toBe('wact-checkbox');
      expect(WACTCheckbox.formAssociated).toBe(true);
    });

    it('should create an open shadow root that delegates focus', () => {
      const spy = vi.spyOn(Element.prototype, 'attachShadow');
      const other = document.createElement('wact-checkbox') as WACTCheckbox;
      expect(spy).toHaveBeenCalledWith({ mode: 'open', delegatesFocus: true });
      expect(other.root.mode).toBe('open');
      spy.mockRestore();
    });

    it('should use a native checkbox inside the label, so the whole label is the target', () => {
      expect(input().type).toBe('checkbox');
      expect(part('row').tagName).toBe('LABEL');
      expect(part('row').contains(input())).toBe(true);
    });

    it('should render the label text', () => {
      expect(part('label').textContent).toBe(LABEL);
      el.label = 'Permute';
      expect(part('label').textContent).toBe('Permute');
    });

    it('should mark the check mark as decorative', () => {
      expect(part('mark').getAttribute('aria-hidden')).toBe('true');
    });

    it('should describe the checkbox by its help and error', () => {
      expect(input().getAttribute('aria-describedby')).toBe('help error');
    });

    it('should hide help and error until they are set', () => {
      expect(part('help').hidden).toBe(true);
      expect(part('error').hidden).toBe(true);
    });
  });

  describe('checked state', () => {
    beforeEach(async () => {
      el = await create();
    });

    it('should be unchecked by default', () => {
      expect(el.checked).toBe(false);
      expect(el.value).toBe(false);
      expect(input().checked).toBe(false);
    });

    it('should start checked with the checked attribute', async () => {
      el.remove();
      el = await create({ checked: '' });
      expect(el.checked).toBe(true);
      expect(input().checked).toBe(true);
    });

    it('should reflect checked and value to the attribute and the input', () => {
      el.checked = true;
      expect(el.hasAttribute('checked')).toBe(true);
      expect(input().checked).toBe(true);
      el.value = false;
      expect(el.hasAttribute('checked')).toBe(false);
      expect(input().checked).toBe(false);
    });

    it('should toggle from code without firing field-change', () => {
      const events = changes();
      el.toggle();
      expect(el.checked).toBe(true);
      el.toggle(true);
      expect(el.checked).toBe(true);
      el.toggle(false);
      expect(el.checked).toBe(false);
      expect(events).toHaveLength(0);
    });
  });

  describe('user interaction', () => {
    beforeEach(async () => {
      el = await create();
    });

    it('should toggle and fire field-change { name, value } when clicked', () => {
      const events = changes();
      input().click();
      expect(el.checked).toBe(true);
      expect(events).toHaveLength(1);
      expect(events[0].detail).toEqual({ name: 'guarantee', value: true });
      input().click();
      expect(el.checked).toBe(false);
      expect(events[1].detail).toEqual({ name: 'guarantee', value: false });
    });

    it('should toggle when the label text is clicked', () => {
      part('label').click();
      expect(el.checked).toBe(true);
    });

    it('should fire field-change that bubbles but is not composed', () => {
      const handler = vi.fn();
      document.body.addEventListener('field-change', handler, { once: true });
      input().click();
      const event = handler.mock.calls[0][0] as CustomEvent;
      expect(event.bubbles).toBe(true);
      expect(event.composed).toBe(false);
    });
  });

  describe('help and error', () => {
    beforeEach(async () => {
      el = await create({ help: HELP });
    });

    it('should show the help text', () => {
      expect(part('help').hidden).toBe(false);
      expect(part('help').textContent).toBe(HELP);
    });

    it('should hide the help text when it is cleared', () => {
      el.help = '';
      expect(part('help').hidden).toBe(true);
    });

    it('should show an error and mark the checkbox invalid', () => {
      el.error = 'Required';
      expect(part('error').hidden).toBe(false);
      expect(part('error').textContent).toBe('Required');
      expect(input().getAttribute('aria-invalid')).toBe('true');
      el.error = '';
      expect(part('error').hidden).toBe(true);
      expect(input().hasAttribute('aria-invalid')).toBe(false);
    });
  });

  describe('disabled', () => {
    beforeEach(async () => {
      el = await create({ disabled: '' });
    });

    it('should disable the native checkbox', () => {
      expect(input().disabled).toBe(true);
    });

    it('should keep the checked state when disabled', () => {
      el.checked = true;
      expect(input().checked).toBe(true);
      expect(input().disabled).toBe(true);
    });

    it('should not fire field-change if a change event slips through', () => {
      const events = changes();
      input().checked = true;
      input().dispatchEvent(new Event('change'));
      expect(el.checked).toBe(false);
      expect(input().checked).toBe(false);
      expect(events).toHaveLength(0);
    });
  });

  describe('readonly', () => {
    beforeEach(async () => {
      el = await create({ readonly: '', checked: '' });
    });

    it('should stay focusable but set aria-readonly', () => {
      expect(input().disabled).toBe(false);
      expect(input().getAttribute('aria-readonly')).toBe('true');
    });

    it('should not change or fire field-change when clicked', () => {
      const events = changes();
      input().click();
      expect(el.checked).toBe(true);
      expect(input().checked).toBe(true);
      expect(events).toHaveLength(0);
    });

    it('should drop aria-readonly when readonly is removed', () => {
      el.readOnly = false;
      expect(input().hasAttribute('aria-readonly')).toBe(false);
    });
  });

  describe('validation', () => {
    beforeEach(async () => {
      el = await create({ required: '' });
    });

    it('should mark the native checkbox required', () => {
      expect(input().required).toBe(true);
    });

    it('should be invalid while a required box is unchecked, with a message from the label', () => {
      expect(el.checkValidity()).toBe(false);
      expect(el.validationMessage).toBe(`Check "${LABEL}" to continue.`);
      el.checked = true;
      expect(el.checkValidity()).toBe(true);
      expect(el.validationMessage).toBe('');
    });

    it('should fall back to a generic message without a label', () => {
      el.removeAttribute('label');
      expect(el.validationMessage).toBe('Check this box to continue.');
    });

    it('should show and clear the message with reportValidity()', () => {
      expect(el.reportValidity()).toBe(false);
      expect(el.error).toBe(`Check "${LABEL}" to continue.`);
      el.checked = true;
      expect(el.reportValidity()).toBe(true);
      expect(el.error).toBe('');
    });

    it('should update a shown error as the user changes the value', () => {
      el.reportValidity();
      input().click();
      expect(el.error).toBe('');
    });

    it('should apply the validator property', () => {
      el.required = false;
      el.validator = (value): string | null =>
        value ? 'Not allowed with conference brackets.' : null;
      expect(el.checkValidity()).toBe(true);
      el.checked = true;
      expect(el.checkValidity()).toBe(false);
      expect(el.validationMessage).toBe('Not allowed with conference brackets.');
    });
  });

  describe('form association', () => {
    type FakeInternals = {
      form: HTMLFormElement | null;
      setFormValue: ReturnType<typeof vi.fn>;
      setValidity: ReturnType<typeof vi.fn>;
    };
    let internals: FakeInternals;
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'attachInternals');

    beforeEach(async () => {
      internals = { form: null, setFormValue: vi.fn(), setValidity: vi.fn() };
      Object.defineProperty(HTMLElement.prototype, 'attachInternals', {
        configurable: true,
        value: () => internals,
      });
      el = await create({ checked: '' });
    });

    afterEach(() => {
      if (original) Object.defineProperty(HTMLElement.prototype, 'attachInternals', original);
      else delete (HTMLElement.prototype as { attachInternals?: unknown }).attachInternals;
    });

    it('should submit "on" when checked and nothing when unchecked', () => {
      expect(internals.setFormValue).toHaveBeenLastCalledWith('on', 'true');
      el.checked = false;
      expect(internals.setFormValue).toHaveBeenLastCalledWith(null, 'false');
    });

    it('should report valueMissing for an unchecked required box, anchored on the checkbox', () => {
      el.checked = false;
      el.required = true;
      expect(internals.setValidity).toHaveBeenLastCalledWith(
        { valueMissing: true },
        `Check "${LABEL}" to continue.`,
        input(),
      );
      el.checked = true;
      expect(internals.setValidity).toHaveBeenLastCalledWith({});
    });

    it('should report a validator message as customError', () => {
      el.validator = (value): string | null => (value ? 'Not allowed.' : null);
      el.toggle(true);
      el.setAttribute('name', 'guarantee');
      expect(internals.setValidity).toHaveBeenLastCalledWith(
        { customError: true },
        'Not allowed.',
        input(),
      );
    });

    it('should return to its initial state and clear the error on form reset', () => {
      el.checked = false;
      el.error = 'Something';
      el.formResetCallback();
      expect(el.checked).toBe(true);
      expect(el.error).toBe('');
    });

    it('should be disabled by a disabled fieldset', () => {
      el.formDisabledCallback(true);
      expect(input().disabled).toBe(true);
      el.formDisabledCallback(false);
      expect(input().disabled).toBe(false);
    });

    it('should restore the saved state', () => {
      el.formStateRestoreCallback('false');
      expect(el.checked).toBe(false);
      el.formStateRestoreCallback('true');
      expect(el.checked).toBe(true);
    });

    it('should expose the owning form', () => {
      expect(el.form).toBeNull();
    });
  });

  describe('whenReady', () => {
    it('should resolve for an element created before connecting', async () => {
      el = document.createElement('wact-checkbox') as WACTCheckbox;
      const ready = el.whenReady();
      document.body.appendChild(el);
      await expect(ready).resolves.toBeUndefined();
    });
  });
});

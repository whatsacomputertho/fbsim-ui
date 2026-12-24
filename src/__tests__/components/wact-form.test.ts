import { describe, it, expect, vi } from 'vitest';
import {
  WACTForm,
  type FormSubmitDetail,
  type FormValidityChangeDetail,
} from '../../components/wact-form.js';
import { WACTFormField } from '../../components/wact-form-field.js';
import { WACTCheckbox } from '../../components/wact-checkbox.js';
import { WACTButton } from '../../components/wact-button.js';

describe('WACTForm', () => {
  let el: WACTForm;

  const part = <T extends HTMLElement = HTMLElement>(id: string): T =>
    el.root.getElementById(id) as T;
  const create = async (attrs: Record<string, string> = {}, html = ''): Promise<WACTForm> => {
    const f = document.createElement('wact-form') as WACTForm;
    for (const [name, value] of Object.entries(attrs)) f.setAttribute(name, value);
    f.innerHTML = html;
    document.body.appendChild(f);
    await f.whenReady();
    return f;
  };
  const field = (name: string): WACTFormField =>
    el.querySelector(`[name="${name}"]`) as WACTFormField;
  const inner = (name: string): HTMLInputElement =>
    field(name).root.getElementById('input') as HTMLInputElement;
  const type = (name: string, text: string): void => {
    inner(name).value = text;
    inner(name).dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  };
  /** Leaves a field as a browser does: blur on the input, then focusout from it. */
  const leave = (name: string): void => {
    inner(name).dispatchEvent(new FocusEvent('blur'));
    inner(name).dispatchEvent(new FocusEvent('focusout', { bubbles: true, composed: true }));
  };
  const enter = (name: string): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', {
      key: 'Enter',
      bubbles: true,
      composed: true,
      cancelable: true,
    });
    inner(name).dispatchEvent(event);
    return event;
  };
  const submits = (): FormSubmitDetail[] => {
    const details: FormSubmitDetail[] = [];
    el.addEventListener('form-submit', (e) =>
      details.push((e as CustomEvent<FormSubmitDetail>).detail),
    );
    return details;
  };
  const click = (id: 'submit' | 'cancel'): void => {
    part(id).click();
  };

  const CONFERENCE = `
    <wact-form-field name="name" label="Conference Name" placeholder="e.g., East Conference" required></wact-form-field>
    <wact-form-field name="division1" label="Division 1"></wact-form-field>
  `;

  beforeAll(() => {
    if (!customElements.get('wact-button')) customElements.define('wact-button', WACTButton);
    if (!customElements.get('wact-form-field')) {
      customElements.define('wact-form-field', WACTFormField);
    }
    if (!customElements.get('wact-checkbox')) customElements.define('wact-checkbox', WACTCheckbox);
    if (!customElements.get('wact-form')) customElements.define('wact-form', WACTForm);
  });

  afterEach(() => {
    el?.remove();
    document.body.innerHTML = '';
  });

  describe('structure', () => {
    beforeEach(async () => {
      el = await create({ 'submit-label': 'Add Conference' }, CONFERENCE);
    });

    it('should have the correct tag name and an open shadow root', () => {
      expect(WACTForm.tagName).toBe('wact-form');
      expect(el.root.mode).toBe('open');
    });

    it('should slot the fields and render the action row after them', () => {
      const slot = part('fields').querySelector('slot') as HTMLSlotElement;
      expect(slot.assignedElements()).toHaveLength(2);
      expect(part('fields').nextElementSibling).toBe(part('error'));
      expect(part('error').nextElementSibling).toBe(part('actions'));
    });

    it('should put Cancel first and the primary submit second', () => {
      const [cancel, submit] = [...part('actions').children];
      expect(cancel.id).toBe('cancel');
      expect(submit.id).toBe('submit');
      expect(submit.getAttribute('variant')).toBe('primary');
      expect(cancel.hasAttribute('variant')).toBe(false);
    });

    it('should label the buttons', () => {
      expect(part('submit').textContent).toBe('Add Conference');
      expect(part('cancel').textContent).toBe('Cancel');
      el.setAttribute('cancel-label', 'Back');
      el.removeAttribute('submit-label');
      expect(part('cancel').textContent).toBe('Back');
      expect(part('submit').textContent).toBe('Submit');
    });

    it('should find the fields in document order', () => {
      expect(el.fields.map((f) => f.name)).toEqual(['name', 'division1']);
    });

    it('should hide the error and hint by default', () => {
      expect(part('error').hidden).toBe(true);
      expect(part('hint').hidden).toBe(true);
    });
  });

  describe('values', () => {
    it('should collect values by name, with numbers and booleans', async () => {
      el = await create(
        {},
        `<wact-form-field name="name" label="Name" value="East"></wact-form-field>
         <div><wact-form-field type="number" name="weeks" label="Weeks" value="9"></wact-form-field></div>
         <wact-checkbox name="permute" label="Permute" checked></wact-checkbox>
         <wact-form-field label="Unnamed" value="x"></wact-form-field>`,
      );
      expect(el.values).toEqual({ name: 'East', weeks: 9, permute: true });
    });

    it('should leave disabled fields out', async () => {
      el = await create(
        {},
        `<wact-form-field name="name" label="Name" value="East"></wact-form-field>
         <wact-form-field name="locked" label="Locked" value="x" disabled></wact-form-field>`,
      );
      expect(el.values).toEqual({ name: 'East' });
    });
  });

  describe('submit', () => {
    beforeEach(async () => {
      el = await create({ 'submit-label': 'Add Conference' }, CONFERENCE);
    });

    it('should fire form-submit with the values when every field passes', () => {
      const details = submits();
      type('name', 'East Conference');
      click('submit');
      expect(details).toEqual([{ values: { name: 'East Conference', division1: '' } }]);
    });

    it('should fire form-submit that bubbles but is not composed', () => {
      const handler = vi.fn();
      document.body.addEventListener('form-submit', handler, { once: true });
      type('name', 'East');
      click('submit');
      const event = handler.mock.calls[0][0] as CustomEvent;
      expect(event.bubbles).toBe(true);
      expect(event.composed).toBe(false);
    });

    it('should show errors, focus the first invalid field and not submit', () => {
      const details = submits();
      const focus = vi.spyOn(field('name'), 'focus');
      click('submit');
      expect(details).toHaveLength(0);
      expect(field('name').error).toBe('Enter a value for "Conference Name".');
      expect(focus).toHaveBeenCalled();
    });

    it('should submit on Enter in a single-line field', () => {
      const details = submits();
      type('name', 'East');
      const event = enter('name');
      expect(event.defaultPrevented).toBe(true);
      expect(details).toHaveLength(1);
    });

    it('should not submit on Enter from elsewhere', async () => {
      el.remove();
      el = await create({}, `<wact-checkbox name="permute" label="Permute"></wact-checkbox>`);
      const details = submits();
      const checkbox = el.querySelector('wact-checkbox') as WACTCheckbox;
      const input = checkbox.root.querySelector('input') as HTMLInputElement;
      input.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true }),
      );
      expect(details).toHaveLength(0);
    });

    it('should skip disabled and read-only fields when checking', async () => {
      el.remove();
      el = await create(
        {},
        `<wact-form-field name="a" label="A" required disabled></wact-form-field>
         <wact-form-field name="b" label="B" required readonly></wact-form-field>`,
      );
      const details = submits();
      click('submit');
      expect(details).toEqual([{ values: { b: '' } }]);
    });

    it('should submit from code with requestSubmit()', () => {
      const details = submits();
      type('name', 'East');
      el.requestSubmit();
      expect(details).toHaveLength(1);
    });
  });

  describe('cancel', () => {
    it('should fire form-cancel', async () => {
      el = await create({ 'cancel-label': 'Back' }, CONFERENCE);
      const handler = vi.fn();
      el.addEventListener('form-cancel', handler);
      click('cancel');
      expect(handler).toHaveBeenCalledTimes(1);
      expect((handler.mock.calls[0][0] as Event).bubbles).toBe(true);
    });
  });

  describe('form rules', () => {
    const PLAYOFFS = `
      <wact-form-field type="number" name="playoffTeams" label="Playoff Teams" hint="per conference" min="1" max="8" value="2"></wact-form-field>
      <wact-checkbox name="brackets" label="Conference brackets" checked></wact-checkbox>
    `;
    const tooMany = (values: Record<string, unknown>): Record<string, string> =>
      (values.playoffTeams as number) > 4
        ? { playoffTeams: 'East Conference has only 4 teams' }
        : {};

    beforeEach(async () => {
      el = await create({}, PLAYOFFS);
      el.validator = tooMany;
    });

    it('should pass the values to the validator', () => {
      const validator = vi.fn(() => ({}));
      el.validator = validator;
      el.checkValidity();
      expect(validator).toHaveBeenCalledWith({ playoffTeams: 2, brackets: true });
    });

    it('should stay quiet while typing, then show the message on leaving the field', () => {
      type('playoffTeams', '5');
      expect(field('playoffTeams').error).toBe('');
      leave('playoffTeams');
      expect(field('playoffTeams').error).toBe('East Conference has only 4 teams');
    });

    it('should update a shown message as the user types and clear it when valid', () => {
      type('playoffTeams', '5');
      leave('playoffTeams');
      type('playoffTeams', '6');
      expect(field('playoffTeams').error).toBe('East Conference has only 4 teams');
      type('playoffTeams', '3');
      expect(field('playoffTeams').error).toBe('');
    });

    it('should let the field own rules win', () => {
      type('playoffTeams', '12');
      leave('playoffTeams');
      expect(field('playoffTeams').error).toBe('Must be between 1 and 8');
      type('playoffTeams', '6');
      expect(field('playoffTeams').error).toBe('East Conference has only 4 teams');
    });

    it('should show messages on untouched fields on submit and block it', () => {
      const details = submits();
      field('playoffTeams').valueAsNumber = 6;
      click('submit');
      expect(field('playoffTeams').error).toBe('East Conference has only 4 teams');
      expect(details).toHaveLength(0);
    });

    it('should not show a message on a field the user has not touched before submit', () => {
      field('playoffTeams').valueAsNumber = 6;
      const checkbox = el.querySelector('wact-checkbox') as WACTCheckbox;
      checkbox.dispatchEvent(new CustomEvent('field-change', { bubbles: true }));
      expect(field('playoffTeams').error).toBe('');
    });
  });

  describe('validity', () => {
    beforeEach(async () => {
      el = await create({}, CONFERENCE);
    });

    it('should expose valid and fire validity-change when it changes', () => {
      const changes: boolean[] = [];
      el.addEventListener('validity-change', (e) =>
        changes.push((e as CustomEvent<FormValidityChangeDetail>).detail.valid),
      );
      expect(el.valid).toBe(false);
      type('name', 'East');
      expect(el.valid).toBe(true);
      type('name', 'East Conference');
      type('name', '');
      expect(el.valid).toBe(false);
      expect(changes).toEqual([true, false]);
    });

    it('should include the form rules', () => {
      type('name', 'East');
      el.validator = (values): Record<string, string> =>
        values.name === 'East' ? { name: 'Taken' } : {};
      expect(el.checkValidity()).toBe(false);
    });

    it('should recompute when fields are added', async () => {
      type('name', 'East');
      expect(el.valid).toBe(true);
      const extra = document.createElement('wact-form-field') as WACTFormField;
      extra.setAttribute('name', 'division2');
      extra.setAttribute('label', 'Division 2');
      extra.required = true;
      el.append(extra);
      await new Promise((r) => setTimeout(r, 0));
      expect(el.valid).toBe(false);
    });
  });

  describe('submit-when="valid"', () => {
    beforeEach(async () => {
      el = await create(
        {
          'submit-label': 'Add Team',
          'submit-when': 'valid',
          'submit-hint': 'Choose a league team to continue',
        },
        `<wact-form-field name="team" label="League Team" required></wact-form-field>`,
      );
    });

    it('should disable submit and show the hint while invalid', () => {
      expect(part('submit').hasAttribute('disabled')).toBe(true);
      expect(part('hint').hidden).toBe(false);
      expect(part('hint').textContent).toBe('Choose a league team to continue');
      expect(part('submit').getAttribute('description')).toBe('Choose a league team to continue');
    });

    it('should enable submit and hide the hint once valid', () => {
      type('team', 'Bears');
      expect(part('submit').hasAttribute('disabled')).toBe(false);
      expect(part('hint').hidden).toBe(true);
      expect(part('submit').hasAttribute('description')).toBe(false);
    });

    it('should ignore clicks while disabled', () => {
      const details = submits();
      click('submit');
      expect(details).toHaveLength(0);
    });
  });

  describe('submit stays enabled by default', () => {
    it('should keep submit enabled while invalid', async () => {
      el = await create({}, CONFERENCE);
      expect(el.valid).toBe(false);
      expect(part('submit').hasAttribute('disabled')).toBe(false);
    });
  });

  describe('host error', () => {
    beforeEach(async () => {
      el = await create(
        { error: "Couldn't generate the schedule: 4 teams can't fill 16 weeks." },
        `<wact-form-field type="number" name="weeks" label="Weeks" value="16"></wact-form-field>`,
      );
    });

    it('should show the error in an alert above the buttons', () => {
      expect(part('error').hidden).toBe(false);
      expect(part('error').getAttribute('role')).toBe('alert');
      expect(part('error').textContent).toBe(
        "Couldn't generate the schedule: 4 teams can't fill 16 weeks.",
      );
      expect(part('error').nextElementSibling).toBe(part('actions'));
    });

    it('should clear on the next submit', () => {
      click('submit');
      expect(el.error).toBe('');
      expect(part('error').hidden).toBe(true);
    });
  });

  describe('busy', () => {
    beforeEach(async () => {
      el = await create(
        { 'submit-label': 'Generate Schedule' },
        `<wact-form-field type="number" name="weeks" label="Weeks" value="9"></wact-form-field>
         <wact-form-field name="locked" label="Locked" disabled></wact-form-field>`,
      );
      el.busy = true;
    });

    it('should mark the form busy and disable both buttons', () => {
      expect(part('form').getAttribute('aria-busy')).toBe('true');
      expect(part('submit').hasAttribute('disabled')).toBe(true);
      expect(part('cancel').hasAttribute('disabled')).toBe(true);
    });

    it('should show the spinner on submit', () => {
      const spinner = (part('submit') as WACTButton).root.getElementById('btn-spinner');
      expect(spinner?.classList.contains('hidden')).toBe(false);
    });

    it('should disable every field and keep its value in values', () => {
      expect(field('weeks').disabled).toBe(true);
      expect(el.values).toEqual({ weeks: 9 });
    });

    it('should not submit or cancel', () => {
      const details = submits();
      const cancel = vi.fn();
      el.addEventListener('form-cancel', cancel);
      el.requestSubmit();
      click('cancel');
      expect(details).toHaveLength(0);
      expect(cancel).not.toHaveBeenCalled();
    });

    it('should restore only the fields it disabled', () => {
      el.busy = false;
      expect(part('form').getAttribute('aria-busy')).toBe('false');
      expect(field('weeks').disabled).toBe(false);
      expect(field('locked').disabled).toBe(true);
      expect(part('submit').hasAttribute('disabled')).toBe(false);
      expect(part('cancel').hasAttribute('disabled')).toBe(false);
    });
  });

  describe('no-submit', () => {
    it('should show only the cancel button', async () => {
      el = await create(
        { 'cancel-label': 'Back', 'no-submit': '' },
        `<wact-form-field type="number" name="playoffTeams" label="Playoff Teams" value="2" disabled></wact-form-field>`,
      );
      expect(part('submit').hidden).toBe(true);
      expect(part('cancel').hidden).toBe(false);
      const details = submits();
      el.requestSubmit();
      expect(details).toHaveLength(0);
    });
  });

  describe('whenReady', () => {
    it('should resolve for an element created before connecting', async () => {
      el = document.createElement('wact-form') as WACTForm;
      const ready = el.whenReady();
      document.body.appendChild(el);
      await expect(ready).resolves.toBeUndefined();
    });
  });
});

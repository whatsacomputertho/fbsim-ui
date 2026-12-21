import '../register.js';
import type { NumberFieldChangeDetail, WACTNumberField } from '../components/wact-number-field.js';

await customElements.whenDefined('wact-number-field');

const log = document.getElementById('event-log');
const show = (text: string): void => {
  if (log) log.textContent = text;
};

document.addEventListener('field-change', (e) => {
  const { name, value } = (e as CustomEvent<NumberFieldChangeDetail>).detail;
  show(`field-change: ${name} = ${value === null ? 'null' : value}`);
});

// The out-of-range frame shows its message from the start.
const outOfRange = document.getElementById('out-of-range') as WACTNumberField;
await outOfRange.whenReady();
outOfRange.reportValidity();

const form = document.getElementById('schedule-form') as HTMLFormElement;
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const fields = [...form.querySelectorAll<WACTNumberField>('wact-number-field')];
  const valid = fields.map((field) => field.reportValidity()).every(Boolean);
  if (!valid) {
    show('Submit blocked: fix the highlighted fields.');
    fields.find((field) => !field.checkValidity())?.focus();
    return;
  }
  const data = new FormData(form);
  show(`Submitted ${JSON.stringify(Object.fromEntries(data))}`);
});

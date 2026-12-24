import '../register.js';
import type { FormFieldChangeDetail, WACTFormField } from '../components/wact-form-field.js';

await customElements.whenDefined('wact-form-field');

const log = document.getElementById('event-log');
const show = (text: string): void => {
  if (log) log.textContent = text;
};

document.addEventListener('field-change', (e) => {
  const { name, value, valueAsNumber } = (e as CustomEvent<FormFieldChangeDetail>).detail;
  show(`field-change: ${name} = ${JSON.stringify(value)} (valueAsNumber ${valueAsNumber})`);
});

// The error frames show their messages from the start, as after a submit.
const missing = document.getElementById('missing') as WACTFormField;
await missing.whenReady();
missing.error = 'Enter a conference name';
const outOfRange = document.getElementById('out-of-range') as WACTFormField;
await outOfRange.whenReady();
outOfRange.reportValidity();

const form = document.getElementById('demo-form') as HTMLFormElement;
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const fields = [...form.querySelectorAll<WACTFormField>('wact-form-field')];
  const valid = fields.map((field) => field.reportValidity()).every(Boolean);
  if (!valid) {
    show('Submit blocked: fix the highlighted fields.');
    fields.find((field) => !field.checkValidity())?.focus();
    return;
  }
  const data = new FormData(form);
  show(`Submitted ${JSON.stringify(Object.fromEntries(data))}`);
});

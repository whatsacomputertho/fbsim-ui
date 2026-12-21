import '../register.js';
import type { CheckboxFieldChangeDetail, WACTCheckbox } from '../components/wact-checkbox.js';

await customElements.whenDefined('wact-checkbox');

const log = document.getElementById('event-log');
document.addEventListener('field-change', (e) => {
  const { name, value } = (e as CustomEvent<CheckboxFieldChangeDetail>).detail;
  if (log) log.textContent = `field-change: { name: "${name}", value: ${value} }`;
});

// Plain <form>: the checkboxes take part in submit, reset and validation.
const form = document.getElementById('demo-form') as HTMLFormElement | null;
const output = document.getElementById('form-output');
form?.addEventListener('submit', (e) => {
  e.preventDefault();
  const boxes = form.querySelectorAll<WACTCheckbox>('wact-checkbox');
  const valid = [...boxes].map((box) => box.reportValidity()).every(Boolean);
  if (!output) return;
  if (!valid) {
    output.textContent = 'Not submitted: fix the errors above.';
    return;
  }
  const entries = [...new FormData(form).entries()].map(([k, v]) => `${k}=${String(v)}`);
  output.textContent = `Submitted: ${entries.join(', ') || '(no checked boxes)'}`;
});
form?.addEventListener('reset', () => {
  if (output) output.textContent = '';
});

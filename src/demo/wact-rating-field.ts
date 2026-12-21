import '../register.js';
import type { FormFieldChangeDetail } from '../components/wact-form-field.js';
import type { WACTRatingField } from '../components/wact-rating-field.js';

await customElements.whenDefined('wact-rating-field');

const log = document.getElementById('event-log');
document.addEventListener('field-change', (e) => {
  const { name, valueAsNumber } = (e as CustomEvent<FormFieldChangeDetail>).detail;
  if (log)
    log.textContent = `field-change: ${name} = ${valueAsNumber === null ? 'null' : valueAsNumber}`;
});

// Every band, once per indicator.
const skills: [string, number][] = [
  ['Receiving', 92],
  ['Passing', 71],
  ['Blocking', 50],
  ['Scrambling', 33],
  ['Kickoffs', 12],
];
const bands = document.getElementById('bands');
for (const indicator of ['bar', 'grade', 'both'] as const) {
  const column = document.createElement('div');
  column.className = 'column';
  const title = document.createElement('h3');
  const code = document.createElement('code');
  code.textContent = `indicator="${indicator}"`;
  title.append(code);
  column.append(title);
  for (const [label, value] of skills) {
    const field = document.createElement('wact-rating-field') as WACTRatingField;
    field.label = label;
    field.name = label.toLowerCase();
    field.valueAsNumber = value;
    field.indicator = indicator;
    column.append(field);
  }
  bands?.append(column);
}

// The out-of-range frame shows its message from the start.
for (const field of document.querySelectorAll<WACTRatingField>('.out-of-range')) {
  await field.whenReady();
  field.reportValidity();
}

const custom = document.getElementById('custom-bands') as WACTRatingField;
custom.bands = [
  { grade: 'A', min: 90 },
  { grade: 'B', min: 80 },
  { grade: 'C', min: 70 },
  { grade: 'D', min: 60 },
  { grade: 'F', min: 0 },
];

import '../register.js';
import type {
  SelectActionDetail,
  SelectChangeDetail,
  WACTSelect,
} from '../components/wact-select.js';

await customElements.whenDefined('wact-select');

const log = document.getElementById('event-log');
const show = (text: string): void => {
  if (log) log.textContent = text;
};

document.addEventListener('change', (e) => {
  if (!(e instanceof CustomEvent)) return;
  const { name, value } = (e as CustomEvent<SelectChangeDetail>).detail;
  show(`change: ${name} = ${value}`);
});

document.addEventListener('select-action', (e) => {
  const { value } = (e as CustomEvent<SelectActionDetail>).detail;
  show(`select-action: ${value}`);
});

const required = document.querySelector<WACTSelect>('wact-select[name="required-team"]');
document.getElementById('check')?.addEventListener('click', () => {
  if (required?.reportValidity()) show(`valid: ${required.value}`);
});

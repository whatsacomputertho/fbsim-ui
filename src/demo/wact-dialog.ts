import '../register.js';
import type { WACTDialog } from '../components/wact-dialog.js';
import type { WACTCheckbox } from '../components/wact-checkbox.js';

await customElements.whenDefined('wact-dialog');

const log = document.getElementById('event-log');
const show = (text: string): void => {
  if (log) log.textContent = text;
};

const dialog = (id: string): WACTDialog => document.getElementById(id) as WACTDialog;
const opener = (buttonId: string, dialogId: string): void => {
  document.getElementById(buttonId)?.addEventListener('click', () => dialog(dialogId).show());
};

opener('open-week', 'dialog-week');
opener('open-season', 'dialog-season');
opener('open-start', 'dialog-start');
opener('open-reopen', 'dialog-reopen');

document.addEventListener('dialog-cancel', (e) => {
  show(`dialog-cancel from "${(e.target as WACTDialog).heading}"`);
});

// Long operations: confirm sets busy, then the host closes the dialog when the work is done.
for (const id of ['dialog-week', 'dialog-season']) {
  const d = dialog(id);
  d.addEventListener('dialog-confirm', () => {
    show(`dialog-confirm from "${d.heading}": simulating...`);
    d.busy = true;
    setTimeout(() => {
      d.busy = false;
      d.close();
      show(`"${d.heading}" done.`);
    }, 2000);
  });
}

// Form content: the host reads the slotted checkbox on confirm.
const start = dialog('dialog-start');
start.addEventListener('dialog-confirm', () => {
  const copy = document.getElementById('copy-season') as WACTCheckbox;
  show(`dialog-confirm: start season, copy from 2025 = ${copy.checked}`);
  start.close();
});

// Single action: the confirm opens the browser's file picker.
const reopen = dialog('dialog-reopen');
const picker = document.getElementById('reopen-file') as HTMLInputElement;
reopen.addEventListener('dialog-confirm', () => {
  reopen.close();
  picker.click();
});
picker.addEventListener('change', () => {
  show(`Chose ${picker.files?.[0]?.name ?? 'nothing'}`);
  picker.value = '';
});

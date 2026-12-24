import '../register.js';
import type { TableRowActivateDetail, TableSortChangeDetail } from '../components/wact-table.js';

await customElements.whenDefined('wact-table');

const log = document.getElementById('event-log');
const show = (text: string): void => {
  if (log) log.textContent = text;
};

document.addEventListener('sort-change', (e) => {
  const { column, direction } = (e as CustomEvent<TableSortChangeDetail>).detail;
  show(`sort-change: column ${column}, ${direction}`);
});

// The demo logs row activations instead of following their links.
document.addEventListener('row-activate', (e) => {
  e.preventDefault();
  const row = e.target as HTMLElement;
  const { href } = (e as CustomEvent<TableRowActivateDetail>).detail;
  const label = row.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  show(`row-activate: ${label}${href ? ` (${href})` : ''}`);
});

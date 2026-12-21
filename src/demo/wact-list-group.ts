import '../register.js';

await customElements.whenDefined('wact-list-group');

const log = document.getElementById('event-log');
const show = (text: string): void => {
  if (log) log.textContent = text;
};

document.addEventListener('item-activate', (e) => {
  show(`item-activate: ${(e.target as HTMLElement).dataset.name ?? ''}`);
});

for (const button of document.querySelectorAll<HTMLElement>('wact-button[slot="action"]')) {
  button.addEventListener('click', () => show(`action: ${button.dataset.name ?? ''}`));
}

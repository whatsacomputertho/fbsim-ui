import '../register.js';

await customElements.whenDefined('wact-list-item');

const log = document.getElementById('event-log');

document.addEventListener('item-activate', (e) => {
  const item = e.target as HTMLElement;
  if (log) log.textContent = `item-activate: ${item.dataset.name ?? ''}`;
});

import '../register.js';

await customElements.whenDefined('wact-section');

const log = document.getElementById('event-log');

for (const link of document.querySelectorAll<HTMLAnchorElement>('a[slot="action"]')) {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    if (log) log.textContent = `action: ${link.dataset.name ?? ''}`;
  });
}

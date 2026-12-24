import '../register.js';
import type { TabChangeDetail } from '../components/wact-tabs.js';

await customElements.whenDefined('wact-tabs');

const log = document.getElementById('event-log');
const groupingPanel = document.getElementById('grouping-panel');

document.addEventListener('tab-change', (event) => {
  const { value } = (event as CustomEvent<TabChangeDetail>).detail;
  const bar = event.target as HTMLElement;
  if (log)
    log.textContent = `tab-change: { value: "${value}" } from "${bar.getAttribute('aria-label') ?? ''}"`;
  if (bar.id === 'grouping' && groupingPanel) {
    groupingPanel.innerHTML = `<p>Standings grouped by ${value}.</p>`;
  }
});

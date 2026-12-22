import '../register.js';
import type { BreadcrumbNavigateDetail } from '../components/wact-page-header.js';

await customElements.whenDefined('wact-page-header');

const log = document.getElementById('event-log');

document.addEventListener('breadcrumb-navigate', (event) => {
  const { route } = (event as CustomEvent<BreadcrumbNavigateDetail>).detail;
  if (log) log.textContent = `breadcrumb-navigate: { route: "${route}" }`;
});

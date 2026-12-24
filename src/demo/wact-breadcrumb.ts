import '../register.js';
import { WACTBreadcrumb } from '../components/wact-breadcrumb.js';

await customElements.whenDefined(WACTBreadcrumb.tagName);

const log = document.getElementById('event-log');

// Stand in for wact-page-header: cancel the link and report its route instead.
document.addEventListener('click', (event) => {
  const crumb = event
    .composedPath()
    .find((node): node is WACTBreadcrumb => node instanceof WACTBreadcrumb);
  if (!crumb?.hasAttribute('href')) return;
  event.preventDefault();
  if (log) log.textContent = `Route: "${crumb.href}" (${crumb.label})`;
});

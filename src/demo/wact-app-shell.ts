import '../register.js';
import type { WACTAppShell, NavSelectDetail } from '../components/wact-app-shell.js';

await customElements.whenDefined('wact-app-shell');

const log = document.getElementById('event-log');

// Route in place: cancel the link, mark the chosen item current and show its view.
document.addEventListener('nav-select', (event) => {
  event.preventDefault();
  const { value, href } = (event as CustomEvent<NavSelectDetail>).detail;
  const shell = event.target as WACTAppShell;
  shell.active = value;
  for (const view of shell.querySelectorAll<HTMLElement>('[data-view]')) {
    view.hidden = view.dataset.view !== value;
  }
  if (log)
    log.textContent = `nav-select: { value: "${value}", href: "${href}" } from "${shell.navLabel}"`;
});

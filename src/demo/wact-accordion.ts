import '../register.js';
import type { AccordionToggleDetail } from '../components/wact-accordion.js';

await customElements.whenDefined('wact-accordion');

const log = document.getElementById('toggle-log');
document.addEventListener('accordion-toggle', (e) => {
  const target = e.target as HTMLElement;
  const { open } = (e as CustomEvent<AccordionToggleDetail>).detail;
  if (log)
    log.textContent = `accordion-toggle: "${target.getAttribute('label')}" is now ${open ? 'open' : 'closed'}`;
});

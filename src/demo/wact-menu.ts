import '../register.js';
import type { MenuSelectDetail } from '../components/wact-menu.js';

await customElements.whenDefined('wact-menu');

const log = document.getElementById('event-log');

document.addEventListener('menu-select', (e) => {
  const { value } = (e as CustomEvent<MenuSelectDetail>).detail;
  if (log) log.textContent = `menu-select: ${value}`;
});

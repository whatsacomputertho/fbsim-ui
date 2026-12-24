import '../register.js';
import type { MenuItemActivateDetail } from '../components/wact-menu-item.js';

await customElements.whenDefined('wact-menu-item');

const log = document.getElementById('event-log');

document.addEventListener('menu-item-activate', (e) => {
  if (log)
    log.textContent = `menu-item-activate: ${(e as CustomEvent<MenuItemActivateDetail>).detail.value}`;
});

// Demo only: a minimal stand-in for wact-menu's focus handling, so the focus state can be tried.
for (const menu of document.querySelectorAll<HTMLElement>('.menu')) {
  const items = Array.from(menu.querySelectorAll<HTMLElement>('wact-menu-item'));
  const enabled = (): HTMLElement[] => items.filter((item) => !item.hasAttribute('disabled'));
  enabled()[0]?.setAttribute('tabindex', '0');

  menu.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const list = enabled();
    const index = list.indexOf(document.activeElement as HTMLElement);
    const next = list[(index + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length];
    e.preventDefault();
    for (const item of items) item.setAttribute('tabindex', item === next ? '0' : '-1');
    next.focus();
  });
}

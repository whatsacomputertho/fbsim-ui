import '../register.js';

// Log each dismiss; the "keep" ribbon cancels its own, so it stays.
const log = document.getElementById('event-log') as HTMLElement;
document.addEventListener('ribbon-dismiss', (e) => {
  const ribbon = e.target as HTMLElement;
  const keep = ribbon.id === 'keep';
  if (keep) e.preventDefault();
  log.textContent = `ribbon-dismiss from "${ribbon.textContent?.trim()}"${keep ? ' (cancelled)' : ''}`;
});

import '../register.js';
import type { WACTButton } from '../components/wact-button.js';
import type { WACTEmptyState } from '../components/wact-empty-state.js';

await customElements.whenDefined('wact-empty-state');

const MIN_TEAMS = 4;

const log = document.getElementById('event-log');
const state = document.getElementById('schedule-state') as WACTEmptyState;
const generate = document.getElementById('generate') as WACTButton;
const count = document.getElementById('team-count');
let teams = 0;

const render = (): void => {
  const missing = MIN_TEAMS - teams;
  generate.disabled = missing > 0;
  state.message =
    missing <= 0
      ? 'No schedule yet'
      : teams === 0
        ? `Add at least ${MIN_TEAMS} teams to generate a schedule`
        : `Add ${missing} more team${missing === 1 ? '' : 's'} to generate a schedule`;
  if (count) count.textContent = `${teams} team${teams === 1 ? '' : 's'}`;
};

document.getElementById('add-team')?.addEventListener('click', () => {
  teams += 1;
  render();
});
document.getElementById('reset-teams')?.addEventListener('click', () => {
  teams = 0;
  render();
});

// Log clicks on any empty-state action.
document.addEventListener('click', (e) => {
  const target = e.target as HTMLElement;
  const action = target.closest('[slot="action"]');
  if (action && log) log.textContent = `Clicked "${action.textContent?.trim()}"`;
});

render();

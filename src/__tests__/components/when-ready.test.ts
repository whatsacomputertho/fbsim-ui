import { describe, it, expect } from 'vitest';
import '../../register.js';

/** Components whose ready promise used to be replaced on connect, stranding earlier callers. */
const TAGS = [
  'wact-box-score',
  'wact-button',
  'wact-feedback-ribbon',
  'wact-field-display',
  'wact-final-score-sim',
  'wact-game-context',
  'wact-game-log',
  'wact-game-sim',
  'wact-matchup-config',
  'wact-matchup-select',
  'wact-nav',
  'wact-playback-controls',
  'wact-scoreboard',
  'wact-team-config',
  'wact-team-select',
];

describe('whenReady() called before the element is connected', () => {
  it.each(TAGS)('%s resolves once it is connected', async (tag) => {
    expect(customElements.get(tag)).toBeDefined();
    const el = document.createElement(tag) as HTMLElement & { whenReady(): Promise<void> };
    const ready = el.whenReady();
    document.body.append(el);
    const outcome = await Promise.race([
      ready.then(() => 'ready'),
      new Promise((resolve) => setTimeout(() => resolve('timed out'), 500)),
    ]);
    el.remove();
    expect(outcome).toBe('ready');
  });
});

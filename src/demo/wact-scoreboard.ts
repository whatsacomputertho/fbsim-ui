import '../register.js';
import type { GameContext } from '@whatsacomputertho/fbsim-core/web';
import type { WACTScoreboard } from '../components/wact-scoreboard.js';
import { initFbsimCore } from '../services/fbsim-core.js';

const [core] = await Promise.all([initFbsimCore(), customElements.whenDefined('wact-scoreboard')]);
const scoreboard = (id: string): WACTScoreboard => document.getElementById(id) as WACTScoreboard;

// fbsim-core's opening context, moved on to a moment in the third quarter.
const opening = core.createGameContext() as GameContext;
scoreboard('live').context = {
  ...opening,
  home_score: 21,
  away_score: 14,
  quarter: 3,
  half_seconds: 1524,
  home_possession: true,
  yard_line: 35,
  down: 2,
  distance: 8,
};
scoreboard('pregame').context = opening;

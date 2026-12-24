import type { GameContext } from '@whatsacomputertho/fbsim-core/web';
import { quarterSecondsLeft } from './core-stand-ins.js';

/*
 * How a game's period, clock and downs read, the same in every component that shows a game in
 * progress (the scoreboard, the matchup card). The numbers come from fbsim-core's GameContext.
 */

/** The regulation quarters; any period after these is overtime. */
const REGULATION_QUARTERS = 4;

/** "6:42": minutes and zero-padded seconds. */
export function clockText(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** The period as shown: "Q3", then "OT", "OT2" after regulation. */
export function periodText(quarter: number): string {
  if (quarter <= REGULATION_QUARTERS) return `Q${quarter}`;
  const overtime = quarter - REGULATION_QUARTERS;
  return overtime === 1 ? 'OT' : `OT${overtime}`;
}

/** The period as read aloud: "quarter 3", then "overtime", "overtime 2". */
export function periodSpoken(quarter: number): string {
  if (quarter <= REGULATION_QUARTERS) return `quarter ${quarter}`;
  const overtime = quarter - REGULATION_QUARTERS;
  return overtime === 1 ? 'overtime' : `overtime ${overtime}`;
}

/** The clock left in the current quarter: "6:42". */
export function quarterClock(context: GameContext): string {
  return clockText(quarterSecondsLeft(context));
}

/** "1st", "2nd", "3rd", "4th". */
export function downText(down: number): string {
  const suffix = down === 1 ? 'st' : down === 2 ? 'nd' : down === 3 ? 'rd' : 'th';
  return `${down}${suffix}`;
}

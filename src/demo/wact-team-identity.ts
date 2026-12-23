import '../register.js';
import { FootballTeam } from '@whatsacomputertho/fbsim-core/web';
import { WACTTeamIdentity } from '../components/wact-team-identity.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTTeamIdentity.tagName)]);

/** A plain shield logo in two colors, as an inline SVG, so the demo needs no image files. */
const shield = (fill: string, stripe: string): string =>
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">` +
      `<path d="M8 1 14 3v5c0 3.5-2.6 6-6 7-3.4-1-6-3.5-6-7V3z" fill="${fill}"/>` +
      `<path d="M7 2.4h2v11.8l-1 .5-1-.5z" fill="${stripe}"/></svg>`,
  );

// The name and abbreviation come from fbsim-core's team; the logo and color from the demo,
// since the core's team has neither yet (doc/fbsim-core-requests.md, request 4).
const team = FootballTeam.fromOveralls('Bears', 'CHI', 70, 60);
for (const el of document.querySelectorAll<WACTTeamIdentity>('wact-team-identity.team')) {
  el.name = team.name;
  if (el.hasAttribute('data-abbreviation')) el.abbreviation = team.shortName;
  el.logo = shield('#1f4e79', '#f2c14e');
  el.color = '#1f4e79';
}
team.free();

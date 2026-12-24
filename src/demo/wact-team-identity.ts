import '../register.js';
import { FootballTeam } from '@whatsacomputertho/fbsim-core/web';
import { WACTTeamIdentity } from '../components/wact-team-identity.js';
import { initFbsimCore } from '../services/fbsim-core.js';
import { shield } from './shared.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTTeamIdentity.tagName)]);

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

import '../register.js';
import { FootballTeam } from '@whatsacomputertho/fbsim-core/web';
import { WACTTeamSkills, type TeamSkills } from '../components/wact-team-skills.js';
import type { FormFieldChangeDetail } from '../components/wact-form-field.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTTeamSkills.tagName)]);

// Teams built by fbsim-core, one per panel with its own overalls (fbsim-core gives every skill
// of a group its overall); the component takes the team object as it is.
for (const el of document.querySelectorAll<WACTTeamSkills>('wact-team-skills.skills')) {
  const panelTeam = FootballTeam.fromOveralls(
    'Bears',
    'CHI',
    Number(el.dataset.offense),
    Number(el.dataset.defense),
  );
  el.value = panelTeam;
  panelTeam.free();
}

// A team's skills with one coach value out of range, as a hand-edited file might hold. The check
// runs from a button: reporting on load would move focus and scroll the page.
const team = FootballTeam.fromOveralls('Bears', 'CHI', 70, 60);
const invalid = document.getElementById('invalid') as WACTTeamSkills;
const skills = team.toJSON() as TeamSkills;
skills.coach.risk_taking = 140;
invalid.value = skills;
team.free();
document.getElementById('check')?.addEventListener('click', () => invalid.reportValidity());

const log = document.getElementById('event-log') as HTMLElement;
document.addEventListener('field-change', (e) => {
  const { name, valueAsNumber } = (e as CustomEvent<FormFieldChangeDetail>).detail;
  log.textContent = `field-change { name: "${name}", valueAsNumber: ${valueAsNumber} }`;
});

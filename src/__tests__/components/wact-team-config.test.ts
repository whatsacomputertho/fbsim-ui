import { describe, it, expect, beforeAll, beforeEach, afterEach } from 'vitest';
import { FootballTeam } from '@whatsacomputertho/fbsim-core/web';
import { WACTTeamConfig } from '../../components/wact-team-config.js';
import { WACTTeamSkills } from '../../components/wact-team-skills.js';
import { WACTAccordion } from '../../components/wact-accordion.js';
import { WACTFormField } from '../../components/wact-form-field.js';
import { WACTRatingField } from '../../components/wact-rating-field.js';
import { WACTIcon } from '../../components/wact-icon.js';

/** A team file as fbsim-core writes it, with the UI's logo and color. */
function teamFile(extra: Record<string, unknown> = {}): Record<string, unknown> {
  const team = FootballTeam.fromOveralls('Bears', 'CHI', 80, 30);
  const json = team.toJSON() as Record<string, unknown>;
  team.free();
  return { ...json, ...extra };
}

describe('WACTTeamConfig', () => {
  let el: WACTTeamConfig;

  const skills = (): WACTTeamSkills =>
    el.root.getElementById('team-config__skills') as unknown as WACTTeamSkills;
  const error = (): HTMLElement => el.root.getElementById('team-config__error') as HTMLElement;
  const load = (data: unknown): Promise<void> =>
    (el as unknown as { loadTeam(data: unknown): Promise<void> }).loadTeam(data);
  /** Loads a file through the file input, as the user would. */
  const choose = async (text: string): Promise<void> => {
    const input = el.root.getElementById('team-config__file-input') as HTMLInputElement;
    const file = new File([text], 'team.json', { type: 'application/json' });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    await (
      el as unknown as { handleFileChange(input: HTMLInputElement): Promise<void> }
    ).handleFileChange(input);
  };

  beforeAll(() => {
    for (const ctor of [
      WACTTeamConfig,
      WACTTeamSkills,
      WACTAccordion,
      WACTFormField,
      WACTRatingField,
      WACTIcon,
    ]) {
      if (!customElements.get(ctor.tagName)) customElements.define(ctor.tagName, ctor);
    }
  });

  beforeEach(async () => {
    el = document.createElement('wact-team-config') as WACTTeamConfig;
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    el.remove();
  });

  it('should have the correct tag name', () => {
    expect(WACTTeamConfig.tagName).toBe('wact-team-config');
  });

  it('starts with fbsim-core’s default team’s skills', () => {
    const defaults = new FootballTeam();
    const json = defaults.toJSON();
    defaults.free();
    const config = el.teamConfig;
    expect(config.name).toBe('Home Team');
    expect(config.short_name).toBe('HOME');
    expect(config.offense).toEqual(json.offense);
    expect(config.defense).toEqual(json.defense);
    expect(config.coach).toEqual(json.coach);
  });

  it('shows the skills in a wact-team-skills, every group open', () => {
    expect(skills().value).not.toBeNull();
    expect(skills().getAttribute('open')).toBe('offense defense coach');
  });

  it('reads the names and skills as edited', () => {
    (el.root.getElementById('team-config__name') as HTMLInputElement).value = 'Eagles';
    const passing = skills().root.querySelector('[data-skill="offense.passing"]') as HTMLElement;
    passing.setAttribute('value', '85');
    const config = el.teamConfig;
    expect(config.name).toBe('Eagles');
    expect(config.offense.passing).toBe(85);
  });

  it('switches between home and away', () => {
    const header = el.root.getElementById('team-config__header-label') as HTMLElement;
    el.away = true;
    expect(header.textContent).toBe('Away');
    expect(el.teamConfig.short_name).toBe('AWAY');
    el.away = false;
    expect(header.textContent).toBe('Home');
  });

  it('sets up the away side when created with the attribute', async () => {
    const away = document.createElement('wact-team-config') as WACTTeamConfig;
    away.setAttribute('away', '');
    document.body.appendChild(away);
    await away.whenReady();
    expect(away.teamConfig.name).toBe('Away Team');
    away.remove();
  });

  it('loads a team file that fbsim-core accepts, with its logo and color', async () => {
    const data = teamFile({ logo: 'https://example.com/bears.png', color: '#0b162a' });
    await load(data);
    const config = el.teamConfig;
    expect(config.name).toBe('Bears');
    expect(config.short_name).toBe('CHI');
    expect(config.offense).toEqual(data.offense);
    expect(config.color).toBe('#0b162a');
    expect(el.logo).toBe('https://example.com/bears.png');
  });

  it('keeps everything when fbsim-core rejects a file, and says why', async () => {
    const before = el.teamConfig;
    await choose(JSON.stringify({ name: 'Bears', offense: { passing: 77 } }));
    expect(el.teamConfig).toEqual(before);
    expect(error().hidden).toBe(false);
    expect(error().textContent).toContain('team.json');
  });

  it('reports a file that is not JSON', async () => {
    await choose('{ not json');
    expect(error().textContent).toBe('Failed to load "team.json": invalid JSON format.');
  });

  it('clears the error after a good file', async () => {
    await choose('{ not json');
    await choose(JSON.stringify(teamFile()));
    expect(error().hidden).toBe(true);
    expect(el.teamConfig.name).toBe('Bears');
  });

  it('does not show a logo from a file that is not an image address', async () => {
    await load(teamFile({ logo: 'javascript:alert(1)' }));
    expect(el.logo).toBe('');
  });

  it('ignores a color that is not a #rrggbb value', async () => {
    const before = el.teamConfig.color;
    await load(teamFile({ color: 'red; background: url(x)' }));
    expect(el.teamConfig.color).toBe(before);
  });

  it('should return logo URL', () => {
    expect(el.logo).toBe('https://official-flc.com/img/default-club-picture.png');
  });

  it('should have away as an observed attribute', () => {
    expect(WACTTeamConfig.observedAttributes).toContain('away');
  });
});

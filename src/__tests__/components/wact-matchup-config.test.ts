import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { WACTTeamSkills } from '../../components/wact-team-skills.js';
import { WACTAccordion } from '../../components/wact-accordion.js';
import { WACTRatingField } from '../../components/wact-rating-field.js';
import { seasonFixture } from '../fixtures/league.js';

const fixture = seasonFixture();
const matchup = fixture.pending[0];
const homeTeam = fixture.teams.get(matchup.home_team)!;
const awayTeam = fixture.teams.get(matchup.away_team)!;
import { WACTTeamConfig } from '../../components/wact-team-config.js';
import { WACTMatchupConfig } from '../../components/wact-matchup-config.js';

describe('WACTMatchupConfig', () => {
  let el: WACTMatchupConfig;

  beforeEach(async () => {
    for (const ctor of [WACTTeamConfig, WACTTeamSkills, WACTAccordion, WACTRatingField]) {
      if (!customElements.get(ctor.tagName)) customElements.define(ctor.tagName, ctor);
    }
    if (!customElements.get('wact-matchup-config')) {
      customElements.define('wact-matchup-config', WACTMatchupConfig);
    }
    el = document.createElement('wact-matchup-config') as WACTMatchupConfig;
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    el.remove();
  });

  it('should have the correct tag name', () => {
    expect(WACTMatchupConfig.tagName).toBe('wact-matchup-config');
  });

  it('should create a shadow root', () => {
    expect(el.root).toBeDefined();
    expect(el.root.mode).toBe('open');
  });

  it('should contain two wact-team-config elements', () => {
    const teamConfigs = el.root.querySelectorAll('wact-team-config');
    expect(teamConfigs.length).toBe(2);
  });

  it('should return matchup config with home and away properties', () => {
    // Note: inner wact-team-config elements created from template innerHTML
    // are not fully upgraded in happy-dom, so .teamConfig returns undefined.
    // The TeamConfig shape is verified in wact-team-config.test.ts.
    const config = el.matchupConfig;
    expect(config).toHaveProperty('home');
    expect(config).toHaveProperty('away');
  });

  it('should mark away team-config with away attribute', () => {
    const away = el.root.getElementById('matchup-config__away');
    expect(away).not.toBeNull();
    expect(away?.hasAttribute('away')).toBe(true);
  });

  it('should contain home and away team-config elements', () => {
    const home = el.root.getElementById('matchup-config__home');
    const away = el.root.getElementById('matchup-config__away');
    expect(home).not.toBeNull();
    expect(away).not.toBeNull();
  });

  describe('season use', () => {
    const side = (name: 'home' | 'away'): WACTTeamConfig =>
      el.root.getElementById(`matchup-config__${name}`) as WACTTeamConfig;
    const note = (): HTMLElement => el.root.getElementById('matchup-config__note') as HTMLElement;

    it('locks both teams and shows the note when locked', () => {
      expect(note().hidden).toBe(true);
      el.locked = true;
      expect(side('home').hasAttribute('locked')).toBe(true);
      expect(side('away').hasAttribute('locked')).toBe(true);
      expect(note().hidden).toBe(false);
      expect(note().textContent).toContain('only colors can be changed');
      el.locked = false;
      expect(side('home').hasAttribute('locked')).toBe(false);
      expect(note().hidden).toBe(true);
    });

    it('sets and reads each team', () => {
      el.homeTeam = homeTeam;
      el.awayTeam = awayTeam;
      expect(el.matchupConfig.home.name).toBe(homeTeam.name);
      expect(el.matchupConfig.away.short_name).toBe(awayTeam.short_name);
      expect(el.matchupConfig.home.color).toBe(homeTeam.color);
      expect((el.awayTeam as { name: string }).name).toBe(awayTeam.name);
    });

    it("shows each team's record beside its heading", () => {
      const record = fixture.records.get(matchup.home_team)!;
      el.homeRecord = record;
      expect(side('home').getAttribute('record')).toBe(
        `${record.wins}-${record.losses}-${record.ties}`,
      );
      expect(el.homeRecord).toEqual(record);
      expect(side('away').hasAttribute('record')).toBe(false);
      el.homeRecord = null;
      expect(side('home').hasAttribute('record')).toBe(false);
    });

    it('passes heading-level to both teams', () => {
      el.setAttribute('heading-level', '3');
      expect(side('home').getAttribute('heading-level')).toBe('3');
      expect(side('away').getAttribute('heading-level')).toBe('3');
      el.removeAttribute('heading-level');
      expect(side('home').hasAttribute('heading-level')).toBe(false);
    });
  });
});

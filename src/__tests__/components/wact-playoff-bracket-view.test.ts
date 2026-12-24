import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LeagueSeason } from '@whatsacomputertho/fbsim-core/web';
import type { LeagueSeasonPlayoffs } from '@whatsacomputertho/fbsim-core/web';
import '../../register.js';
import type { WACTPlayoffBracketView } from '../../views/wact-playoff-bracket-view.js';
import type { WACTBracket } from '../../components/wact-bracket.js';
import type { WACTBracketMatchup } from '../../components/wact-bracket-matchup.js';
import type { WACTMatchupCard } from '../../components/wact-matchup-card.js';
import type { WACTSelect } from '../../components/wact-select.js';
import { playoffsFixture } from '../fixtures/league.js';
import type { PlayoffSeason } from '../fixtures/league.js';

// The bracket view as the page drives it, on playoffs generated and played by fbsim-core. Four
// teams: Bears (1) beat Vikings (4) in the first semifinal; Lions (2) host Packers (3). With
// conferences: Packers (1) beat Bears (2) in the East final; Steelers (1) host Patriots (2).
const fixture = playoffsFixture();
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('WACTPlayoffBracketView', () => {
  let el: WACTPlayoffBracketView;

  const part = <T extends Element = HTMLElement>(id: string): T =>
    el.root.getElementById(`playoff-bracket-view__${id}`) as unknown as T;
  const routes: string[] = [];
  const onNavigate = (e: Event): void => {
    routes.push((e as CustomEvent<{ route: string }>).detail.route);
  };

  const show = async (
    season: PlayoffSeason = fixture.combined,
    playoffs: LeagueSeasonPlayoffs = season.started,
  ): Promise<void> => {
    el.weeks = season.weeks;
    el.teams = season.teams;
    el.conferences = season.conferences;
    el.playoffs = playoffs;
    await flush();
  };

  const bracket = (): WACTBracket => part('expanded').querySelector('wact-bracket') as WACTBracket;
  /** The boxes of a round element, in bracket order. */
  const boxes = (round: Element): WACTBracketMatchup[] =>
    Array.from(round.querySelectorAll('wact-bracket-matchup'));
  const rounds = (parent: Element): Element[] =>
    Array.from(parent.children).filter((child) => child.localName === 'wact-bracket-round');
  const cards = (): WACTMatchupCard[] =>
    Array.from(part('lists').querySelectorAll('wact-matchup-card'));

  beforeEach(async () => {
    routes.length = 0;
    document.addEventListener('breadcrumb-navigate', onNavigate);
    el = document.createElement('wact-playoff-bracket-view') as WACTPlayoffBracketView;
    el.setAttribute('year', String(fixture.year));
    el.setAttribute('phase', 'playoffs');
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    document.removeEventListener('breadcrumb-navigate', onNavigate);
    el.remove();
  });

  it('shows placeholders, busy, until the conferences and playoffs are set too', async () => {
    el.weeks = fixture.combined.weeks;
    el.teams = fixture.combined.teams;
    el.conferences = [];
    await flush();
    expect(part('body').getAttribute('aria-busy')).toBe('true');
    expect(part('skeleton').hidden).toBe(false);
    expect(part('expanded').hidden).toBe(true);
  });

  describe('one bracket', () => {
    it('says which round is being played', async () => {
      await show();
      const header = part('header');
      expect(header.getAttribute('heading')).toBe('Playoff Bracket');
      expect(header.getAttribute('subheading')).toBe('2025 Season · Semifinals — In Progress');
      await show(fixture.combined, fixture.combined.pending);
      expect(header.getAttribute('subheading')).toBe('2025 Season · Semifinals — Not Started');
    });

    it('draws the rounds in bracket order with the champion slot', async () => {
      await show();
      const outer = bracket();
      expect(outer.championLabel).toBe('Champion');
      const [semis, final] = rounds(outer);
      expect(semis.getAttribute('label')).toBe('Semifinals');
      expect(final.getAttribute('label')).toBe('Championship');

      const [top, bottom] = boxes(semis);
      expect(top.awayTeam?.name).toBe('Vikings');
      expect(top.homeTeam?.name).toBe('Bears');
      expect(top.getAttribute('away-seed')).toBe('4');
      expect(top.getAttribute('home-seed')).toBe('1');
      expect(top.matchup?.context.game_over).toBe(true);
      expect(bottom.awayTeam?.name).toBe('Packers');
      expect(bottom.homeTeam?.name).toBe('Lions');
      expect(top.hasAttribute('preview')).toBe(false);
      expect(top.hasAttribute('away-conference')).toBe(false);

      // The winner moves on; the other side is not known yet, and the game does not exist.
      const [championship] = boxes(final);
      expect(championship.matchup).toBeNull();
      expect(championship.awayTeam?.name).toBe('Bears');
      expect(championship.getAttribute('away-seed')).toBe('1');
      expect(championship.homeTeam).toBeNull();
      expect(championship.hasAttribute('preview')).toBe(true);
    });

    it("opens a game's matchup view", async () => {
      await show();
      const [semis] = rounds(bracket());
      boxes(semis)[1].dispatchEvent(new CustomEvent('matchup-open', { bubbles: true }));
      expect(routes).toEqual(['/league/seasons/2025/playoffs/rounds/1/matchups/1']);
    });

    it('shows one round at a time as tabs when compact', async () => {
      await show();
      const tabs = part('rounds');
      expect(tabs.hidden).toBe(false);
      expect(part('bracket').hidden).toBe(true);
      expect(Array.from(tabs.children).map((tab) => tab.textContent)).toEqual([
        'Semifinals',
        'Championship',
      ]);
      expect(tabs.getAttribute('selected')).toBe('0');
      const list = part('lists').querySelector('wact-matchup-list') as HTMLElement;
      expect(list.getAttribute('label')).toBe('Semifinals');
      expect(list.getAttribute('meta')).toBe('1 of 2 final');
      expect(cards().map((card) => card.homeTeam?.name)).toEqual(['Bears', 'Lions']);

      cards()[0].dispatchEvent(new CustomEvent('matchup-open', { bubbles: true }));
      expect(routes).toEqual(['/league/seasons/2025/playoffs/rounds/1/matchups/0']);

      tabs.dispatchEvent(new CustomEvent('tab-change', { bubbles: true, detail: { value: '1' } }));
      await flush();
      const next = part('lists').querySelector('wact-matchup-list') as HTMLElement;
      expect(next.getAttribute('label')).toBe('Championship');
      expect(next.hasAttribute('meta')).toBe(false);
      expect(cards()).toHaveLength(1);
      expect(cards()[0].hasAttribute('preview')).toBe(true);
    });

    it('says when the playoffs have not started', async () => {
      const season = new LeagueSeason();
      await show(fixture.combined, season.playoffs as LeagueSeasonPlayoffs);
      season.free();
      expect(part('empty').hidden).toBe(false);
      expect(part('expanded').hidden).toBe(true);
      expect(part('compact').hidden).toBe(true);
    });
  });

  describe('conference brackets', () => {
    it('nests a bracket per conference feeding the winners bracket', async () => {
      await show(fixture.conferences);
      expect(part('header').getAttribute('subheading')).toBe(
        '2 Conferences · 2025 Season · Conference Finals — In Progress',
      );
      const outer = bracket();
      const nested = Array.from(outer.children).filter(
        (child) => child.localName === 'wact-bracket',
      ) as WACTBracket[];
      expect(nested.map((b) => b.label)).toEqual(['East Conference', 'West Conference']);
      expect(rounds(nested[0])[0].getAttribute('label')).toBe('Conference Final');

      const [winners] = rounds(outer);
      expect(winners.getAttribute('label')).toBe('Winners Bracket');
      const [box] = boxes(winners);
      expect(box.awayTeam?.name).toBe('Packers');
      expect(box.getAttribute('away-conference')).toBe('East');
      expect(box.homeTeam).toBeNull();
      expect(box.getAttribute('home-placeholder')).toBe('West champion');
    });

    it("routes a conference game by its conference's bracket", async () => {
      await show(fixture.conferences);
      const west = Array.from(bracket().children).find(
        (child) => (child as WACTBracket).label === 'West Conference',
      ) as Element;
      boxes(rounds(west)[0])[0].dispatchEvent(new CustomEvent('matchup-open', { bubbles: true }));
      expect(routes).toEqual(['/league/seasons/2025/playoffs/conferences/1/rounds/1/matchups/0']);
    });

    it('chooses the bracket in a select when compact', async () => {
      await show(fixture.conferences);
      const select = part<WACTSelect>('bracket');
      expect(select.hidden).toBe(false);
      expect(part('rounds').hidden).toBe(true);
      expect(Array.from(select.children).map((option) => option.textContent)).toEqual([
        'East Conference',
        'West Conference',
        'Winners Bracket',
      ]);
      expect(select.value).toBe('0');
      expect(cards().map((card) => card.homeTeam?.name)).toEqual(['Packers']);
      expect(part('lists').textContent).toContain(
        'The East champion advances to the winners bracket.',
      );

      select.dispatchEvent(
        new CustomEvent('field-change', { bubbles: true, detail: { value: 'winners' } }),
      );
      await flush();
      const list = part('lists').querySelector('wact-matchup-list') as HTMLElement;
      expect(list.getAttribute('label')).toBe('Winners Bracket');
      expect(cards()[0].getAttribute('home-placeholder')).toBe('West champion');
      expect(part('lists').textContent).toContain('Conference champions meet here.');
    });
  });

  it('tags each team with its conference in a bracket across conferences', async () => {
    await show(fixture.crossConference);
    expect(part('header').getAttribute('subheading')).toBe(
      '2 Conferences · Combined bracket · 2025 Season · Semifinals — In Progress',
    );
    const [top] = boxes(rounds(bracket())[0]);
    expect(top.getAttribute('away-conference')).toBe('East');
    expect(top.getAttribute('home-conference')).toBe('East');
    expect(top.getAttribute('home-seed')).toBe('1');
  });
});

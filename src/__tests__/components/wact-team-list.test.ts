import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { FootballTeam, LeagueSeason, Rng } from '@whatsacomputertho/fbsim-core/web';
import type { LeagueTeamRecord } from '@whatsacomputertho/fbsim-core/web';
import {
  WACTTeamList,
  type TeamListGroup,
  type TeamListGroupDetail,
  type TeamListTeam,
  type TeamListTeamOpenDetail,
} from '../../components/wact-team-list.js';
import { WACTList } from '../../components/wact-list.js';
import { WACTListGroup } from '../../components/wact-list-group.js';
import { WACTListItem } from '../../components/wact-list-item.js';
import { WACTTeamIdentity } from '../../components/wact-team-identity.js';
import { WACTButton } from '../../components/wact-button.js';
import { WACTCard } from '../../components/wact-card.js';
import { WACTEmptyState } from '../../components/wact-empty-state.js';
import { WACTIcon } from '../../components/wact-icon.js';
import { WACTSection } from '../../components/wact-section.js';
import { WACTTeamMark } from '../../components/wact-team-mark.js';

// A season scheduled and played by fbsim-core; the list takes its teams and standings as they
// are. Casts: these bindings return `any` (doc/fbsim-core-requests.md, request 3).
const NAMES = ['Bears', 'Lions', 'Packers', 'Vikings'];
const rng = Rng.fromSeed(21n);
const season = new LeagueSeason();
NAMES.forEach((name, id) =>
  season.addTeam(id, FootballTeam.fromOveralls(name, name.slice(0, 3), 50 + id * 5, 60)),
);
season.generateSchedule(
  {
    weeks: 3,
    shift: undefined,
    permute: undefined,
    division_games: undefined,
    conference_games: undefined,
    cross_conference_games: undefined,
  },
  rng,
);
season.simWeek(0, rng);
const TEAMS = season.teams as Map<number, FootballTeam>;
const STANDINGS = season.standings as [number, LeagueTeamRecord][];
season.free();
rng.free();

/** The teams in standings order, with their records. */
const RANKED: TeamListTeam[] = STANDINGS.map(([id, record]) => ({
  id,
  team: TEAMS.get(id),
  record,
}));
const recordText = (r: LeagueTeamRecord): string => `${r.wins}-${r.losses}-${r.ties}`;

const GROUPS: TeamListGroup[] = [
  { id: 'conference:0', label: 'Default Conference', teams: RANKED.slice(0, 2) },
  { id: 'conference:1', label: 'East Conference', teams: RANKED.slice(2) },
];

describe('WACTTeamList', () => {
  let el: WACTTeamList;

  beforeAll(() => {
    for (const ctor of [
      WACTTeamList,
      WACTList,
      WACTListGroup,
      WACTListItem,
      WACTTeamIdentity,
      WACTButton,
      WACTCard,
      WACTEmptyState,
      WACTIcon,
      WACTSection,
      WACTTeamMark,
    ]) {
      if (!customElements.get(ctor.tagName)) customElements.define(ctor.tagName, ctor);
    }
  });

  afterEach(() => {
    el?.remove();
  });

  const create = async (setup: (list: WACTTeamList) => void): Promise<WACTTeamList> => {
    el = document.createElement('wact-team-list') as WACTTeamList;
    setup(el);
    document.body.appendChild(el);
    await el.whenReady();
    return el;
  };

  const items = (root: ParentNode = el.root): HTMLElement[] => [
    ...root.querySelectorAll<HTMLElement>('wact-list-item'),
  ];
  const groups = (): HTMLElement[] => [...el.root.querySelectorAll<HTMLElement>('wact-list-group')];
  const identityOf = (item: Element): WACTTeamIdentity =>
    item.querySelector('wact-team-identity') as WACTTeamIdentity;
  const buttons = (root: ParentNode): HTMLElement[] => [
    ...root.querySelectorAll<HTMLElement>('wact-button'),
  ];
  const emptyMessage = (root: ParentNode = el.root): string | null =>
    root.querySelector('wact-empty-state')?.getAttribute('message') ?? null;

  it('should have the correct tag name', () => {
    expect(WACTTeamList.tagName).toBe('wact-team-list');
  });

  describe('flat', () => {
    it('lists every team in a named list, with no group bars', async () => {
      await create((l) => (l.teams = RANKED));
      expect(groups()).toHaveLength(0);
      const list = el.root.querySelector('wact-list') as HTMLElement;
      expect(list.getAttribute('aria-label')).toBe('Teams');
      expect(items().map((i) => Number(i.dataset.teamId))).toEqual(STANDINGS.map(([id]) => id));
    });

    it('shows each team’s identity, record and chevron, as a link', async () => {
      await create((l) => (l.teams = RANKED));
      items().forEach((item, index) => {
        const [id, record] = STANDINGS[index];
        expect(identityOf(item).getAttribute('name')).toBe(NAMES[id]);
        expect(item.querySelector('[slot="trailing"]')?.textContent).toBe(recordText(record));
        expect(item.getAttribute('interactive')).toBe('link');
        expect(item.hasAttribute('chevron')).toBe(true);
      });
    });

    it('puts the supporting line under the name and passes the mark', async () => {
      await create((l) => {
        l.teams = [
          {
            id: 0,
            team: TEAMS.get(0),
            supporting: '1 championship',
            mark: { logo: '/b.svg', color: 'red' },
          },
        ];
      });
      const identity = identityOf(items()[0]);
      expect(identity.getAttribute('meta')).toBe('1 championship');
      expect(identity.getAttribute('logo')).toBe('/b.svg');
      expect(identity.getAttribute('color')).toBe('red');
    });

    it('takes fbsim-core team objects as well as team data', async () => {
      const bears = FootballTeam.fromOveralls('Bears', 'CHI', 70, 60);
      await create((l) => (l.teams = [{ id: 0, team: bears }]));
      bears.free();
      expect(identityOf(items()[0]).getAttribute('name')).toBe('Bears');
      expect(el.teams[0].team?.name).toBe('Bears');
    });

    it('has no trailing record without one, and names a team without data "Team N"', async () => {
      await create((l) => (l.teams = [{ id: 7 }]));
      expect(items()[0].querySelector('[slot="trailing"]')).toBeNull();
      expect(identityOf(items()[0]).getAttribute('name')).toBe('Team 7');
    });

    it('says so when there are no teams', async () => {
      await create((l) => (l.teams = []));
      expect(items()).toHaveLength(0);
      expect(emptyMessage()).toBe('No teams yet');
      el.setAttribute('empty-message', 'Add a team to start');
      expect(emptyMessage()).toBe('Add a team to start');
    });

    it('takes its accessible name from label', async () => {
      await create((l) => {
        l.teams = RANKED;
        l.setAttribute('label', 'League teams');
      });
      expect(el.root.querySelector('wact-list')?.getAttribute('aria-label')).toBe('League teams');
    });
  });

  describe('team-open', () => {
    it('fires with the team id when a row activates', async () => {
      await create((l) => (l.teams = RANKED));
      const events: TeamListTeamOpenDetail[] = [];
      el.addEventListener('team-open', (e) => {
        const event = e as CustomEvent<TeamListTeamOpenDetail>;
        expect(event.bubbles).toBe(true);
        expect(event.composed).toBe(false);
        events.push(event.detail);
      });
      items()[1].dispatchEvent(new CustomEvent('item-activate', { bubbles: true }));
      expect(events).toEqual([{ id: STANDINGS[1][0] }]);
    });
  });

  describe('groups', () => {
    it('puts each group’s teams under its bar', async () => {
      await create((l) => (l.groups = GROUPS));
      expect(groups().map((g) => g.getAttribute('label'))).toEqual([
        'Default Conference',
        'East Conference',
      ]);
      expect(items(groups()[1]).map((i) => Number(i.dataset.teamId))).toEqual(
        GROUPS[1].teams.map((t) => t.id),
      );
    });

    it('has no buttons without the attributes', async () => {
      await create((l) => (l.groups = GROUPS));
      expect(buttons(el.root)).toHaveLength(0);
    });

    it('adds ✎ with group-editable, named for the group, and fires group-edit', async () => {
      await create((l) => {
        l.groups = GROUPS;
        l.groupEditable = true;
      });
      const [edit] = buttons(groups()[1]);
      expect(edit.slot).toBe('action');
      expect(edit.getAttribute('tooltip')).toBe('Edit East Conference');
      expect(edit.querySelector('[aria-hidden="true"]')?.textContent).toBe('✎');
      expect(edit.querySelector('.visually-hidden')?.textContent).toBe('Edit East Conference');
      const events: TeamListGroupDetail[] = [];
      el.addEventListener('group-edit', (e) => events.push((e as CustomEvent).detail));
      edit.click();
      expect(events).toEqual([{ groupId: 'conference:1' }]);
    });

    it('adds the group action, whose name adds the group, and fires group-action', async () => {
      await create((l) => {
        l.groups = GROUPS;
        l.setAttribute('group-action-label', '+ Add Team');
      });
      const [action] = buttons(groups()[0]);
      expect(action.textContent).toBe('+ Add Team (Default Conference)');
      expect(action.querySelector('.visually-hidden')?.textContent).toBe(' (Default Conference)');
      const events: TeamListGroupDetail[] = [];
      el.addEventListener('group-action', (e) => events.push((e as CustomEvent).detail));
      action.click();
      expect(events).toEqual([{ groupId: 'conference:0' }]);
    });

    it('puts ✎ before the group action', async () => {
      await create((l) => {
        l.groups = GROUPS;
        l.groupEditable = true;
        l.setAttribute('group-action-label', '+ Add Team');
      });
      expect(buttons(groups()[0]).map((b) => b.dataset.action)).toEqual(['edit', 'group']);
    });

    it('gives a group without actions its hint instead', async () => {
      await create((l) => {
        l.groups = [
          ...GROUPS,
          {
            id: 'unassigned',
            label: 'Unassigned',
            teams: RANKED.slice(0, 1),
            actions: false,
            hint: 'Tap a team to place it',
          },
        ];
        l.groupEditable = true;
        l.setAttribute('group-action-label', '+ Add Team');
      });
      const unassigned = groups()[2];
      expect(buttons(unassigned)).toHaveLength(0);
      expect(unassigned.querySelector('.hint')?.textContent).toBe('Tap a team to place it');
      expect(buttons(groups()[0])).toHaveLength(2);
      expect(groups()[0].querySelector('.hint')).toBeNull();
    });

    it('shows an empty group with its message, so a new conference is visible', async () => {
      await create((l) => {
        l.groups = [GROUPS[0], { id: 'conference:1', label: 'East Conference', teams: [] }];
        l.setAttribute('group-empty-message', 'No teams yet. Tap a team above to move it here.');
      });
      expect(items(groups()[1])).toHaveLength(0);
      expect(emptyMessage(groups()[1])).toBe('No teams yet. Tap a team above to move it here.');
      expect(groups()[0].querySelector('wact-empty-state')).toBeNull();
    });

    it('clears the flat teams, and the reverse', async () => {
      await create((l) => (l.teams = RANKED));
      el.groups = GROUPS;
      expect(groups()).toHaveLength(2);
      expect(el.teams).toHaveLength(4);
      el.teams = RANKED.slice(0, 1);
      expect(el.groups).toBeNull();
      expect(groups()).toHaveLength(0);
      expect(items()).toHaveLength(1);
    });
  });

  describe('ranked', () => {
    it('shows each team’s position in its group', async () => {
      await create((l) => {
        l.groups = GROUPS;
        l.ranked = true;
      });
      for (const group of groups()) {
        expect(items(group).map((i) => i.querySelector('.rank')?.textContent)).toEqual(['1', '2']);
      }
      expect(items()[0].querySelector('.rank')?.slot).toBe('leading');
      el.ranked = false;
      expect(el.root.querySelector('.rank')).toBeNull();
    });
  });

  describe('limit', () => {
    it('caps the teams in each group', async () => {
      await create((l) => {
        l.groups = GROUPS;
        l.limit = 1;
      });
      expect(groups().map((g) => items(g).length)).toEqual([1, 1]);
      el.setAttribute('limit', 'none');
      expect(el.limit).toBeNull();
      expect(items()).toHaveLength(4);
    });
  });

  describe('focus', () => {
    it("stays on the same team's row when the teams change", async () => {
      await create((l) => (l.teams = RANKED));
      const item = items()[2];
      item.focus();
      expect(el.root.activeElement).toBe(item);
      el.teams = [...RANKED].reverse();
      const focused = el.root.activeElement as HTMLElement;
      expect(focused).not.toBe(item);
      expect(Number(focused.dataset.teamId)).toBe(RANKED[2].id);
    });

    it('stays on the footer button when the list is rebuilt', async () => {
      await create((l) => {
        l.groups = GROUPS;
        l.setAttribute('footer-action-label', '+ Add Conference');
      });
      const footer = el.root.querySelector('.footer-action') as HTMLElement;
      footer.focus();
      expect(el.root.activeElement).toBe(footer);
      el.ranked = true;
      const focused = el.root.activeElement as HTMLElement;
      expect(focused).not.toBe(footer);
      expect(focused.classList.contains('footer-action')).toBe(true);
    });
  });

  describe('footer action', () => {
    it('is a button under the list that fires footer-action', async () => {
      await create((l) => {
        l.groups = GROUPS;
        l.setAttribute('footer-action-label', '+ Add Conference');
      });
      const footer = el.root.querySelector('.footer-action') as HTMLElement;
      expect(footer.tagName.toLowerCase()).toBe('wact-button');
      expect(footer.textContent).toBe('+ Add Conference');
      expect(footer.previousElementSibling?.tagName.toLowerCase()).toBe('wact-list');
      let fired = 0;
      el.addEventListener('footer-action', () => fired++);
      footer.click();
      expect(fired).toBe(1);
    });

    it('is absent without its label', async () => {
      await create((l) => (l.groups = GROUPS));
      expect(el.root.querySelector('.footer-action')).toBeNull();
    });
  });

  describe('layout="grid"', () => {
    const cards = (): HTMLElement[] => [...el.root.querySelectorAll<HTMLElement>('wact-card')];

    const grids = (): HTMLElement[] => [...el.root.querySelectorAll<HTMLElement>('.grid')];
    const sections = (): HTMLElement[] => [
      ...el.root.querySelectorAll<HTMLElement>('wact-section'),
    ];

    it('shows interactive cards in a named list', async () => {
      await create((l) => {
        l.teams = RANKED;
        l.layout = 'grid';
      });
      const [grid] = grids();
      expect(grid.getAttribute('role')).toBe('list');
      expect(grid.getAttribute('aria-label')).toBe('Teams');
      expect([...grid.children].every((c) => c.getAttribute('role') === 'listitem')).toBe(true);
      expect(sections()).toHaveLength(0);
      expect(cards().map((c) => Number(c.dataset.teamId))).toEqual(RANKED.map((t) => t.id));
      expect(cards()[0].getAttribute('interactive')).toBe('link');
    });

    it('keeps groups: a heading, buttons and a grid each, with limit per group', async () => {
      await create((l) => {
        l.groups = GROUPS;
        l.layout = 'grid';
        l.limit = 1;
        l.groupEditable = true;
        l.setAttribute('group-action-label', '+ Add Team');
        l.setAttribute('heading-level', '3');
      });
      expect(groups()).toHaveLength(0);
      expect(sections().map((s) => s.getAttribute('label'))).toEqual(GROUPS.map((g) => g.label));
      expect(sections().every((s) => s.getAttribute('heading-level') === '3')).toBe(true);
      expect(grids().map((g) => g.getAttribute('aria-label'))).toEqual(GROUPS.map((g) => g.label));
      expect(grids().map((g) => g.children.length)).toEqual([1, 1]);
      const actions = sections()[1].querySelector('[slot="action"]') as HTMLElement;
      expect(buttons(actions).map((b) => b.dataset.action)).toEqual(['edit', 'group']);
      const events: TeamListGroupDetail[] = [];
      el.addEventListener('group-action', (e) => events.push((e as CustomEvent).detail));
      buttons(actions)[1].click();
      expect(events).toEqual([{ groupId: GROUPS[1].id }]);
    });

    it('says so in a group with no teams', async () => {
      await create((l) => {
        l.groups = [...GROUPS, { id: 'conference:2', label: 'West Conference', teams: [] }];
        l.layout = 'grid';
      });
      expect(emptyMessage(sections()[2])).toBe('No teams yet');
    });

    it('shows the identity and the record, capped by limit', async () => {
      await create((l) => {
        l.teams = RANKED.map((t) => ({ ...t, supporting: '1 championship' }));
        l.layout = 'grid';
        l.limit = 2;
      });
      expect(cards()).toHaveLength(2);
      expect(identityOf(cards()[0]).getAttribute('meta')).toBe('1 championship');
      expect(cards()[0].querySelector('.record')?.textContent).toBe(recordText(STANDINGS[0][1]));
    });

    it('fires team-open when a card activates', async () => {
      await create((l) => {
        l.teams = RANKED;
        l.layout = 'grid';
      });
      const events: TeamListTeamOpenDetail[] = [];
      el.addEventListener('team-open', (e) => events.push((e as CustomEvent).detail));
      cards()[2].dispatchEvent(new CustomEvent('card-activate', { bubbles: true }));
      expect(events).toEqual([{ id: RANKED[2].id }]);
    });

    it('says so when there are no teams', async () => {
      await create((l) => {
        l.teams = [];
        l.layout = 'grid';
      });
      expect(cards()).toHaveLength(0);
      expect(emptyMessage()).toBe('No teams yet');
    });
  });

  it('copies what it is given', async () => {
    const teams = structuredClone(RANKED);
    await create((l) => (l.teams = teams));
    teams[0].supporting = 'changed';
    expect(el.teams[0].supporting).toBeUndefined();
  });
});

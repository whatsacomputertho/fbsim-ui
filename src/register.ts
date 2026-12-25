import { WACTIcon } from './components/wact-icon.js';
import { WACTButton } from './components/wact-button.js';
import { WACTAccordion } from './components/wact-accordion.js';
import { WACTCard } from './components/wact-card.js';
import { WACTCheckbox } from './components/wact-checkbox.js';
import { WACTDialog } from './components/wact-dialog.js';
import { WACTEmptyState } from './components/wact-empty-state.js';
import { WACTForm } from './components/wact-form.js';
import { WACTFormField } from './components/wact-form-field.js';
import { WACTRatingField } from './components/wact-rating-field.js';
import { WACTList } from './components/wact-list.js';
import { WACTListGroup } from './components/wact-list-group.js';
import { WACTListItem } from './components/wact-list-item.js';
import { WACTMenu } from './components/wact-menu.js';
import { WACTMenuItem } from './components/wact-menu-item.js';
import { WACTSection } from './components/wact-section.js';
import { WACTSelect } from './components/wact-select.js';
import { WACTOption } from './components/wact-option.js';
import { WACTOptgroup } from './components/wact-optgroup.js';
import { WACTSkeleton } from './components/wact-skeleton.js';
import { WACTTable } from './components/wact-table.js';
import { WACTThead } from './components/wact-thead.js';
import { WACTTbody } from './components/wact-tbody.js';
import { WACTTr } from './components/wact-tr.js';
import { WACTTh } from './components/wact-th.js';
import { WACTTd } from './components/wact-td.js';
import { WACTTabs } from './components/wact-tabs.js';
import { WACTTab } from './components/wact-tab.js';
import { WACTAppShell } from './components/wact-app-shell.js';
import { WACTBreadcrumb } from './components/wact-breadcrumb.js';
import { WACTPageHeader } from './components/wact-page-header.js';
import { WACTBracketMatchup } from './components/wact-bracket-matchup.js';
import { WACTBracketRound } from './components/wact-bracket-round.js';
import { WACTBracket } from './components/wact-bracket.js';
import { WACTMatchupCard } from './components/wact-matchup-card.js';
import { WACTMatchupList } from './components/wact-matchup-list.js';
import { WACTMatchupGroups } from './components/wact-matchup-groups.js';
import { WACTPlayoffOptions } from './components/wact-playoff-options.js';
import { WACTPlayoffPicture } from './components/wact-playoff-picture.js';
import { WACTStandingsTable } from './components/wact-standings-table.js';
import { WACTTeamIdentity } from './components/wact-team-identity.js';
import { WACTTeamMark } from './components/wact-team-mark.js';
import { WACTTeamList } from './components/wact-team-list.js';
import { WACTTeamSkills } from './components/wact-team-skills.js';
import { WACTNav } from './components/wact-nav.js';
import { WACTTeamSelect } from './components/wact-team-select.js';
import { WACTMatchupSelect } from './components/wact-matchup-select.js';
import { WACTBoxScore } from './components/wact-box-score.js';
import { WACTFinalScoreSim } from './components/wact-final-score-sim.js';
import { WACTFeedbackRibbon } from './components/wact-feedback-ribbon.js';
import { WACTScoreboard } from './components/wact-scoreboard.js';
import { WACTGameLog } from './components/wact-game-log.js';
import { WACTFieldDisplay } from './components/wact-field-display.js';
import { WACTPlaybackControls } from './components/wact-playback-controls.js';
import { WACTTeamConfig } from './components/wact-team-config.js';
import { WACTMatchupConfig } from './components/wact-matchup-config.js';
import { WACTGameContext } from './components/wact-game-context.js';
import { WACTGameSim } from './components/wact-game-sim.js';
import { WACTConferenceFormView } from './views/wact-conference-form-view.js';
import { WACTConferenceView } from './views/wact-conference-view.js';
import { WACTDivisionAssignView } from './views/wact-division-assign-view.js';
import { WACTMatchupView } from './views/wact-matchup-view.js';
import { WACTPlayoffBracketView } from './views/wact-playoff-bracket-view.js';
import { WACTPlayoffPictureView } from './views/wact-playoff-picture-view.js';
import { WACTPlayoffsStartView } from './views/wact-playoffs-start-view.js';
import { WACTScheduleFormView } from './views/wact-schedule-form-view.js';
import { WACTScheduleView } from './views/wact-schedule-view.js';
import { WACTWeekView } from './views/wact-week-view.js';
import { WACTSeasonTeamFormView } from './views/wact-season-team-form-view.js';
import { WACTSeasonTeamView } from './views/wact-season-team-view.js';
import { WACTSeasonTeamsView } from './views/wact-season-teams-view.js';
import { WACTTeamStatsView } from './views/wact-team-stats-view.js';
import { WACTSeasonDashboardView } from './views/wact-season-dashboard-view.js';
import { WACTSeasonListView } from './views/wact-season-list-view.js';
import { WACTSeasonSettingsView } from './views/wact-season-settings-view.js';
import { WACTStandingsView } from './views/wact-standings-view.js';
import { WACTLeagueTeamView } from './views/wact-league-team-view.js';
import { WACTLeagueTeamsView } from './views/wact-league-teams-view.js';
import { WACTLeagueDashboardView } from './views/wact-league-dashboard-view.js';
import { WACTLeagueHomeView } from './views/wact-league-home-view.js';
import { WACTLeagueSim } from './apps/wact-league-sim.js';

const components = [
  WACTIcon,
  WACTButton,
  WACTAccordion,
  WACTCard,
  WACTCheckbox,
  WACTDialog,
  WACTEmptyState,
  WACTForm,
  WACTFormField,
  WACTRatingField,
  WACTList,
  WACTListGroup,
  WACTListItem,
  WACTMenu,
  WACTMenuItem,
  WACTSection,
  WACTSelect,
  WACTOption,
  WACTOptgroup,
  WACTSkeleton,
  WACTTable,
  WACTThead,
  WACTTbody,
  WACTTr,
  WACTTh,
  WACTTd,
  WACTTabs,
  WACTTab,
  WACTAppShell,
  WACTBreadcrumb,
  WACTPageHeader,
  WACTBracketMatchup,
  WACTBracketRound,
  WACTBracket,
  WACTMatchupCard,
  WACTMatchupList,
  WACTMatchupGroups,
  WACTPlayoffOptions,
  WACTPlayoffPicture,
  WACTStandingsTable,
  WACTTeamIdentity,
  WACTTeamMark,
  WACTTeamList,
  WACTTeamSkills,
  WACTNav,
  WACTTeamSelect,
  WACTMatchupSelect,
  WACTBoxScore,
  WACTFinalScoreSim,
  WACTFeedbackRibbon,
  WACTScoreboard,
  WACTGameLog,
  WACTFieldDisplay,
  WACTPlaybackControls,
  WACTTeamConfig,
  WACTMatchupConfig,
  WACTGameContext,
  WACTGameSim,
  WACTMatchupView,
  WACTConferenceFormView,
  WACTConferenceView,
  WACTDivisionAssignView,
  WACTPlayoffBracketView,
  WACTPlayoffPictureView,
  WACTPlayoffsStartView,
  WACTScheduleFormView,
  WACTScheduleView,
  WACTWeekView,
  WACTSeasonTeamFormView,
  WACTSeasonTeamView,
  WACTSeasonTeamsView,
  WACTTeamStatsView,
  WACTSeasonDashboardView,
  WACTSeasonListView,
  WACTSeasonSettingsView,
  WACTStandingsView,
  WACTLeagueTeamView,
  WACTLeagueTeamsView,
  WACTLeagueDashboardView,
  WACTLeagueHomeView,
  WACTLeagueSim,
] as const;

for (const Component of components) {
  if (!customElements.get(Component.tagName)) {
    customElements.define(Component.tagName, Component);
  }
}

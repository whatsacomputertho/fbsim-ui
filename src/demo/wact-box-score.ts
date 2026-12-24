import { WACTBoxScore } from '../components/wact-box-score.js';

if (!customElements.get(WACTBoxScore.tagName)) {
  customElements.define(WACTBoxScore.tagName, WACTBoxScore);
}

// Each box score's result, as a simulation result would give it.
for (const box of document.querySelectorAll<WACTBoxScore>(WACTBoxScore.tagName)) {
  box.score = {
    home_score: Number(box.dataset.homeScore),
    away_score: Number(box.dataset.awayScore),
  };
}

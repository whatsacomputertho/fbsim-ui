import '../register.js';
import type { WACTCard, CardFileSelectDetail } from '../components/wact-card.js';

await customElements.whenDefined('wact-card');

const log = document.getElementById('event-log');
const show = (text: string): void => {
  if (log) log.textContent = text;
};

document.addEventListener('card-activate', (e) => {
  const card = e.target as WACTCard;
  show(`card-activate: "${card.heading || card.textContent?.trim()}"`);
});

// File card: simulate the host reading and validating the chosen file.
const fileCard = document.getElementById('file-card') as WACTCard | null;
fileCard?.addEventListener('file-select', (e) => {
  const { file } = (e as CustomEvent<CardFileSelectDetail>).detail;
  show(`file-select: ${file.name}`);
  fileCard.status = file.name;
  fileCard.busy = true;
  setTimeout(() => {
    fileCard.busy = false;
    if (file.name.toLowerCase().endsWith('.json')) {
      fileCard.ready = true;
    } else {
      fileCard.error = 'This file is not a FootballSim league file.';
    }
  }, 1500);
});

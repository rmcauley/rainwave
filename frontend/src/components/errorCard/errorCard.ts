import { getErrorText } from '../errorTooltip/errorTooltip';

import './errorCard.css';

function errorCard(apiError: unknown): HTMLElement {
  const card = document.createElement('div');
  card.className = 'error-card';
  const cardContents = document.createElement('div');
  cardContents.className = 'error-card-contents';
  cardContents.textContent = getErrorText(apiError);
  card.appendChild(cardContents);
  return card;
}

export { errorCard };

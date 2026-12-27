import './searchResultMessage.css';

function searchResultMessage(text: string): HTMLElement {
  const el = document.createElement('div');
  el.className = 'search-result-message';
  el.textContent = text;
  return el;
}

export { searchResultMessage };

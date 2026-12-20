import { svgIcon as _svg } from '../../../helpers/svg';
import { $l } from '../../../language';

import './searchList.css';
function searchListTemplate() {
  const v1 = document.createElement('div');
  v1.className = 'search-list';
  const v2 = document.createElement('div');
  v2.className = 'search-list-search-container';
  v1.appendChild(v2);
  const v3 = document.createElement('div');
  v3.className = 'search-list-loading-bar';
  v2.appendChild(v3);
  const v4 = document.createElement('div');
  v4.className = 'search-list-search-container-inner';
  v2.appendChild(v4);
  const v5 = document.createElement('input');
  v5.setAttribute('type', `text`);
  v5.setAttribute('placeholder', $l('Loading...'));
  v5.setAttribute('autocomplete', `off`);
  v5.setAttribute('autocorrect', `off`);
  v5.setAttribute('autocapitalize', `off`);
  v5.setAttribute('spellcheck', `false`);
  v5.className = 'search-list-search-input';
  v4.appendChild(v5);
  const v6 = document.createElement('div');
  v6.className = 'search-list-search-clear-input';
  v4.appendChild(v6);
  const v7 = _svg('rw-clear-input');
  v7.setAttribute('class', `search-list-search-clear-input-icon`);
  v6.appendChild(v7);
  const v8 = document.createElement('div');
  v8.className = 'search-list-list';
  v1.appendChild(v8);
  const v9 = document.createElement('div');
  v9.appendChild(document.createTextNode($l('empty_list')));
  v9.className = 'search-list-message search-list-message-empty';
  v8.appendChild(v9);
  const v10 = document.createElement('div');
  v10.appendChild(document.createTextNode($l('no_search_results')));
  v10.className = 'search-list-message search-list-message-no-results';
  v8.appendChild(v10);
  const v11 = document.createElement('div');
  v11.className = 'search-list-list-contents';
  v8.appendChild(v11);
  const v12 = document.createElement('div');
  v12.className = 'search-list-list-stretcher';
  v8.appendChild(v12);
  return {
    $root: v1,
    loadingBar: v3,
    containerInner: v4,
    searchInput: v5,
    searchClear: v6,
    list: v8,
    noResultMessage: v9,
    noResultSearchActiveMessage: v10,
    listContents: v11,
    stretcher: v12,
  };
}
export { searchListTemplate };

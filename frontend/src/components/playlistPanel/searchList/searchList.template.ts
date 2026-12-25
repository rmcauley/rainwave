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
  v3.className = 'search-list-loading-bar-container';
  v2.appendChild(v3);
  const v4 = document.createElement('div');
  v4.className = 'search-list-loading-bar';
  v3.appendChild(v4);
  const v5 = document.createElement('div');
  v5.className = 'search-list-search-container-inner';
  v2.appendChild(v5);
  const v6 = document.createElement('input');
  v6.setAttribute('type', `text`);
  v6.setAttribute('placeholder', '');
  v6.setAttribute('autocomplete', `off`);
  v6.setAttribute('autocorrect', `off`);
  v6.setAttribute('autocapitalize', `off`);
  v6.setAttribute('spellcheck', `false`);
  v6.className = 'search-list-search-input';
  v5.appendChild(v6);
  const v7 = document.createElement('div');
  v7.className = 'search-list-search-clear-input';
  v5.appendChild(v7);
  const v8 = _svg('rw-clear-input');
  v8.setAttribute('class', `search-list-search-clear-input-icon`);
  v7.appendChild(v8);
  const v9 = document.createElement('div');
  v9.className = 'search-list-list';
  v1.appendChild(v9);
  const v10 = document.createElement('div');
  v10.appendChild(document.createTextNode($l('empty_list')));
  v10.className = 'search-list-message search-list-message-empty';
  v9.appendChild(v10);
  const v11 = document.createElement('div');
  v11.appendChild(document.createTextNode($l('no_search_results')));
  v11.className = 'search-list-message search-list-message-no-results';
  v9.appendChild(v11);
  const v12 = document.createElement('div');
  v12.className = 'search-list-list-contents';
  v9.appendChild(v12);
  const v13 = document.createElement('div');
  v13.className = 'search-list-list-stretcher';
  v9.appendChild(v13);
  return {
    $root: v1,
    loadingBarContainer: v3,
    loadingBar: v4,
    containerInner: v5,
    searchInput: v6,
    searchClear: v7,
    list: v9,
    noResultMessage: v10,
    noResultSearchActiveMessage: v11,
    listContents: v12,
    stretcher: v13,
  };
}
export { searchListTemplate };

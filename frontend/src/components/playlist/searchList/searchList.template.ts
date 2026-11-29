import { svgIcon as _svg } from '../../../helpers/svg';
import { $l } from '../../../language';

import './searchList.css';
function searchListTemplate() {
  const v1 = document.createElement('div');
  v1.className = 'search-list';
  const v2 = document.createElement('div');
  v2.className = 'search-list-search-box-container';
  v1.appendChild(v2);
  const v3 = document.createElement('div');
  v3.className = 'search-list-search-box-loading-bar';
  v2.appendChild(v3);
  const v4 = document.createElement('input');
  v4.setAttribute('type', `text`);
  v4.setAttribute('placeholder', $l('Loading...'));
  v4.setAttribute('autocomplete', `off`);
  v4.setAttribute('autocorrect', `off`);
  v4.setAttribute('autocapitalize', `off`);
  v4.setAttribute('spellcheck', `false`);
  v4.className = 'search-list-search-box';
  v4.setAttribute('disabled', '');
  v2.appendChild(v4);
  const v5 = _svg('rw-cancel');
  v5.setAttribute('class', `search-list-search-box-cancel`);
  v2.appendChild(v5);
  const v6 = _svg('rw-search');
  v6.setAttribute('class', `search-list-search-box-submit`);
  v2.appendChild(v6);
  const v7 = document.createElement('div');
  v7.appendChild(document.createTextNode($l('empty_list')));
  v7.className = 'search-list-no-result-message';
  v1.appendChild(v7);
  const v8 = document.createElement('div');
  v8.appendChild(document.createTextNode($l('no_search_results')));
  v8.className = 'search-list-no-result-message';
  v1.appendChild(v8);
  const v9 = document.createElement('div');
  v9.className = 'search-list-list';
  v1.appendChild(v9);
  const v10 = document.createElement('div');
  v10.setAttribute('classname', `search-list-list-stretcher`);
  v9.appendChild(v10);
  const v11 = document.createElement('div');
  v11.setAttribute('classname', `search-list-list-contents`);
  v9.appendChild(v11);
  return {
    $root: v1,
    boxContainer: v2,
    loadingBar: v3,
    searchBox: v4,
    searchCancelButton: v5,
    searchButton: v6,
    noResultMessage: v7,
    noResultSearchActiveMessage: v8,
    list: v9,
    stretcher: v10,
    listContents: v11,
  };
}
export { searchListTemplate };

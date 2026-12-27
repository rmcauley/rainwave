import { svgIcon as _svg } from '../../helpers/svg';
import { $l } from '../../language';
import type { panelSearchBoxContext } from './panelSearchBox.context';

import './panelSearchBox.css';
function panelSearchBoxTemplate(context: panelSearchBoxContext) {
  const v1 = document.createElement('div');
  v1.className = 'panel-search-box';
  const v2 = document.createElement('div');
  v2.className = 'panel-search-box-loading-container';
  v1.appendChild(v2);
  const v3 = document.createElement('div');
  v3.className = 'panel-search-box-inner';
  v1.appendChild(v3);
  const v4 = document.createElement('input');
  v4.setAttribute('type', `text`);
  v4.setAttribute('placeholder', $l('search...'));
  v4.setAttribute('autocomplete', `off`);
  v4.setAttribute('autocorrect', `off`);
  v4.setAttribute('autocapitalize', `off`);
  v4.setAttribute('spellcheck', `false`);
  v4.className = 'panel-search-box-input';
  v3.appendChild(v4);
  const v5 = document.createElement('div');
  v5.className = 'panel-search-box-clear-input';
  v3.appendChild(v5);
  const v6 = _svg('rw-clear-input');
  v6.setAttribute('class', `panel-search-box-clear-input-icon`);
  v5.appendChild(v6);
  let v8: HTMLElementTagNameMap['button'] | undefined;
  if (context.showSubmitButton) {
    const v7 = document.createElement('button');
    v7.appendChild(document.createTextNode($l('go')));
    v7.className = 'panel-search-box-submit';
    v3.appendChild(v7);
    v8 = v7;
  }
  return {
    $root: v1,
    searchBox: v1,
    searchBoxLoadingContainer: v2,
    searchBoxInner: v3,
    searchInput: v4,
    searchClear: v5,
    searchSubmit: v8,
  };
}
export { panelSearchBoxTemplate };

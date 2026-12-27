function searchPanelTemplate() {
  const v1 = document.createElement('div');
  v1.className = 'search-panel';
  const v2 = document.createElement('form');
  v1.appendChild(v2);
  const v3 = document.createElement('div');
  v3.className = 'search-panel-results';
  v1.appendChild(v3);
  return { $root: v1, searchForm: v2, searchResults: v3 };
}
export { searchPanelTemplate };

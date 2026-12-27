import './searchList.css';
function searchListTemplate() {
  const v1 = document.createElement('div');
  v1.className = 'search-list';
  const v2 = document.createElement('div');
  v2.className = 'search-list-list';
  v1.appendChild(v2);
  const v3 = document.createElement('div');
  v3.className = 'search-list-list-contents';
  v2.appendChild(v3);
  const v4 = document.createElement('div');
  v4.className = 'search-list-list-stretcher';
  v2.appendChild(v4);
  return { $root: v1, list: v2, listContents: v3, stretcher: v4 };
}
export { searchListTemplate };

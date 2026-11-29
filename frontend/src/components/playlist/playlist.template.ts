import './playlist.css';
function playlistTemplate() {
  const v1 = document.createDocumentFragment();
  const v2 = document.createElement('div');
  v2.setAttribute('id', `playlist-album`);
  v2.className = 'playlist-list';
  v1.appendChild(v2);
  const v3 = document.createElement('div');
  v3.setAttribute('id', `playlist-artist`);
  v3.className = 'playlist-list';
  v1.appendChild(v3);
  const v4 = document.createElement('div');
  v4.setAttribute('id', `playlist-group`);
  v4.className = 'playlist-list';
  v1.appendChild(v4);
  const v5 = document.createElement('div');
  v5.setAttribute('id', `playlist-request`);
  v5.className = 'playlist-list';
  v1.appendChild(v5);
  return { $root: v1, albumList: v2, artistList: v3, groupList: v4, requestLineList: v5 };
}
export { playlistTemplate };

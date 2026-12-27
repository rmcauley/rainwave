import type { detailAlbumRowContext } from './detailAlbumRow.context';
function detailAlbumRowTemplate(context: detailAlbumRowContext) {
  const v1 = document.createElement('div');
  v1.className = 'detail-table-row';
  const v2 = document.createElement('div');
  v2.className = 'detail-songs-table-row';
  v1.appendChild(v2);
  const v3 = document.createElement('div');
  v3.className = 'detail-songs-table-row-icon-cell detail-songs-table-row-fave';
  v2.appendChild(v3);
  const v4 = document.createElement('div');
  v4.appendChild(document.createTextNode(context.album.name));
  v4.className = 'detail-songs-table-row-title';
  v4.setAttribute('title', context.album.name);
  v2.appendChild(v4);
  const v5 = document.createElement('div');
  v5.className = 'detail-songs-table-row-rating';
  v2.appendChild(v5);
  return { $root: v1, fave: v3, name: v4, rating: v5 };
}
export { detailAlbumRowTemplate };

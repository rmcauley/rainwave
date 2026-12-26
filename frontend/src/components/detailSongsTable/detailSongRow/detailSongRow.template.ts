import { svgIcon as _svg } from '../../../helpers/svg';
import type { detailSongRowContext } from './detailSongRow.context';

import './detailSongRow.css';
function detailSongRowTemplate(context: detailSongRowContext) {
  const v1 = document.createElement('div');
  v1.className = 'detail-table-row';
  const v2 = document.createElement('div');
  v2.className = 'detail-songs-table-row';
  v1.appendChild(v2);
  const v3 = document.createElement('div');
  v3.className = 'detail-songs-table-row-icon-cell detail-songs-table-row-detail-link';
  v2.appendChild(v3);
  const v4 = document.createElement('div');
  v4.className = 'detail-songs-table-row-detail-link-icon';
  v3.appendChild(v4);
  const v5 = _svg('rw-info');
  v4.appendChild(v5);
  const v6 = document.createElement('div');
  v6.className = 'detail-songs-table-row-icon-cell detail-songs-table-row-fave';
  v2.appendChild(v6);
  const v7 = document.createElement('div');
  v7.className = 'detail-songs-table-row-title';
  v7.setAttribute('title', context.song.title);
  v2.appendChild(v7);
  const v8 = document.createElement('span');
  v8.appendChild(document.createTextNode(context.song.title));
  v7.appendChild(v8);
  const v9 = document.createElement('div');
  v9.className = 'detail-songs-table-row-artists';
  v2.appendChild(v9);
  context.artists.forEach((context) => {
    const v10 = document.createElement('a');
    v10.appendChild(document.createTextNode(context.name));
    v10.className = 'detail-songs-table-row-artists-artist';
    v10.href = `#!/artist/` + context.id;
    v9.appendChild(v10);
  });
  const v11 = document.createElement('div');
  v11.className = 'detail-songs-table-row-cooldown';
  v2.appendChild(v11);
  const v12 = document.createElement('div');
  v12.className = 'detail-songs-table-row-length';
  v2.appendChild(v12);
  const v13 = document.createElement('div');
  v13.className = 'detail-songs-table-row-rating';
  v2.appendChild(v13);
  const v14 = document.createElement('div');
  v14.className = 'detail-songs-table-row-icon-cell detail-songs-table-row-url';
  v2.appendChild(v14);
  if (context.song.url) {
    const v15 = document.createElement('a');
    v15.className = 'detail-songs-table-row-url-link';
    v15.href = context.song.url;
    v15.setAttribute('target', `_blank`);
    v14.appendChild(v15);
    const v16 = _svg('rw-external-link');
    v15.appendChild(v16);
  }
  return {
    $root: v1,
    row: v2,
    detailLink: v3,
    detailLinkIcon: v4,
    fave: v6,
    title: v7,
    cooldown: v11,
    length: v12,
    rating: v13,
  };
}
export { detailSongRowTemplate };

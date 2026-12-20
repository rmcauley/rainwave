import { svgIcon as _svg } from '../../../helpers/svg';
import type { detailSongRowContext } from './detailSongRow.context';

import './detailSongRow.css';
function detailSongRowTemplate(context: detailSongRowContext) {
  const v1 = document.createElement('tr');
  v1.className = 'detail-table-row';
  const v2 = document.createElement('td');
  v2.className = 'detail-table-row-detail-icon';
  v1.appendChild(v2);
  const v3 = document.createElement('div');
  v3.className = 'detail-table-row-detail-icon-icon';
  v2.appendChild(v3);
  const v4 = _svg('rw-info');
  v3.appendChild(v4);
  const v5 = document.createElement('td');
  v5.className = 'detail-table-row-fave';
  v1.appendChild(v5);
  const v6 = document.createElement('td');
  v6.appendChild(document.createTextNode(context.song.title));
  v6.className = 'detail-table-row-title';
  v6.setAttribute('title', context.song.title);
  v1.appendChild(v6);
  const v7 = document.createElement('td');
  v7.className = 'detail-table-row-artists';
  v1.appendChild(v7);
  context.artists.forEach((context) => {
    const v8 = document.createElement('a');
    v8.appendChild(document.createTextNode(context.name));
    v8.className = 'detail-table-row-artists-artist';
    v8.href = `#!/artist/` + context.id;
    v7.appendChild(v8);
  });
  const v9 = document.createElement('td');
  v9.className = 'detail-table-row-cooldown';
  v1.appendChild(v9);
  const v10 = document.createElement('td');
  v10.className = 'detail-table-row-length';
  v1.appendChild(v10);
  const v11 = document.createElement('td');
  v11.className = 'detail-table-row-rating';
  v1.appendChild(v11);
  const v12 = document.createElement('td');
  v12.className = 'detail-table-row-url';
  v1.appendChild(v12);
  if (context.song.url) {
    const v13 = document.createElement('a');
    v13.className = 'detail-table-row-url-link';
    v13.href = context.song.url;
    v13.setAttribute('target', `_blank`);
    v12.appendChild(v13);
    const v14 = _svg('rw-external-link');
    v13.appendChild(v14);
  }
  return {
    $root: v1,
    row: v1,
    detailIcon: v2,
    fave: v5,
    title: v6,
    cooldown: v9,
    length: v10,
    rating: v11,
  };
}
export { detailSongRowTemplate };

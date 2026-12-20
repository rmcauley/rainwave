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
  let v13: SVGSVGElement | undefined;
  if (context.showRatingClear) {
    const v11 = document.createElement('td');
    v11.className = 'detail-table-row-rating-clear';
    v1.appendChild(v11);
    const v12 = _svg('rw-close');
    v11.appendChild(v12);
    v13 = v12;
  }
  const v14 = document.createElement('td');
  v14.className = 'detail-table-row-rating';
  v1.appendChild(v14);
  const v15 = document.createElement('td');
  v15.className = 'detail-table-row-url';
  v1.appendChild(v15);
  if (context.song.url) {
    const v16 = document.createElement('a');
    v16.className = 'detail-table-row-url-link';
    v16.href = context.song.url;
    v16.setAttribute('target', `_blank`);
    v15.appendChild(v16);
    const v17 = _svg('rw-external-link');
    v16.appendChild(v17);
  }
  return {
    $root: v1,
    row: v1,
    detailIcon: v2,
    fave: v5,
    title: v6,
    cooldown: v9,
    length: v10,
    ratingClear: v13,
    rating: v14,
  };
}
export { detailSongRowTemplate };

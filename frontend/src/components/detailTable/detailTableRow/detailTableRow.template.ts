import { svgIcon as _svg } from '../../../helpers/svg';
import type { detailTableRowContext } from './detailTableRow.context';

import './detailTableRow.css';
function detailTableRowTemplate(context: detailTableRowContext) {
  const v1 = document.createElement('div');
  v1.className = 'detail-table-row';
  const v2 = document.createElement('div');
  v2.className = 'detail-table-row-icon-cell detail-table-row-detail-link';
  v1.appendChild(v2);
  const v3 = document.createElement('div');
  v3.className = 'detail-table-row-detail-link-icon';
  v2.appendChild(v3);
  const v4 = _svg('rw-info');
  v3.appendChild(v4);
  const v5 = document.createElement('div');
  v5.className = 'detail-table-row-icon-cell detail-table-row-fave';
  v1.appendChild(v5);
  const v6 = document.createElement('div');
  v6.className = 'detail-table-row-title';
  v6.setAttribute('title', context.title);
  v1.appendChild(v6);
  const v7 = document.createElement('span');
  v7.appendChild(document.createTextNode(context.title));
  v6.appendChild(v7);
  const v8 = document.createElement('div');
  v8.className = 'detail-table-row-artists';
  v1.appendChild(v8);
  context.artists.forEach((context) => {
    const v9 = document.createElement('a');
    v9.appendChild(document.createTextNode(context.name));
    v9.className = 'detail-table-row-artists-artist';
    v9.href = `#!/artist/` + context.id;
    v8.appendChild(v9);
  });
  const v10 = document.createElement('div');
  v10.className = 'detail-table-row-cooldown';
  v1.appendChild(v10);
  const v11 = document.createElement('div');
  v11.className = 'detail-table-row-length';
  v1.appendChild(v11);
  const v12 = document.createElement('div');
  v12.className = 'detail-table-row-rating';
  v1.appendChild(v12);
  const v13 = document.createElement('div');
  v13.className = 'detail-table-row-icon-cell detail-table-row-url';
  v1.appendChild(v13);
  if (context.url) {
    const v14 = document.createElement('a');
    v14.className = 'detail-table-row-url-link';
    v14.href = context.url;
    v14.setAttribute('target', `_blank`);
    v13.appendChild(v14);
    const v15 = _svg('rw-external-link');
    v14.appendChild(v15);
  }
  return {
    $root: v1,
    detailLink: v2,
    detailLinkIcon: v3,
    fave: v5,
    title: v6,
    cooldown: v10,
    length: v11,
    rating: v12,
  };
}
export { detailTableRowTemplate };

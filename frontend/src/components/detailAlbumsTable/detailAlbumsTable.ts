import { textHighlight } from '../../helpers/textHighlight';
import type { components } from '../../rainwaveApi/rainwave-openapi';
import { detailTableTemplate } from '../detailTable/detailTable.template';
import type { DetailAlbumRow } from './detailAlbumRow/detailAlbumRow';
import { detailAlbumRow } from './detailAlbumRow/detailAlbumRow';

import './detailAlbumsTable.css';

function detailAlbumsTable(
  albums: components['schemas']['albums'],
  header?: string,
  query?: string,
): { el: HTMLElement; detailAlbumRows: DetailAlbumRow[] } {
  const detailAlbumRows: DetailAlbumRow[] = [];
  const template = detailTableTemplate({ header });
  template.table.classList.add('detail-albums-table');
  albums.forEach((album) => {
    const albumRow = detailAlbumRow(album);
    if (query) {
      textHighlight(albumRow.row.title, query);
    }
    detailAlbumRows.push(albumRow);
    template.table.appendChild(albumRow.row.$root);
  });

  return { el: template.$root, detailAlbumRows };
}

export { detailAlbumsTable };

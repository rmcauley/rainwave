import { textHighlight } from '../../helpers/textHighlight';
import type { DetailSongRow } from '../detailPanel/detailPanel.context';
import { detailTableTemplate } from '../detailTable/detailTable.template';
import { detailSongRow } from './detailSongRow/detailSongRow';
import type { DetailSong } from './detailSongRow/detailSongRow.context';
import { detailSongsTableSort } from './detailSongsTableSort';

import './detailSongsTable.css';

function detailSongsTable(
  songs: Array<DetailSong>,
  header?: string,
  query?: string,
): { el: HTMLElement; detailSongRows: DetailSongRow[] } {
  const template = detailTableTemplate({ header });
  template.table.classList.add('detail-songs-table');
  const detailSongRows = songs.toSorted(detailSongsTableSort).map((song): DetailSongRow => {
    const songTemplate = detailSongRow(song);
    if (query) {
      textHighlight(songTemplate.title, query);
    }
    template.table.appendChild(songTemplate.$root);
    return { row: songTemplate, song };
  });

  return { el: template.$root, detailSongRows };
}

export { detailSongsTable };

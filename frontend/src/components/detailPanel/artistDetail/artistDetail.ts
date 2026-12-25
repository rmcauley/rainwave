import { getDetailTableDataFromSongsAcrossStations } from '../../../helpers/getDetailTableDataFromSongsAcrossStations';
import { getStationName } from '../../../helpers/getStationName';
import { $l } from '../../../language';
import { api } from '../../../rainwaveApi/api';
import { detailSongsTable } from '../../detailSongsTable/detailSongsTable';
import type { DetailRenderer, DetailSongRow } from '../detailPanel.context';

const artistDetail: DetailRenderer<'artist'> = (payload) => {
  const artist = payload.artist;
  const element = document.createElement('div');

  const tablesData = getDetailTableDataFromSongsAcrossStations(artist.all_songs, true);

  const detailSongRows: DetailSongRow[] = [];

  if (tablesData.length > 0) {
    tablesData.forEach((tableData) => {
      const table = detailSongsTable(tableData.songs, tableData.header);
      detailSongRows.push(...table.detailSongRows);
      element.appendChild(table.el);
    });
  } else {
    const msg = document.createElement('div');
    msg.className = 'no-songs-message';
    msg.textContent = $l('no_songs_on_this_station', { station: getStationName(api.sid) });
    element.appendChild(msg);
  }

  return { header: artist.name, body: element, detailSongRows };
};

export { artistDetail };

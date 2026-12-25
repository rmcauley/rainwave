import { formatRating } from '../../../helpers/formatRating';
import { getStationName } from '../../../helpers/getStationName';
import { stations } from '../../../helpers/stations';
import { $l } from '../../../language';
import { api } from '../../../rainwaveApi/api';
import { setAlbumArt } from '../../albumArt/albumArt';
import type {
  AlbumSongWithAlbumId,
  DetailSong,
} from '../../detailSongsTable/detailSongRow/detailSongRow.context';
import { detailSongsTable } from '../../detailSongsTable/detailSongsTable';
import { ratingChart } from '../../horizontalStackChart/ratingChart';
import { showModal } from '../../modal/modal';
import { AlbumRating } from '../../ratings/albumRating/albumRating';
import type { DetailRenderer, DetailSongRow } from '../detailPanel.context';
import { albumDetailTemplate } from './albumDetail.template';

import './albumDetail.css';

const albumDetail: DetailRenderer<'album'> = (payload) => {
  const album = payload.album;
  const songs: AlbumSongWithAlbumId[] = album.songs.map((song) =>
    Object.assign(song, { album_id: album.id }),
  );

  const hasCooldown = !album.cool && songs.some((s) => s.cool);

  const formattedRating = album.rating ? formatRating(album.rating) : undefined;

  let ratingPercentileMessage;
  if (formattedRating && album.rating_rank_percentile >= 50) {
    ratingPercentileMessage = $l('rating_percentile_top', {
      rating: formattedRating,
      percentile: album.rating_rank_percentile,
      percentile_top: 100 - album.rating_rank_percentile,
    });
  } else if (formattedRating) {
    ratingPercentileMessage = $l('rating_percentile_bottom', {
      rating: formattedRating,
      percentile: album.rating_rank_percentile,
    });
  }

  const template = albumDetailTemplate({
    album,
    hasCooldown,
    isAllOnCooldown: album.cool,
    ratingPercentileMessage,
    user: api.user,
    formattedRating,
  });

  if (template.ratingGraph) {
    const chart = ratingChart(album.rating_histogram);
    if (chart) {
      template.ratingGraph.parentNode?.replaceChild(chart, template.ratingGraph);
    }
  }

  setAlbumArt(template.art, album.art);

  // Leaving this dead code here - if anyone wants this feature again
  // and it gets requested, I can add it back.
  //
  // let faveAllSongsRunning = false;
  // const onFaveAllSongs = (albumId: number, fave: boolean): void => {
  //   const { faveAllSongs, unfaveAllSongs } = template;
  //   if (faveAllSongs && unfaveAllSongs) {
  //     if (faveAllSongsRunning) {
  //       return;
  //     }
  //     faveAllSongsRunning = true;
  //     api
  //       .fetch('fave_all_songs', { album_id: albumId, fave })
  //       .then(() => (faveAllSongsRunning = true))
  //       .catch((err: unknown) => {
  //         showErrorTooltip(err, faveAllSongs);
  //       });
  //   }
  // };

  // const { faveAllSongs, unfaveAllSongs } = template;
  // if (faveAllSongs && unfaveAllSongs) {
  //   faveAllSongs.addEventListener('click', () => {
  //     onFaveAllSongs(album.id, true);
  //   });
  //   unfaveAllSongs.addEventListener('click', () => {
  //     onFaveAllSongs(album.id, false);
  //   });
  // }

  const tables: Record<string, { header?: string; songs: DetailSong[] }> = {};
  if (api.sid === 5) {
    songs.forEach((song) => {
      tables[song.origin_sid] ??= {
        header: $l('songs_from', { station: getStationName(song.origin_sid) }),
        songs: [],
      };
      tables[song.origin_sid]?.songs.push(song);
    });
  } else {
    tables[api.sid] = { songs };
  }

  const detailSongRows: DetailSongRow[] = [];

  if (Object.keys(tables).length === 0) {
    const msg = document.createElement('div');
    msg.className = 'no-songs-message';
    msg.textContent = $l('no_songs_on_this_station', { station: getStationName(api.sid) });
    template.$root.appendChild(msg);
  } else {
    stations.forEach((station) => {
      const tableData = tables[station.id];
      if (tableData) {
        const table = detailSongsTable(tableData.songs, tableData.header);
        detailSongRows.push(...table.detailSongRows);
        template.$root.appendChild(table.el);
      }
    });
  }

  if (template.albumCooldownExplanationLink) {
    template.albumCooldownExplanationLink.addEventListener('click', () => {
      showModal('whatIsCooldown');
    });
  }

  if (api.userId > 1) {
    const userRating = AlbumRating.create(album.id, {
      rating: null,
      rating_complete: album.rating_complete,
      rating_user: album.rating_user,
    });
    userRating.hideGlobalRating = true;
    template.userRating.appendChild(userRating);
  }
  const globalRating = AlbumRating.create(album.id, {
    rating: album.rating,
    rating_complete: false,
    rating_user: null,
  });
  globalRating.showGlobalRating = true;
  globalRating.hideUserRating = true;
  globalRating.classList.add('rating--show-number');
  template.globalRating.appendChild(globalRating);

  return { header: album.name, body: template.$root, detailSongRows };
};

export { albumDetail };

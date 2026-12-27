import { formatCooldownBrief } from '../../../helpers/cooldownFormatting';
import { getServerTime } from '../../../helpers/serverTime';
import type { components } from '../../../rainwaveApi/rainwave-openapi';
import type { DetailAlbumRow } from '../../detailAlbumsTable/detailAlbumRow/detailAlbumRow';
import type { DetailSongRow } from '../../detailPanel/detailPanel.context';
import { DETAIL_TABLE_ROW_COOL_CLASS } from './detailTableRow';

function updateDetailTableRows(
  albumsDiff: components['schemas']['album_diff'],
  schedHistory: components['schemas']['sched_history'],
  detailSongRows: DetailSongRow[],
  detailAlbumRows: DetailAlbumRow[],
): void {
  // schedHistory[0] is the song that just finished and will have a longer cooldown
  // than the album that just went on cooldown reported in albumsDiff.
  // If this song is in the panel, it needs to be treated separately from its album.
  const justOnCooldownSong = schedHistory[0]?.songs[0];

  const albumsDiffMap = new Map<number, (typeof albumsDiff)[number]>();
  albumsDiff.forEach((albumDiff) => albumsDiffMap.set(albumDiff.id, albumDiff));

  detailSongRows.forEach(({ row, song }) => {
    const albumId = 'album_id' in song ? song.album_id : song.albums[0].id;
    const albumDiff = albumsDiffMap.get(albumId);
    if (albumDiff) {
      if (justOnCooldownSong && song.id === justOnCooldownSong.id) {
        song.cool = justOnCooldownSong.cool;
        song.cool_end = justOnCooldownSong.cool_end;
        row.$root.classList.add(DETAIL_TABLE_ROW_COOL_CLASS);
      } else if (albumDiff.cool) {
        song.cool = true;
        song.cool_end = albumDiff.cool_lowest;
        row.$root.classList.add(DETAIL_TABLE_ROW_COOL_CLASS);
      } else if (song.cool_end && getServerTime() < song.cool_end) {
        song.cool = false;
        row.$root.classList.remove(DETAIL_TABLE_ROW_COOL_CLASS);
      }

      if (song.cool && song.cool_end) {
        row.cooldown.textContent = formatCooldownBrief(song.cool_end);
      } else {
        row.cooldown.textContent = '';
      }
    }
  });

  detailAlbumRows.forEach(({ row, album }) => {
    const albumDiff = albumsDiffMap.get(album.id);
    if (albumDiff) {
      if (albumDiff.cool) {
        row.$root.classList.add(DETAIL_TABLE_ROW_COOL_CLASS);
      } else {
        row.$root.classList.remove(DETAIL_TABLE_ROW_COOL_CLASS);
      }
    }
  });
}

export { updateDetailTableRows };
export type { DetailAlbumRow };

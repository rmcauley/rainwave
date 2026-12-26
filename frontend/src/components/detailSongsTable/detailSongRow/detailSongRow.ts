import { formatCooldownBrief } from '../../../helpers/cooldownFormatting';
import { formatSongLength } from '../../../helpers/formatSongLength';
import { svgIcon } from '../../../helpers/svg';
import { preferences } from '../../../preferences/preferences';
import { api } from '../../../rainwaveApi/api';
import type { components } from '../../../rainwaveApi/rainwave-openapi';
import { showErrorTooltip } from '../../errorTooltip/errorTooltip';
import { SongFave } from '../../fave/songFave/songFave';
import { LoadingUnderline } from '../../loadingUnderline/loadingUnderline';
import { SongRating } from '../../ratings/songRating/songRating';
import { requestsPanelSingleton } from '../../requestsPanel/requestsPanel';
import type { detailSongRowContext } from './detailSongRow.context';
import { detailSongRowTemplate } from './detailSongRow.template';
import { songDetail } from './songDetail/songDetail';

const DETAIL_SONG_ROW_COOL_CLASS = 'detail-table-row--cool';
const DETAIL_LINK_CLASS = 'detail-songs-table-row-detail-link';
const DETAIL_LINK_ICON_LOADING_CLASS = `${DETAIL_LINK_CLASS}-icon--loading`;

function detailSongRow(
  song: detailSongRowContext['song'],
): ReturnType<typeof detailSongRowTemplate> {
  let detailLoaded = false;

  const template = detailSongRowTemplate({
    song,
    power: preferences.store.powerUserMode,
    artists: song.artist_parseable
      ? (JSON.parse(song.artist_parseable) as Array<components['schemas']['_artist']>)
      : [],
  });

  if (song.cool && song.cool_end) {
    template.$root.classList.add(DETAIL_SONG_ROW_COOL_CLASS);
    template.cooldown.textContent = formatCooldownBrief(song.cool_end);
  }

  if (template.length) {
    template.length.textContent = formatSongLength(song.length);
  }

  const rating = SongRating.create(song.id, song);
  template.fave.appendChild(SongFave.create(song.id, song, template.title, rating));
  if (song.fave) {
    template.$root.classList.add('detail-table-row--fave');
  }

  template.rating.appendChild(rating);
  if (song.requestable) {
    template.title.classList.add('detail-songs-table-row-title--requestable');
    template.title.addEventListener('click', (): void => {
      const loadingUnderline = LoadingUnderline.create();
      template.title.insertBefore(loadingUnderline, template.title.firstChild);
      requestsPanelSingleton
        .issueRequest(song.id)
        .then(() => {
          const icons = document.createDocumentFragment();
          icons.appendChild(svgIcon('rw-request'));
          icons.appendChild(svgIcon('rw-checkmark'));
          loadingUnderline.finishWithResult(icons, 'normal');
        })
        .catch((err: unknown) => {
          showErrorTooltip(err, template.title);
          const icons = document.createDocumentFragment();
          icons.appendChild(svgIcon('rw-request'));
          icons.appendChild(svgIcon('rw-error'));
          loadingUnderline.finishWithResult(icons, 'error');
        });
    });
  }

  template.detailLink.addEventListener('click', () => {
    if (
      detailLoaded ||
      template.detailLinkIcon.classList.contains(DETAIL_LINK_ICON_LOADING_CLASS)
    ) {
      return;
    }

    // When the animation loops, we stop the animation.
    // This lets the animation always show once in full before stopping,
    // but looping infinitely if the load takes a long time.
    template.detailLinkIcon.addEventListener('animationiteration', () => {
      if (detailLoaded) {
        template.detailLinkIcon.classList.remove(DETAIL_LINK_ICON_LOADING_CLASS);
        template.detailLink.classList.add(`${DETAIL_LINK_CLASS}--loaded`);
      }
    });

    template.detailLinkIcon.classList.add(DETAIL_LINK_ICON_LOADING_CLASS);
    api
      .fetch('song', { id: song.id })
      .then((detailPayload) => {
        const detailRow = songDetail(song, detailPayload.song);
        template.$root.appendChild(detailRow);
      })
      .catch((err: unknown) => {
        // TODO: maybe show an error card here instead of the tooltip, and maybe allow reloading?
        showErrorTooltip(err, template.detailLink);
      })
      .finally(() => {
        // Not allowing to reload on error is an intentional choice here for now, pending the TODO above
        detailLoaded = true;
      });
  });

  return template;
}

export { detailSongRow, DETAIL_SONG_ROW_COOL_CLASS };

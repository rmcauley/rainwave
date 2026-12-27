import type { components } from '../../../rainwaveApi/rainwave-openapi';
import { navigateTo } from '../../../router/navigateTo';
import { detailTableRow } from '../../detailTable/detailTableRow/detailTableRow';
import { AlbumFave } from '../../fave/albumFave/albumFave';
import { AlbumRating } from '../../ratings/albumRating/albumRating';

type DetailAlbumRow = {
  album: { id: number };
  row: ReturnType<typeof detailTableRow>;
};

function detailAlbumRow(album: components['schemas']['albums'][number]): DetailAlbumRow {
  const template = detailTableRow({
    artists: [],
    title: album.name,
    cool: album.cool,
    url: null,
  });

  const rating = AlbumRating.create(album.id, album);
  template.fave.appendChild(AlbumFave.create(album.id, album, template.title, rating));
  if (album.fave) {
    template.$root.classList.add('detail-table-row--fave');
  }
  template.rating.appendChild(rating);

  template.title.addEventListener('click', () => {
    navigateTo('album', album.id);
  });

  return { album, row: template };
}

export { detailAlbumRow };
export type { DetailAlbumRow };

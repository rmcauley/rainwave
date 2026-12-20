import type { components } from '../../../rainwaveApi/rainwave-openapi';
import { AlbumFave } from '../../fave/albumFave/albumFave';
import { AlbumRating } from '../../ratings/albumRating/albumRating';
import { detailAlbumRowTemplate } from './detailAlbumRow.template';

function detailAlbumRow(
  album: components['schemas']['albums'][number],
): ReturnType<typeof detailAlbumRowTemplate> {
  const template = detailAlbumRowTemplate({
    album,
  });

  if (album.cool) {
    template.$root.classList.add('detail-table-row--cool');
  }

  const rating = AlbumRating.create(album.id, album);
  template.fave.appendChild(AlbumFave.create(album.id, album, template.name, rating));
  template.rating.appendChild(rating);

  return template;
}

export { detailAlbumRow };

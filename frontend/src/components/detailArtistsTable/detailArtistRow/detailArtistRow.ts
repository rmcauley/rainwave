import type { components } from '../../../rainwaveApi/rainwave-openapi';
import { navigateTo } from '../../../router/navigateTo';
import { detailTableRow } from '../../detailTable/detailTableRow/detailTableRow';

function detailArtistRow(
  artist: components['schemas']['_artist'],
): ReturnType<typeof detailTableRow> {
  const template = detailTableRow({
    artists: [],
    title: artist.name,
    cool: false,
    url: null,
  });

  template.title.addEventListener('click', () => {
    navigateTo('artist', artist.id);
  });

  return template;
}

export { detailArtistRow };

import { makeSearchableString } from '../../../language/get-searchable-name';
import { api } from '../../../rainwaveApi/api';
import type { components } from '../../../rainwaveApi/rainwave-openapi';
import type { DetailPanel } from '../../detailPanel/detailPanel';
import { SearchList } from '../searchList/searchList';

type ArtistListItem = components['schemas']['all_artists_paginated']['data'][number] & {
  nameSearchable: string;
};

class ArtistList extends SearchList<ArtistListItem> {
  constructor(detailPanel: DetailPanel) {
    super(detailPanel);

    api.addEventListener('all_artists_paginated', this.#onPageReceive);
  }

  startLoadApi = async (): Promise<unknown> => api.fetch('all_artists_paginated', {});

  #onPageReceive = (payload: components['schemas']['all_artists_paginated']): void => {
    this.updateLoadingBarProgress(payload.progress);
    if (payload.has_more) {
      api.fetch('all_artists_paginated', { after: payload.next }).catch((e: unknown) => {
        this.showApiError(e);
      });
    }
    const data = payload.data as ArtistListItem[];
    data.forEach(function (artist) {
      artist.nameSearchable = makeSearchableString(artist.name);
    });
    this.addItems(data);
    if (!payload.has_more) {
      this.onLoadFinish();
    }
  };

  renderItem = (item: ArtistListItem): HTMLElement => {
    const element = document.createElement('div');
    element.className = 'search-list-item-name';
    element.textContent = item.name;
    return element;
  };

  renderItemUpdate = (_item: ArtistListItem, _element: HTMLElement): void => {
    // Unnecessary for artists.
  };

  navigateToItem = async (item: ArtistListItem): Promise<void> => {
    return this.detailPanel.changeRoute('artist', item.id);
  };
}

export { ArtistList };

import { getServerTime } from '../../../../helpers/serverTime';
import { svgIcon } from '../../../../helpers/svg';
import { makeSearchableString } from '../../../../language/get-searchable-name';
import { preferences } from '../../../../preferences/preferences';
import { api } from '../../../../rainwaveApi/api';
import type { components } from '../../../../rainwaveApi/rainwave-openapi';
import type { DetailPanel } from '../../../detailPanel/detailPanel';
import { AlbumFave } from '../../../fave/albumFave/albumFave';
import { FakeFave } from '../../../fave/fakeFave/fakeFave';
import { updateFaveElements } from '../../../fave/updateFaveElements';
import { AlbumRating } from '../../../ratings/albumRating/albumRating';
import { FakeRating } from '../../../ratings/fakeRating/fakeRating';
import { updateRatingElements } from '../../../ratings/updateRatings';
import { isPlaylistItemNew } from '../../isPlaylistItemNew';
import { SearchList } from '../../searchList/searchList';

import './albumList.css';

type AlbumListItem = components['schemas']['all_albums_paginated']['data'][number] & {
  nameSearchable: string;
};

class AlbumList extends SearchList<AlbumListItem> {
  private filterToFave: boolean | undefined;
  private filterToRating: number | null;

  constructor(detailPanel: DetailPanel) {
    super(detailPanel);
    this.filterToFave = undefined;
    this.filterToRating = null;

    this.template.searchInput.classList.add('album-list-search-box');
    this.template.list.classList.add('album-list-core');

    preferences.addEventListener('playlistAvailableFirst', this.prefsUpdate);
    preferences.addEventListener('playlistFavesFirst', this.prefsUpdate);
    preferences.addEventListener('playlistSort', this.prefsUpdate);
    preferences.addEventListener('playlistUnratedFirst', this.prefsUpdate);
    preferences.addEventListener('indicateIncompleteAlbums', this.redrawDecoupled);

    api.addEventListener('all_albums_paginated', this.onPageReceive);
    api.addEventListener('album_diff', this.onAlbumDiff);
    api.addEventListener('fave_album_result', this.updateFave);
    api.addEventListener('rate_result', this.updateRating);

    const faveFilter = FakeFave.create((setTo) => {
      this.filterToFave = setTo;
      this.setVisibleItems(this.items, this.searchString);
    });
    faveFilter.classList.add('album-list-fave-filter');
    this.template.containerInner.insertBefore(faveFilter, this.template.searchInput);

    const ratingFilter = FakeRating.create((newRating) => {
      this.filterToRating = newRating;
      this.setVisibleItems(this.items, this.searchString);
    });
    this.template.containerInner.appendChild(ratingFilter);
  }

  onSearchKeyPress = (evt: KeyboardEvent): void => {
    if (evt.key === 'Escape') {
      if (this.searchString === '') {
        this.filterToFave = false;
        this.filterToRating = null;
        this.setVisibleItems(this.items, this.searchString);
      } else {
        this.clearSearch();
      }
    }
  };

  sortItems = (): void => {
    const { playlistUnratedFirst, playlistFavesFirst, playlistAvailableFirst, playlistSort } =
      preferences.store;

    this.items.sort((a, b) => {
      if (playlistUnratedFirst) {
        if (a.rating_complete && !b.rating_complete) {
          return 1;
        } else if (!a.rating_complete && b.rating_complete) {
          return -1;
        }
      }

      if (playlistFavesFirst) {
        if (a.fave && !b.fave) {
          return -1;
        } else if (!a.fave && b.fave) {
          return 1;
        }
      }

      if (playlistAvailableFirst) {
        if (a.cool && !b.cool) {
          return 1;
        } else if (!a.cool && b.cool) {
          return 1;
        }
      }

      if (playlistSort === 'rating') {
        const aRating = a.rating_user ?? a.rating;
        const bRating = b.rating_user ?? b.rating;
        if (aRating > bRating) {
          return -1;
        } else if (aRating < bRating) {
          return 1;
        }
      }

      if (a.nameSearchable > b.nameSearchable) {
        return 1;
      } else if (a.nameSearchable < b.nameSearchable) {
        return -1;
      }

      return 0;
    });
  };

  getSearchFilteredItems = (
    list: typeof this.visibleItems,
    searchString: string,
  ): typeof this.visibleItems => {
    return list.filter((item) => {
      let keep = true;
      if (this.filterToRating && (!item.rating_user || this.filterToRating > item.rating_user)) {
        keep = false;
      }
      if (keep && this.filterToFave !== undefined) {
        keep = this.filterToFave === item.fave;
      }
      return keep && item.nameSearchable.includes(searchString);
    });
  };

  prefsUpdate = (): void => {
    if (this.loaded) {
      this.sortItems();
      this.redrawDecoupled();
    }
  };

  startLoadApi = async (): Promise<unknown> => api.fetch('all_albums_paginated', {});

  private onPageReceive = (payload: components['schemas']['all_albums_paginated']): void => {
    this.updateLoadingBarProgress(payload.progress);
    if (payload.has_more) {
      api.fetch('all_albums_paginated', { after: payload.next }).catch((e: unknown) => {
        this.showApiError(e);
      });
    }
    const data = payload.data as AlbumListItem[];
    data.forEach((album) => (album.nameSearchable = makeSearchableString(album.name)));
    this.addItems(data);
    if (!payload.has_more) {
      this.onLoadFinish();
    }
  };

  private onAlbumDiff = (payload: components['schemas']['album_diff']): void => {
    payload.forEach((albumDiff) => {
      const listItem = this.itemById.get(albumDiff.id);
      if (listItem) {
        listItem.cool = albumDiff.cool;
        listItem.cool_lowest = albumDiff.cool_lowest;
        listItem.newest_song_time = albumDiff.newest_song_time;
        const renderedItem = this.renderElements.get(listItem.id);
        if (renderedItem) {
          this.renderItemUpdate(listItem, renderedItem.el);
        }
      }
    });
  };

  updateRating = (payload: components['schemas']['rate_result']): void => {
    payload.updated_album_ratings.forEach((albumRating) => {
      const listItem = this.itemById.get(albumRating.id);
      if (listItem) {
        listItem.rating_complete = albumRating.rating_complete;
        listItem.rating_user = albumRating.rating_user;
      }
    });
    updateRatingElements(payload, this.template.listContents);
  };

  updateFave = (payload: components['schemas']['fave_album_result']): void => {
    const listItem = this.itemById.get(payload.id);
    if (listItem) {
      listItem.fave = payload.fave;
    }
    updateFaveElements('album-fave', payload, this.template.listContents);
  };

  renderItem = (item: AlbumListItem): HTMLElement => {
    const element = document.createElement('div');
    element.classList.add('album-list-item');
    const hasNew = isPlaylistItemNew(item.newest_song_time);
    if (hasNew) {
      element.classList.add('album-list-item--has-new');
    }

    const rating = AlbumRating.create(item.id, item);
    rating.classList.add('album-list-item-rating');

    const fave = AlbumFave.create(item.id, item, element, rating);
    fave.classList.add('album-list-item-fave');
    element.appendChild(fave);

    const name = document.createElement('div');
    name.className = 'search-list-item-name album-list-item-name';
    name.textContent = item.name;
    element.appendChild(name);

    if (hasNew) {
      const hasNewIcon = svgIcon('rw-new-music');
      hasNewIcon.classList.add('album-list-item-has-new-icon');
      element.appendChild(hasNewIcon);
    }

    element.appendChild(rating);

    this.renderItemUpdate(item, element);

    return element;
  };

  renderItemUpdate = (item: AlbumListItem, element: HTMLElement): void => {
    if (item.cool && item.cool_lowest > getServerTime()) {
      element.classList.add('album-list-item--cool');
    } else {
      element.classList.remove('album-list-item--cool');
    }
  };

  navigateToItem = async (item: AlbumListItem): Promise<void> => {
    return this.detailPanel.changeRoute('album', item.id);
  };
}

export { AlbumList };

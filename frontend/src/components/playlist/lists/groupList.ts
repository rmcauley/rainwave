import { makeSearchableString } from '../../../language/get-searchable-name';
import { api } from '../../../rainwaveApi/api';
import type { components } from '../../../rainwaveApi/rainwave-openapi';
import type { DetailPanel } from '../../detailPanel/detailPanel';
import { SearchList } from '../searchList/searchList';

type GroupListItem = components['schemas']['all_groups_paginated']['data'][number] & {
  nameSearchable: string;
};

class GroupList extends SearchList<GroupListItem> {
  constructor(detailPanel: DetailPanel) {
    super(detailPanel);

    api.addEventListener('all_groups_paginated', this.#onPageReceive);
  }

  startLoadApi = async (): Promise<unknown> => api.fetch('all_groups_paginated', {});

  #onPageReceive = (payload: components['schemas']['all_groups_paginated']): void => {
    this.updateLoadingBarProgress(payload.progress);
    if (payload.has_more) {
      api.fetch('all_groups_paginated', { after: payload.next }).catch((e: unknown) => {
        this.showApiError(e);
      });
    }
    const data = payload.data as GroupListItem[];
    data.forEach((artist) => {
      artist.nameSearchable = makeSearchableString(artist.name);
    });
    this.addItems(data);
    if (!payload.has_more) {
      this.onLoadFinish();
    }
  };

  renderItem = (item: GroupListItem): HTMLElement => {
    const element = document.createElement('div');
    element.className = 'search-list-item-name';
    element.textContent = item.name;
    return element;
  };

  renderItemUpdate = (_item: GroupListItem, _element: HTMLElement): void => {
    // Unnecessary for groups.
  };

  navigateToItem = async (item: GroupListItem): Promise<void> => {
    return this.detailPanel.changeRoute('group', item.id);
  };
}

export { GroupList };

import { removeElement } from '../../helpers/removeElement';
import { $l } from '../../language';
import { api } from '../../rainwaveApi/api';
import type { components, paths } from '../../rainwaveApi/rainwave-openapi';
import { navigateTo } from '../../router/navigateTo';
import { router } from '../../router/router';
import { detailAlbumsTable } from '../detailAlbumsTable/detailAlbumsTable';
import { detailArtistsTable } from '../detailArtistsTable/detailArtistsTable';
import type { DetailSongRow } from '../detailPanel/detailPanel.context';
import { detailSongsTable } from '../detailSongsTable/detailSongsTable';
import type { DetailAlbumRow } from '../detailTable/detailTableRow/updateDetailTableRows';
import { updateDetailTableRows } from '../detailTable/detailTableRow/updateDetailTableRows';
import { getErrorText } from '../errorTooltip/errorTooltip';
import { LoadingEffect } from '../loadingEffect/loadingEffect';
import { Panel } from '../panel/panel';
import { panelSearchBoxTemplate } from '../panelSearchBox/panelSearchBox.template';
import { searchResultMessage } from '../searchResultMessage/searchResultMessage';
import { searchPanelTemplate } from './searchPanel.template';

import './searchPanel.css';

class SearchPanel extends Panel {
  private template: ReturnType<typeof searchPanelTemplate> &
    Omit<ReturnType<typeof panelSearchBoxTemplate>, '$root'>;

  // Used to refresh rendered song data on song change, so that if the user has
  // an album open that just went on or came off cooldown, it gets updated
  // without needing a reload from the server.
  private detailSongRows: DetailSongRow[];
  private detailAlbumRows: DetailAlbumRow[];
  private schedHistory: components['schemas']['sched_history'];
  private albumsDiff: components['schemas']['album_diff'];

  constructor() {
    super();

    this.detailSongRows = [];
    this.detailAlbumRows = [];
    this.schedHistory = [];
    this.albumsDiff = [];

    const panelTemplate = searchPanelTemplate();
    const searchBoxTemplate = panelSearchBoxTemplate({ showSubmitButton: true });
    panelTemplate.searchForm.appendChild(searchBoxTemplate.$root);

    this.template = {
      ...searchBoxTemplate,
      ...panelTemplate,
    };

    this.setHeader($l('search'));
    this.addBody(this.template.$root);

    this.template.searchForm.addEventListener('submit', this.onFormSubmit);
    this.template.searchSubmit?.addEventListener('click', this.onSubmitClick);
    this.template.searchInput.addEventListener('keypress', this.onInputKeypress);
    this.template.searchInput.addEventListener('input', this.onInputChange);
    this.template.searchClear.addEventListener('click', this.onCancelClick);

    api.addEventListener('sched_history', (payload) => {
      this.schedHistory = payload;
    });
    api.addEventListener('album_diff', (payload) => {
      this.albumsDiff = payload;
    });
    api.addEventListener('sdk_schedule_synced', () => {
      if (this.isOpen()) {
        updateDetailTableRows(
          this.albumsDiff,
          this.schedHistory,
          this.detailSongRows,
          this.detailAlbumRows,
        );
      }
    });

    router.addEventListener('change', ([newKey]) => {
      if (newKey === 'search') {
        this.open();
      } else {
        this.close();
      }
    });

    document.getElementById('search-link')!.addEventListener('click', () => {
      navigateTo('search', undefined);
    });
  }

  resetColor = (): void => {
    this.template.$root.classList.remove('search-panel--error');
    this.template.$root.classList.remove('search-panel--active');
    this.template.searchInput.removeEventListener('input', this.resetColor);
  };

  clearResults = (): void => {
    while (this.template.searchResults.lastChild) {
      this.template.searchResults.removeChild(this.template.searchResults.lastChild);
    }
  };

  onError = (payload: unknown): void => {
    this.clearResults();

    this.template.searchResults.appendChild(searchResultMessage(getErrorText(payload)));

    this.template.$root.classList.add('search-panel--error');
    this.template.searchInput.addEventListener('input', this.resetColor);
  };

  onCancelClick = (): void => {
    this.onClear();
    this.template.searchInput.focus();
  };

  onClear = (): void => {
    this.clearResults();

    this.template.searchInput.value = '';
    this.template.$root.classList.remove('search-panel--has-value');
    this.resetColor();
  };

  onInputKeypress = (evt: KeyboardEvent): void => {
    if (evt.key === 'Escape') {
      this.onClear();
    } else {
      this.resetColor();
    }
  };

  onInputChange = (): void => {
    if (
      this.template.searchInput.value &&
      !this.template.$root.classList.contains('search-panel--has-value')
    ) {
      this.template.$root.classList.add('search-panel--has-value');
    } else if (
      !this.template.searchInput.value &&
      this.template.$root.classList.contains('search-panel--has-value')
    ) {
      this.template.$root.classList.remove('search-panel--has-value');
    }
  };

  onResults = (
    payload: paths['/search']['post']['responses']['default']['content']['application/json'],
    query: string,
  ): void => {
    this.clearResults();

    if (payload.artists.length > 0) {
      this.template.searchResults.appendChild(
        detailArtistsTable(payload.artists, $l('Artists'), query),
      );
    }

    if (payload.albums.length > 0) {
      const { el: detailTable, detailAlbumRows } = detailAlbumsTable(
        payload.albums,
        $l('Albums'),
        query,
      );
      this.template.searchResults.appendChild(detailTable);
      this.detailAlbumRows = detailAlbumRows;
    }

    if (payload.songs.length > 0) {
      const { el: detailTable, detailSongRows } = detailSongsTable(
        payload.songs,
        $l('Songs'),
        query,
      );
      this.template.searchResults.appendChild(detailTable);
      this.detailSongRows = detailSongRows;
    }

    if (
      payload.songs.length >= 100 ||
      payload.albums.length >= 50 ||
      payload.artists.length >= 50
    ) {
      this.template.searchResults.appendChild(searchResultMessage($l('search_result_limit')));
    }

    if (payload.songs.length === 0 && payload.albums.length === 0 && payload.artists.length === 0) {
      this.template.searchResults.appendChild(searchResultMessage($l('no_search_results')));
    }
  };

  onSubmitClick = (): void => {
    if (this.template.searchBoxLoadingContainer.hasChildNodes()) {
      return;
    }

    const loadingEffect = LoadingEffect.create();
    this.template.searchBoxLoadingContainer.appendChild(loadingEffect);
    if (this.template.searchSubmit) {
      this.template.searchSubmit.disabled = true;
    }
    const search = this.template.searchInput.value;
    api
      .fetch('search', { search })
      .then((payload) => {
        this.onResults(payload, search);
      })
      .catch((err: unknown): void => {
        this.onError(err);
      })
      .finally(() => {
        removeElement(loadingEffect);
        if (this.template.searchSubmit) {
          this.template.searchSubmit.disabled = false;
        }
      });
  };

  onFormSubmit = (evt: SubmitEvent): void => {
    evt.preventDefault();
    evt.stopPropagation();
    this.onSubmitClick();
  };

  onClose = (): void => {
    navigateTo(undefined, undefined);
  };
}

const searchPanelSingleton = new SearchPanel();

export { SearchPanel, searchPanelSingleton };

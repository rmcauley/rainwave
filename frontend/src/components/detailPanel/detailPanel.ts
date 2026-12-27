import { $l } from '../../language';
import { api } from '../../rainwaveApi/api';
import type { components } from '../../rainwaveApi/rainwave-openapi';
import type { RainwaveParams, RainwaveResponse } from '../../rainwaveApi/types';
import { navigateTo } from '../../router/navigateTo';
import type { RouterOnChangeListener } from '../../router/router';
import { router } from '../../router/router';
import { updateDetailTableRows } from '../detailTable/detailTableRow/updateDetailTableRows';
import { errorCard } from '../errorCard/errorCard';
import { updateFaveElements, updateFaveElementsAllSongs } from '../fave/updateFaveElements';
import { LoadingEffect } from '../loadingEffect/loadingEffect';
import { Panel } from '../panel/panel';
import { albumDetail } from './albumDetail/albumDetail';
import { artistDetail } from './artistDetail/artistDetail';
import type { DetailRenderers, DetailRoute, DetailSongRow } from './detailPanel.context';
import { groupDetail } from './groupDetail/groupDetail';
import { listenerDetail } from './listenerDetail/listenerDetail';

const detailRenderers: DetailRenderers = {
  album: (payload) => albumDetail(payload),
  artist: (payload) => artistDetail(payload),
  group: (payload) => groupDetail(payload),
  listener: (payload) => listenerDetail(payload),
};

class DetailPanel extends Panel {
  private currentlyOpenRoute: DetailRoute | undefined;
  private currentlyOpenId: number | undefined;
  private inFlightPromises: Record<DetailRoute, Map<number, Promise<void>>> = {
    album: new Map(),
    artist: new Map(),
    group: new Map(),
    listener: new Map(),
  };

  // Used to refresh rendered song data on song change, so that if the user has
  // an album open that just went on or came off cooldown, it gets updated
  // without needing a reload from the server.
  private detailSongRows: DetailSongRow[];
  private schedHistory: components['schemas']['sched_history'];
  private albumsDiff: components['schemas']['album_diff'];

  constructor() {
    super();

    this.detailSongRows = [];
    this.schedHistory = [];
    this.albumsDiff = [];

    api.addEventListener('fave_album_result', (payload) => {
      updateFaveElements('album-fave', payload, this.el);
    });
    api.addEventListener('fave_song_result', (payload) => {
      updateFaveElements('song-fave', payload, this.el);
    });
    api.addEventListener('fave_all_songs_result', (payload) => {
      updateFaveElementsAllSongs(payload, this.el);
    });
    api.addEventListener('sched_history', (payload) => {
      this.schedHistory = payload;
    });
    api.addEventListener('album_diff', (payload) => {
      this.albumsDiff = payload;
    });
    api.addEventListener('sdk_schedule_synced', this.onScheduleSync);

    router.addEventListener('change', this.onRouteChange);
  }

  clearContent = (): void => {
    this.el.replaceChildren();
    this.currentlyOpenId = undefined;
    this.currentlyOpenRoute = undefined;
    this.detailSongRows = [];
  };

  onScheduleSync = (): void => {
    if (!this.isOpen() || !this.currentlyOpenRoute || !this.currentlyOpenId) {
      this.clearContent();
      return;
    } else {
      updateDetailTableRows(this.albumsDiff, this.schedHistory, this.detailSongRows, []);
    }
  };

  changeRoute = async (route: DetailRoute, id: number): Promise<void> => {
    this.open();

    // This stores the loading promise first
    const loadingPromise = this.loadRoutePayload(route, id);

    // This will cause a hash change and onRouteChange to fire,
    // which will then see the loading promise set above and prevent
    // a double-load.
    navigateTo(route, id);

    return loadingPromise;
  };

  onClose = (): void => {
    navigateTo(router.currentRoute, undefined);
  };

  private setBusy = (busy: boolean): void => {
    this.el.querySelector('.loading-effect')?.remove();
    if (busy) {
      const header = this.getHeader() || this.setHeader('');
      header.appendChild(LoadingEffect.create());
    }
    this.setLoading(busy);
  };

  private matchesCurrentRoute = (route: DetailRoute, id: number): boolean => {
    if (router.currentRoute !== route) {
      return false;
    }
    if (!router.currentId) {
      return true;
    }
    return router.currentId === id;
  };

  // oxlint-disable-next-line typescript/no-unnecessary-type-parameters
  private loadRoutePayload = async <T extends DetailRoute>(route: T, id: number): Promise<void> => {
    const inflight = this.inFlightPromises[route].get(id);
    if (inflight) {
      this.setBusy(true);
      return inflight;
    }

    if (this.currentlyOpenRoute === route && this.currentlyOpenId === id) {
      this.setBusy(false);
      return;
    }

    this.setBusy(true);

    const loadingPromise = api
      .fetch(route, { id } as RainwaveParams<T>)
      .then((payload: RainwaveResponse<T>): void => {
        if (!this.matchesCurrentRoute(route, id)) {
          return;
        }
        this.currentlyOpenRoute = route;
        this.currentlyOpenId = id;
        const { header, body, detailSongRows } = detailRenderers[route](payload);
        this.setHeader(header);
        this.replaceBody(body);
        this.setBusy(false);
        this.detailSongRows = detailSongRows;
      })
      .catch((e: unknown) => {
        if (!this.matchesCurrentRoute(route, id)) {
          return;
        }
        this.onError(e);
        this.setBusy(false);
      })
      .finally(() => {
        this.inFlightPromises[route].delete(id);
      });

    this.inFlightPromises[route].set(id, loadingPromise);

    return loadingPromise;
  };

  private onRouteChange: RouterOnChangeListener = ([route, id]): void => {
    if (route && route in detailRenderers && id) {
      this.open();

      void this.loadRoutePayload(route as DetailRoute, id);
    } else {
      this.close();
    }
  };

  onError = (apiError: unknown): void => {
    this.clearContent();
    this.setHeader($l('error'));
    this.replaceBody(errorCard(apiError));
  };
}

const detailPanelSingleton = new DetailPanel();

export { detailPanelSingleton, DetailPanel };

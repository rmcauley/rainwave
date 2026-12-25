import { $l } from '../../language';
import { api } from '../../rainwaveApi/api';
import type { RainwaveParams, RainwaveResponse } from '../../rainwaveApi/types';
import { navigateTo } from '../../router/navigateTo';
import { router } from '../../router/router';
import { errorCard } from '../errorCard/errorCard';
import { updateFaveElements, updateFaveElementsAllSongs } from '../fave/updateFaveElements';
import { LoadingEffect } from '../loadingEffect/loadingEffect';
import { Panel } from '../panel/panel';
import { albumDetail } from './albumDetail/albumDetail';
import { artistDetail } from './artistDetail/artistDetail';
import { groupDetail } from './groupDetail/groupDetail';
import { listenerDetail } from './listenerDetail/listenerDetail';

type DetailRoute = 'album' | 'artist' | 'group' | 'listener';

const detailRenderers: {
  [K in DetailRoute]: (payload: RainwaveResponse<K>) => {
    header: string;
    body: HTMLElement | DocumentFragment;
  };
} = {
  album: (payload) => albumDetail(payload.album),
  artist: (payload) => artistDetail(payload.artist),
  group: (payload) => groupDetail(payload.group),
  listener: (payload) => listenerDetail(payload.listener),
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

  constructor() {
    super();

    api.addEventListener('fave_album_result', (payload) => {
      updateFaveElements('album-fave', payload, this.el);
    });
    api.addEventListener('fave_song_result', (payload) => {
      updateFaveElements('song-fave', payload, this.el);
    });
    api.addEventListener('fave_all_songs_result', (payload) => {
      updateFaveElementsAllSongs(payload, this.el);
    });

    api.addEventListener('album_diff', (payload) => {
      if (!this.isOpen() || !this.currentlyOpenRoute || !this.currentlyOpenId) {
        this.el.replaceChildren();
        this.currentlyOpenId = undefined;
        this.currentlyOpenRoute = undefined;
        return;
      }

      // TODO: This works for the album route, but not for artist or group
      const isPanelAffectedByDiff = payload.find((album) => album.id === this.currentlyOpenId);
      if (isPanelAffectedByDiff) {
        // TODO: refresh the contents, requires major rewrite of how the contents work
      }
    });

    router.addEventListener('change', ([route, itemId]) => {
      if (route && route in detailRenderers && itemId) {
        this.onRouteChange([route as DetailRoute, itemId]);
      } else {
        this.close();
      }
    });
  }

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
        const { header, body } = detailRenderers[route](payload);
        this.setHeader(header);
        this.replaceBody(body);
        this.setBusy(false);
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

  private onRouteChange = ([route, id]: [DetailRoute, number]): void => {
    this.open();

    void this.loadRoutePayload(route, id);
  };

  onError = (apiError: unknown): void => {
    this.setHeader($l('error'));
    this.replaceBody(errorCard(apiError));
    this.currentlyOpenId = undefined;
    this.currentlyOpenRoute = undefined;
  };
}

export { DetailPanel };

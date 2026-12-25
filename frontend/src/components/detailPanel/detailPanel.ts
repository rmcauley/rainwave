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
        void this.loadRoutePayload(this.currentlyOpenRoute, this.currentlyOpenId);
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

  private shouldOpenRoute = (route: DetailRoute, id: number): boolean => {
    if (this.currentlyOpenRoute === route && this.currentlyOpenId === id) {
      return false;
    }
    return true;
  };

  changeRoute = async (route: DetailRoute, id: number): Promise<void> => {
    this.open();

    if (!this.shouldOpenRoute(route, id)) {
      return;
    }

    this.currentlyOpenRoute = route;
    this.currentlyOpenId = id;

    navigateTo(route, id);

    return this.loadRoutePayload(route, id);
  };

  // oxlint-disable-next-line typescript/no-unnecessary-type-parameters
  private loadRoutePayload = async <T extends DetailRoute>(route: T, id: number): Promise<void> => {
    this.currentlyOpenRoute = route;
    this.currentlyOpenId = id;

    const existingLoadingEffect = this.el.querySelector('.loading-effect');
    if (existingLoadingEffect) {
      existingLoadingEffect.remove();
    }

    const loadingEffect = LoadingEffect.create();
    const loadingDest = this.getHeader() || this.setHeader('');
    loadingDest.appendChild(loadingEffect);

    this.setLoading(true);

    return api
      .fetch(route, { id } as RainwaveParams<T>)
      .then((payload: RainwaveResponse<T>): void => {
        if (this.currentlyOpenRoute !== route || this.currentlyOpenId !== id) {
          return;
        }
        this.setLoading(false);
        this.currentlyOpenRoute = route;
        this.currentlyOpenId = id;
        const { header, body } = detailRenderers[route](payload);
        this.setHeader(header);
        this.replaceBody(body);
      })
      .catch((e: unknown) => {
        if (this.currentlyOpenRoute !== route || this.currentlyOpenId !== id) {
          return;
        }
        this.onError(e);
        this.setLoading(false);
      })
      .finally(() => {
        if (loadingEffect) {
          loadingEffect.remove();
        }
      });
  };

  private onRouteChange = ([route, id]: [DetailRoute, number]): void => {
    this.open();

    if (!this.shouldOpenRoute(route, id)) {
      return;
    }

    void this.loadRoutePayload(route, id);
  };

  onError = (apiError: unknown): void => {
    this.setHeader($l('error'));
    this.replaceBody(errorCard(apiError));
    this.currentlyOpenId = undefined;
    this.currentlyOpenRoute = undefined;
  };
}

const detailPanel = new DetailPanel();

export { detailPanel, DetailPanel };

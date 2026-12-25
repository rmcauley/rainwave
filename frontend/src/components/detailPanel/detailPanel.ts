import { api } from '../../rainwaveApi/api';
import type { RainwaveParams, RainwaveResponse } from '../../rainwaveApi/types';
import { navigateTo } from '../../router/navigateTo';
import { router } from '../../router/router';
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
    api.addEventListener('sdk_schedule_synced', () => {
      if (this.currentlyOpenRoute && this.currentlyOpenId) {
        if (this.isOpen()) {
          this.onRouteChange([this.currentlyOpenRoute, this.currentlyOpenId]);
        } else {
          this.el.replaceChildren();
        }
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

    this.currentlyOpenRoute = route;
    this.currentlyOpenId = id;

    return this.loadRoutePayload(route, id, false);
  };

  // oxlint-disable-next-line typescript/no-unnecessary-type-parameters
  private loadRoutePayload = async <T extends DetailRoute>(
    route: T,
    id: number,
    renderLoadingEffect: boolean,
  ): Promise<void> => {
    this.currentlyOpenRoute = route;
    this.currentlyOpenId = id;

    navigateTo(route, id);

    let loadingEffect: LoadingEffect | undefined;
    if (renderLoadingEffect) {
      loadingEffect = LoadingEffect.create();
      const loadingDest = this.getHeader() || this.setHeader('');
      loadingDest.appendChild(loadingEffect);
    }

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

    if (this.currentlyOpenRoute === route && this.currentlyOpenId === id) {
      return;
    }

    this.currentlyOpenRoute = route;
    this.currentlyOpenId = id;

    void this.loadRoutePayload(route, id, true);
  };

  onError = (_err: unknown): void => {
    // TODO: this
  };
}

const detailPanel = new DetailPanel();

export { detailPanel, DetailPanel };

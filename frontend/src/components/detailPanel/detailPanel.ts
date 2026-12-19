import { api } from '../../rainwaveApi/api';
import type { RainwaveParams, RainwaveResponse } from '../../rainwaveApi/types';
import { router } from '../../router/router';
import { updateFaveElements, updateFaveElementsAllSongs } from '../fave/updateFaveElements';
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
    super('detail-panel');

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
        this.onRouteChange([this.currentlyOpenRoute, this.currentlyOpenId]);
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

  // oxlint-disable-next-line typescript/no-unnecessary-type-parameters
  onRouteChange = <T extends DetailRoute>([route, id]: [T, number]): void => {
    this.open();

    this.currentlyOpenRoute = route;
    this.currentlyOpenId = id;

    api
      .fetch(route, { id } as RainwaveParams<T>)
      .then((payload: RainwaveResponse<T>) => {
        if (this.currentlyOpenRoute !== route || this.currentlyOpenId !== id) {
          return;
        }
        this.currentlyOpenRoute = route;
        this.currentlyOpenId = id;
        const { header, body } = detailRenderers[route](payload);
        this.setHeader(document.createTextNode(header));
        this.replaceBody(body);
      })
      .catch(this.onError);
  };

  onError = (_err: unknown): void => {
    // TODO: this
  };
}

export { DetailPanel };

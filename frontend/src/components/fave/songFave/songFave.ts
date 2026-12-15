import { api } from '../../../rainwaveApi/api';
import type { operations } from '../../../rainwaveApi/rainwave-openapi';
import type { BaseRating } from '../../ratings/baseRating/baseRating';
import type { FaveableObject } from '../baseFave/baseFave';
import { BaseFave } from '../baseFave/baseFave';

class SongFave extends BaseFave {
  static create(
    itemId: number,
    song: FaveableObject,
    faveHighlightElement: HTMLElement,
    ratingElement: BaseRating,
  ): SongFave {
    const el = document.createElement('song-fave');
    el.render(itemId, song, faveHighlightElement, ratingElement);
    return el;
  }

  async doFaveApiCall(
    itemId: number,
    setTo: boolean,
  ): Promise<operations['faveSong']['responses']['default']['content']['application/json']> {
    return api.fetch('fave_song', { fave: setTo, song_id: itemId });
  }
}

customElements.define('song-fave', SongFave);

declare global {
  interface HTMLElementTagNameMap {
    'song-fave': SongFave;
  }
}

export { SongFave };

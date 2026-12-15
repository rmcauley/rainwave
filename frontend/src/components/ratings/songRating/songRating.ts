import type { RatableObject } from '../baseRating/baseRating';
import { BaseSongRating } from './baseSongRating';

class SongRating extends BaseSongRating {
  static create(itemId: number, ratingObject: RatableObject): SongRating {
    const element = document.createElement('song-rating');
    element.render(itemId, ratingObject);
    element.addRatingEventListeners();
    return element;
  }
}

customElements.define('song-rating', SongRating);

declare global {
  interface HTMLElementTagNameMap {
    'song-rating': SongRating;
  }
}

export { BaseSongRating, SongRating };

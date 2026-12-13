import type { RatableObject } from '../baseRating/baseRating';
import { BaseRating } from '../baseRating/baseRating';

type AlbumRatableObject = RatableObject & { rating_complete: boolean };

class AlbumRating extends BaseRating {
  static observedAttributes = [...BaseRating.observedAttributes, 'rating-complete'];

  get ratingComplete(): boolean | undefined {
    if (!this.getAttribute('rating-complete')) {
      return undefined;
    }
    return this.getAttribute('rating-complete') === 'true';
  }
  set ratingComplete(value: boolean | undefined) {
    this.setAttribute('rating-complete', value ? 'true' : 'false');

    if (value) {
      this.classList.remove('rating--incomplete');
    } else {
      this.classList.add('rating--incomplete');
    }
  }

  static create(itemId: number, ratingObject: AlbumRatableObject): AlbumRating {
    const element = document.createElement('album-rating');
    element.render(itemId, ratingObject);
    element.ratingComplete = ratingObject.rating_complete;
    return element;
  }
}

customElements.define('album-rating', AlbumRating);

declare global {
  interface HTMLElementTagNameMap {
    'album-rating': AlbumRating;
  }
}

export { AlbumRating };

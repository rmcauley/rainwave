import { BaseSongRating } from '../songRating/baseSongRating';
import type { SongRating } from '../songRating/songRating';

class FakeRating extends BaseSongRating {
  static create(callback: (newRating: number | null) => void): SongRating {
    const element = document.createElement('fake-rating');
    element.showRatingDelete = true;
    element.render(0, { rating: null, rating_user: null });
    element.addRatingEventListeners();
    element.onFakeChange = callback;
    return element;
  }

  onFakeChange?: (newRating: number | null) => void;

  submitSongRating = (newRating: number): void => {
    if (this.onFakeChange) {
      this.onFakeChange(newRating);
    }
    this.userRating = newRating;
  };

  onRatingDeleteClick = (): void => {
    if (this.onFakeChange) {
      this.onFakeChange(null);
    }
    this.userRating = null;
  };
}

customElements.define('fake-rating', FakeRating);

declare global {
  interface HTMLElementTagNameMap {
    'fake-rating': FakeRating;
  }
}

export { FakeRating };

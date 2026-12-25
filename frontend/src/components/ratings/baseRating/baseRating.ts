import { formatRating } from '../../../helpers/formatRating';

import './baseRating.css';

type RatableObject = { rating: number | null; rating_user: number | null };

abstract class BaseRating extends HTMLElement {
  public hideGlobalRating = false;
  public hideUserRating = false;

  protected ratingNumber: HTMLElement | undefined;
  protected ratingNumberContainer: HTMLElement | undefined;
  protected ratingBar: HTMLElement | undefined;

  static observedAttributes = ['user-rating', 'global-rating', 'hover-rating'];

  protected getRatingAttribute = (attrib: string): number | null | undefined => {
    if (!this.hasAttribute(attrib)) {
      return undefined;
    }
    const value = this.getAttribute(attrib);
    if (value) {
      const numValue = Number(value);
      if (!Number.isNaN(numValue)) {
        return numValue;
      }
    }
    return null;
  };

  protected setRatingAttribute = (attrib: string, value: number | null | undefined): void => {
    if (value === undefined) {
      this.removeAttribute(attrib);
    } else if (value === null) {
      this.setAttribute(attrib, '');
    } else {
      this.setAttribute(attrib, value.toString());
    }
  };

  get hoverRating(): number | null | undefined {
    return this.getRatingAttribute('hover-rating');
  }
  set hoverRating(value: number | null | undefined) {
    this.setRatingAttribute('hover-rating', value);
  }

  get userRating(): number | null | undefined {
    return this.getRatingAttribute('user-rating');
  }
  set userRating(value: number | null | undefined) {
    this.setRatingAttribute('user-rating', value);
  }

  get globalRating(): number | null | undefined {
    return this.getRatingAttribute('global-rating');
  }
  set globalRating(value: number | null | undefined) {
    this.setRatingAttribute('global-rating', value);
  }

  get showGlobalRating(): boolean {
    return this.classList.contains('rating--show-global');
  }
  set showGlobalRating(showGlobalRating: boolean) {
    if (showGlobalRating) {
      this.classList.add('rating--show-global');
    } else {
      this.classList.remove('rating--show-global');
    }
  }

  render = (itemId: number, ratingObject: RatableObject): void => {
    this.ratingNumberContainer = document.createElement('div');
    this.ratingNumberContainer.classList.add('rating-number-container');
    this.appendChild(this.ratingNumberContainer);

    this.ratingNumber = document.createElement('div');
    this.ratingNumber.classList.add('rating-number');
    this.ratingNumberContainer.appendChild(this.ratingNumber);

    this.ratingBar = document.createElement('div');
    this.ratingBar.classList.add('rating-bar');
    this.appendChild(this.ratingBar);

    this.dataset.itemId = itemId.toString();
    this.classList.add('rating');

    this.userRating = ratingObject.rating_user;
    this.globalRating = ratingObject.rating;
  };

  attributeChangedCallback(_name: string, _old: string | null, _value: string | null): void {
    this.ratingAttributeChangedCallback();
  }

  ratingAttributeChangedCallback(): void {
    if (!this.ratingBar || !this.ratingNumber) {
      return;
    }

    if (this.hoverRating) {
      this.classList.add('rating--user');
      this.ratingBar.style.setProperty('--rating', this.hoverRating.toString());
      this.ratingNumber.textContent = formatRating(this.hoverRating);
    } else if (this.userRating && !this.hideUserRating) {
      this.classList.add('rating--user');
      this.ratingBar.style.setProperty('--rating', this.userRating.toString());
      this.ratingNumber.textContent = formatRating(this.userRating);
    } else if (!this.hideGlobalRating) {
      this.classList.remove('rating--user');
      this.ratingBar.style.setProperty('--rating', (this.globalRating || 0).toString());
      this.ratingNumber.textContent = formatRating(this.globalRating || 0);
    } else {
      this.classList.remove('rating--user');
      this.ratingBar.style.setProperty('--rating', '0');
      this.ratingNumber.textContent = '';
    }
  }
}

export { BaseRating };
export type { RatableObject };

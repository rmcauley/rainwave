import { formatRating } from '../../../helpers/formatRating';

import './baseRating.css';

type RatableObject = { rating: number | null; rating_user: number | null };

abstract class BaseRating extends HTMLElement {
  private ratingNumber: HTMLElement | undefined;
  protected ratingObject: RatableObject | undefined;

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

  render = (itemId: number, ratingObject: RatableObject): void => {
    this.dataset.itemId = itemId.toString();
    this.classList.add('rating');
    this.ratingNumber = document.createElement('div');
    this.ratingNumber.classList.add('rating-number');
    this.appendChild(this.ratingNumber);
    if (itemId === 2575) {
      console.log(ratingObject.rating, ratingObject);
    }
    this.ratingObject = ratingObject;
    this.userRating = ratingObject.rating_user;
    this.globalRating = ratingObject.rating;
    console.log(this.globalRating);
  };

  attributeChangedCallback(_name: string, _old: string | null, _value: string | null): void {
    this.ratingAttributeChangedCallback();
  }

  ratingAttributeChangedCallback(): void {
    if (this.hoverRating) {
      this.classList.add('rating--user');
      this.style.setProperty('--rating', this.hoverRating.toString());
      if (this.ratingNumber) {
        this.ratingNumber.textContent = formatRating(this.hoverRating);
      }
    } else if (this.userRating) {
      this.classList.add('rating--user');
      this.style.setProperty('--rating', this.userRating.toString());
      if (this.ratingNumber) {
        this.ratingNumber.textContent = formatRating(this.userRating);
      }
      if (this.ratingObject !== undefined) {
        this.ratingObject.rating_user = this.userRating;
      }
    } else {
      this.classList.remove('rating--user');
      this.style.setProperty('--rating', (this.globalRating || 0).toString());
      if (this.ratingNumber) {
        this.ratingNumber.textContent = '';
      }
      if (this.ratingObject && this.globalRating !== undefined) {
        this.ratingObject.rating = this.globalRating;
      }
    }
  }
}

export { BaseRating };
export type { RatableObject };

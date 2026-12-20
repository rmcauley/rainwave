import { formatRating } from '../../../helpers/formatRating';
import { hasTouchInput } from '../../../helpers/hasTouchInput';
import { svgIcon } from '../../../helpers/svg';
import { preferences } from '../../../preferences/preferences';
import { api } from '../../../rainwaveApi/api';
import type { components } from '../../../rainwaveApi/rainwave-openapi';
import { showErrorTooltip } from '../../errorTooltip/errorTooltip';
import { BaseRating } from '../baseRating/baseRating';
import { startTouchRating } from '../touchRating/touchRating';
import { getRatingFromMouse } from './getRatingFromMouse';

abstract class BaseSongRating extends BaseRating {
  public showRatingDelete = false;

  addRatingEventListeners = (): void => {
    if (api.userId > 1) {
      if (hasTouchInput) {
        this.addEventListener('pointerdown', this.onRatingPointerDown);
      }

      if (this.ratingBar) {
        this.ratingBar.addEventListener('click', this.onRatingClick);
        this.ratingBar.addEventListener('mousemove', this.onRatingMouseMove);
        this.ratingBar.addEventListener('mouseleave', this.onRatingMouseLeave);
      }

      if (this.ratingNumberContainer) {
        this.ratingNumberContainer.addEventListener('mouseenter', this.onRatingNumberMouseEnter);
        this.ratingNumberContainer.addEventListener('mouseleave', this.onRatingNumberMouseLeave);
      }
    }
  };

  onRatingError = (confirmElement: HTMLElement): void => {
    confirmElement.textContent = '!';
    confirmElement.classList.add('song-rating-confirm-error');
    setTimeout(() => {
      confirmElement.style.opacity = '0';
      setTimeout(() => {
        this.removeChild(confirmElement);
      }, 250);
    }, 1500);
  };

  submitSongRating = (newRating: number): void => {
    const songId = Number(this.dataset.songId);
    if (!songId || Number.isNaN(songId)) {
      return;
    }

    const confirm = document.createElement('div');
    confirm.className = 'rating-confirm';
    confirm.textContent = formatRating(newRating);
    confirm.style.transform = `translateX(${Math.round((newRating / 5.0) * 50 - 15)}px) scaleX(0.2)`;
    this.insertBefore(confirm, this.firstChild);
    requestAnimationFrame(() => {
      confirm.classList.add('rating-confirm--confirming');
    });

    api
      .fetch('rate', { rating: newRating, song_id: songId })
      .then((payload) => {
        this.onRatingResult(payload.rate_result, confirm);
      })
      .catch((err: unknown) => {
        showErrorTooltip(err, this);
      });
  };

  onRatingResult = (payload: components['schemas']['rate_result'], confirm: HTMLElement): void => {
    if (!payload.success) {
      showErrorTooltip(payload.text, this);
      this.onRatingError(confirm);
    } else {
      requestAnimationFrame(() => {
        confirm.classList.add('rating-confirm--confirmed');
      });
    }
    // Do not set this.rating here - the global rate_result API handler does this
    setTimeout(() => {
      confirm.classList.add('rating-confirm--fading');
      confirm.style.opacity = '0';
      setTimeout(() => {
        this.removeChild(confirm);
      }, 250);
    }, 1500);
  };

  onRatingClick = (evt: MouseEvent): void => {
    this.submitSongRating(getRatingFromMouse(evt));
  };

  onRatingMouseMove = (evt: MouseEvent): void => {
    this.hoverRating = getRatingFromMouse(evt);
  };

  onRatingNumberMouseLeave = (): void => {
    this.ratingNumberContainer?.querySelectorAll('.rating-delete').forEach((el) => {
      el.remove();
    });
    this.classList.remove('rating--show-delete');
  };

  onRatingNumberMouseEnter = (): void => {
    if (
      this.ratingNumberContainer &&
      this.userRating &&
      (this.showRatingDelete || preferences.store.showDeleteRatingButton)
    ) {
      const ratingDelete = document.createElement('div');
      ratingDelete.className = 'rating-delete';
      ratingDelete.appendChild(svgIcon('rw-clear-input'));
      ratingDelete.addEventListener('click', this.onRatingDeleteClick);
      this.ratingNumberContainer.insertBefore(ratingDelete, this.ratingNumberContainer.firstChild);
      this.classList.add('rating--show-delete');
    }
  };

  onRatingDeleteClick = (): void => {
    // TODO
  };

  onRatingMouseLeave = (): void => {
    this.hoverRating = null;
  };

  onRatingPointerDown = (evt: PointerEvent): void => {
    startTouchRating(evt, this);
  };
}

export { BaseSongRating };

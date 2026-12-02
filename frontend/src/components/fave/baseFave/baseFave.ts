import { svgIcon } from '../../../helpers/svg';
import { api } from '../../../rainwaveApi/api';
import { showErrorTooltip } from '../../errorTooltip/errorTooltip';

import './baseFave.css';

type FaveableObject = { fave: boolean | null };

abstract class BaseFave extends HTMLElement {
  private faveHighlightElement: HTMLElement | undefined;

  static observedAttributes = ['fave'];

  get fave(): boolean {
    return this.getAttribute('fave') === 'true';
  }
  set fave(value: boolean) {
    this.setAttribute('fave', value ? 'true' : 'false');
  }

  render(
    itemId: number,
    itemObject: FaveableObject,
    faveHighlightElement: HTMLElement | undefined,
  ): void {
    this.dataset.itemId = itemId.toString();
    this.classList.add('fave');
    this.appendChild(svgIcon('#rw-fave-empty'));
    this.appendChild(svgIcon('#rw-fave-fill'));

    if (api.user.id > 1) {
      this.addEventListener('click', this.onFaveClick);
    }

    this.faveHighlightElement = faveHighlightElement;

    this.fave = itemObject.fave || false;
  }

  attributeChangedCallback(name: string, _old: string | null, value: string | null): void {
    if (name === 'fave') {
      if (value === 'true') {
        this.classList.add('fave--faved');
        if (this.faveHighlightElement) {
          this.faveHighlightElement.classList.add('fave-highlight');
        }
      } else {
        this.classList.remove('fave--faved');
        if (this.faveHighlightElement) {
          this.faveHighlightElement.classList.remove('fave-highlight');
        }
      }
    }
  }

  abstract doFaveApiCall(itemId: number, setTo: boolean): Promise<unknown>;

  onFaveClick = (): void => {
    const itemId = Number(this.dataset.itemId);
    if (!itemId || Number.isNaN(itemId)) {
      return;
    }
    this.classList.add('fave--clicked');
    this.doFaveApiCall(itemId, !this.fave)
      // There is no need to handle the `then` case in here - the updateFaveElements.ts
      // function will handle flipping this element to the correct value.
      .catch((err: unknown) => {
        showErrorTooltip(err, this);
      })
      .finally(() => {
        this.classList.remove('fave--clicked');
      });
  };
}

export { BaseFave };
export type { FaveableObject };

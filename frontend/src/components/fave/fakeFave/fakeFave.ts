import { BaseFave } from '../baseFave/baseFave';

class FakeFave extends BaseFave {
  static create(callback: (setTo: boolean) => void): FakeFave {
    const el = document.createElement('fake-fave');
    el.render(0, { fave: false }, undefined, undefined);
    el.onFaveChange = callback;
    return el;
  }

  onFaveChange?: (setTo: boolean) => void;

  doFaveApiCall = async (_itemId: number, setTo: boolean): Promise<unknown> => {
    this.fave = setTo;
    if (this.onFaveChange) {
      this.onFaveChange(setTo);
    }

    return Promise.resolve(null);
  };
}

customElements.define('fake-fave', FakeFave);

declare global {
  interface HTMLElementTagNameMap {
    'fake-fave': FakeFave;
  }
}

export { FakeFave };

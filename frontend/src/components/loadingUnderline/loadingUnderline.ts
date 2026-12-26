import './loadingUnderline.css';

class LoadingUnderline extends HTMLElement {
  static create(): LoadingUnderline {
    const element = document.createElement('loading-underline');
    element.className = 'loading-underline';

    const swipeOut = document.createElement('div');
    swipeOut.className = 'loading-underline-out-swiper';
    element.appendChild(swipeOut);
    swipeOut.addEventListener('transitionend', (evt) => {
      if (evt.target === swipeOut && evt.propertyName === 'transform') {
        element.remove();
      }
    });

    const creeper = document.createElement('div');
    creeper.className = 'loading-underline-creeper';
    swipeOut.appendChild(creeper);

    const swipeIn = document.createElement('div');
    swipeIn.className = 'loading-underline-in-swiper';
    creeper.appendChild(swipeIn);

    return element;
  }

  finish = (): void => {
    this.classList.add('loading-underline--finish');
  };

  finishWithResult = (
    result: HTMLElement | SVGSVGElement | DocumentFragment,
    variant: 'normal' | 'error',
  ): void => {
    this.classList.add('loading-underline--with-result');
    if (variant === 'error') {
      this.classList.add('loading-underline--error');
    }

    const resultEl = document.createElement('div');
    resultEl.className = 'loading-underline-result';
    resultEl.appendChild(result);
    this.appendChild(resultEl);

    resultEl.addEventListener('transitionend', () => {
      this.finish();
    });
  };
}

customElements.define('loading-underline', LoadingUnderline);

declare global {
  interface HTMLElementTagNameMap {
    'loading-underline': LoadingUnderline;
  }
}

export { LoadingUnderline };

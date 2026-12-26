import './loadingUnderline.css';

class LoadingUnderline extends HTMLElement {
  static create(): LoadingUnderline {
    const element = document.createElement('loading-underline');
    element.className = 'loading-underline';
    element.addEventListener('animationend', () => {
      element.remove();
    });

    const creeper = document.createElement('div');
    creeper.className = 'loading-underline-creeper';
    element.appendChild(creeper);

    const bar = document.createElement('div');
    bar.className = 'loading-underline-bar';
    creeper.appendChild(bar);

    return element;
  }

  finish = (): void => {
    this.classList.add('loading-underline--finish');
  };
}

customElements.define('loading-underline', LoadingUnderline);

declare global {
  interface HTMLElementTagNameMap {
    'loading-underline': LoadingUnderline;
  }
}

export { LoadingUnderline };

import './loadingEffect.css';

const DURATION = 2400;
const BARS = 8;

class LoadingEffect extends HTMLElement {
  static create(): LoadingEffect {
    const element = document.createElement('loading-effect');
    element.className = 'loading-effect';
    for (let i = 0; i < BARS; i += 1) {
      const bar = document.createElement('div');
      bar.className = 'loading-effect-bar';
      bar.style.animationDuration = `${DURATION}ms`;
      bar.style.animationDelay = `-${Math.round((DURATION / BARS) * i)}ms`;
      element.appendChild(bar);
    }
    return element;
  }
}

customElements.define('loading-effect', LoadingEffect);

declare global {
  interface HTMLElementTagNameMap {
    'loading-effect': LoadingEffect;
  }
}

export { LoadingEffect };

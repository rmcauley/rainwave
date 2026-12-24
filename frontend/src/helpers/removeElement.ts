import { THEME_TRANSITION_DURATION } from '../theme.js';

function removeElement(el: HTMLElement, timeout = THEME_TRANSITION_DURATION): void {
  if (document.body.classList.contains('loading')) {
    if (el.parentNode) {
      el.parentNode.removeChild(el);
    }
  } else {
    setTimeout(function () {
      el.remove();
    }, timeout);
    requestAnimationFrame(function () {
      el.style.opacity = '0';
    });
  }
}

export { removeElement };

const DEFAULT_TIMEOUT = 224; // same as --transition-duration from theme.css

function removeElement(el: HTMLElement, timeout = DEFAULT_TIMEOUT): void {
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

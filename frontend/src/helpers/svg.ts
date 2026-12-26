type SVGIcons =
  | 'rw-close'
  | 'rw-info'
  | 'rw-fave-stroke'
  | 'rw-fave-filled'
  | 'rw-search'
  | 'rw-pulldown'
  | 'rw-clear-input'
  | 'rw-external-link'
  | 'rw-user'
  | 'rw-sort'
  | 'rw-new-music'
  | 'rw-checkmark'
  | 'rw-error'
  | 'rw-request';

function svgIcon(icon: SVGIcons): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#${icon}`);
  svg.appendChild(use);

  return svg;
}

export { svgIcon };

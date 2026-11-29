import { svgIcon } from '../../helpers/svg';

import './panel.css';

abstract class Panel {
  el: HTMLElement;

  constructor(id: string) {
    const el = document.getElementById(id);
    if (!el) {
      throw new Error(`Could not find panel ${id}`);
    }
    this.el = el;
    this.el.classList.add('panel');
  }

  addHeader = (content: HTMLElement | DocumentFragment): void => {
    const header = document.createElement('div');
    header.className = 'panel-header';
    header.appendChild(content);

    const closeIcon = svgIcon('rw-close');
    closeIcon.classList.add('panel-header-close-icon');
    header.appendChild(closeIcon);
    closeIcon.addEventListener('click', this.close);

    this.el.appendChild(header);
  };

  addBody = (content: HTMLElement | DocumentFragment): void => {
    const body = document.createElement('div');
    body.className = 'panel-body';
    body.appendChild(content);
    this.el.appendChild(body);
  };

  open = (): void => {
    this.el.classList.add('panel--open');
  };

  close = (): void => {
    this.el.classList.remove('panel--open');
  };

  toggle = (): void => {
    if (this.el.classList.contains('panel--open')) {
      this.close();
    } else {
      this.open();
    }
  };
}

export { Panel };

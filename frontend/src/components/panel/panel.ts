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

  setHeader = (content: HTMLElement | DocumentFragment | Text, className?: string): void => {
    this.el.querySelectorAll('.panel-header').forEach((header) => {
      header.remove();
    });

    const header = document.createElement('div');
    header.className = 'panel-header';
    if (className) {
      header.classList.add(className);
    }
    header.appendChild(content);

    const closeIcon = svgIcon('rw-close');
    closeIcon.classList.add('panel-header-close-icon');
    header.appendChild(closeIcon);
    closeIcon.addEventListener('click', this.close);

    this.el.appendChild(header);
  };

  addBody = (content: HTMLElement | DocumentFragment): void => {
    if (content instanceof HTMLElement) {
      content.classList.add('panel-body');
      this.el.appendChild(content);
    } else {
      const panelBody = document.createElement('div');
      panelBody.className = 'panel-body';
      panelBody.appendChild(content);
      this.el.appendChild(panelBody);
    }
  };

  replaceBody = (content: HTMLElement | DocumentFragment): void => {
    this.el.querySelectorAll('.panel-body').forEach((body) => {
      body.remove();
    });
    this.addBody(content);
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

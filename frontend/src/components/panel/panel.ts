import { svgIcon } from '../../helpers/svg';

import './panel.css';

abstract class Panel {
  el: HTMLElement;

  constructor() {
    this.el = document.createElement('div');
    this.el.classList.add('panel');
    document.getElementById('main')!.appendChild(this.el);
  }

  getHeader = (): HTMLElement | null => {
    return this.el.querySelector('.panel-header');
  };

  setHeader = (
    content: HTMLElement | DocumentFragment | string,
    className?: string,
  ): HTMLElement => {
    this.el.querySelectorAll('.panel-header').forEach((header) => {
      header.remove();
    });

    const header = document.createElement('div');
    header.className = 'panel-header';
    if (className) {
      header.classList.add(className);
    }
    if (typeof content === 'string') {
      const headerText = document.createElement('div');
      headerText.className = 'panel-header-text';
      headerText.textContent = content;
      header.appendChild(headerText);
    } else {
      header.appendChild(content);
    }

    const closeIcon = svgIcon('rw-close');
    closeIcon.classList.add('panel-header-close-icon');
    header.appendChild(closeIcon);
    closeIcon.addEventListener('click', this.close);

    this.el.appendChild(header);

    return header;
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

  setLoading = (loading: boolean): void => {
    if (loading) {
      this.el.classList.add('panel--loading');
    } else {
      this.el.classList.remove('panel--loading');
    }
  };

  isOpen = (): boolean => {
    return this.el.classList.contains('panel--open');
  };

  open = (): void => {
    this.el.classList.add('panel--open');
  };

  close = (): void => {
    this.el.classList.remove('panel--open');
  };

  toggle = (): void => {
    if (this.isOpen()) {
      this.close();
    } else {
      this.open();
    }
  };
}

export { Panel };

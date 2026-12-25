import { getViewportWidth, isCurrentlyPowerUserMode } from '../../helpers/viewportSizeAndLayout';
import { preferences } from '../../preferences/preferences';
import { navigateTo } from '../../router/navigateTo';
import type { RouterOnChangeListener } from '../../router/router';
import { router, type Routes } from '../../router/router';
import type { DetailPanel } from '../detailPanel/detailPanel';
import { Panel } from '../panel/panel';
import { AlbumList } from './lists/albumList/albumList';
import { ArtistList } from './lists/artistList';
import { GroupList } from './lists/groupList';
import { RequestLineList } from './lists/requestLineList';
import { playlistHeaderTemplate } from './playlistHeader/playlistHeader.template';

import './playlist.css';

// Taken from ./playlist.css, determines if the playlist is currently
// "shadowed" behind the detail panel.  If it is shadowed, clicking on it
// should close the playlist panel.  If it is greater than this number,
// the playlist appears side by side with the detail panel and can be
// clicked on without affecting the detail panel.
const PLAYLIST_IS_SHADOWED_WIDTH = 950;

const routeToList = {
  album: 'albumList',
  artist: 'artistList',
  group: 'groupList',
  request_line: 'requestLineList',
} as const satisfies Partial<Record<keyof Routes, string>>;

const routeToTab = {
  album: 'albumTab',
  artist: 'artistTab',
  group: 'groupTab',
  request_line: 'requestLineTab',
} as const satisfies Partial<
  Record<keyof typeof routeToList, keyof ReturnType<typeof playlistHeaderTemplate> | undefined>
>;

const firstTab = 'album';
const lastTab = 'request_line';
const routeOrder = [firstTab, 'artist', 'group', lastTab] as const satisfies Array<
  keyof typeof routeToList
>;

const navKeys: Set<KeyboardEvent['key']> = new Set([
  'Backspace',
  'Escape',
  'ArrowDown',
  'ArrowUp',
  'PageUp',
  'PageDown',
  'Home',
  'End',
  'Tab',
]);
const fKeys = /^F\d+$/;
const searchChars = /^[\d\w\-.&':+~,]$/;

class Playlist extends Panel {
  private currentRoute: keyof typeof routeToList | undefined;
  private albumList: AlbumList;
  private artistList: ArtistList;
  private groupList: GroupList;
  private requestLineList: RequestLineList;
  private headerTemplate: ReturnType<typeof playlistHeaderTemplate>;
  private detailPanel: DetailPanel;

  constructor(detailPanel: DetailPanel) {
    super();

    this.detailPanel = detailPanel;
    this.headerTemplate = playlistHeaderTemplate();
    this.setHeader(this.headerTemplate.$root, 'playlist-header-container');

    this.albumList = new AlbumList(detailPanel);
    this.artistList = new ArtistList(detailPanel);
    this.groupList = new GroupList(detailPanel);
    this.requestLineList = new RequestLineList(detailPanel);

    router.addEventListener('change', this.onRoute);

    if (preferences.store.powerUserMode) {
      window.addEventListener('keydown', this.onKeyDown, { capture: true });
      window.addEventListener('keypress', this.onKeyPress, { capture: true });
    }

    document.getElementById('playlist-link')!.addEventListener('click', () => {
      if (!this.currentRoute) {
        const fromStorage = localStorage.getItem('playlist-tab');
        if (fromStorage && fromStorage in Object.keys(routeToList)) {
          navigateTo(fromStorage as keyof Routes, undefined);
        } else {
          navigateTo('album', undefined);
        }
      } else {
        navigateTo(this.currentRoute, undefined);
      }
    });
  }

  private onShadowedClick = (evt: MouseEvent): void => {
    if (this.currentRoute && getViewportWidth() <= PLAYLIST_IS_SHADOWED_WIDTH) {
      navigateTo(this.currentRoute, undefined);
      evt.stopPropagation();
    }
  };

  private onRoute: RouterOnChangeListener = ([newRoute, itemId]) => {
    if (!newRoute) {
      this.close();
      return;
    }

    if (!itemId) {
      return;
    }

    if (!Object.keys(routeToList).includes(newRoute)) {
      return;
    }

    this.onRouteValidated(newRoute as keyof typeof routeToList, itemId);
  };

  private onRouteValidated = (
    newRoute: keyof typeof routeToList,
    itemId: number | undefined,
  ): void => {
    if (this.currentRoute !== newRoute) {
      if (this.currentRoute) {
        const currentTabKey = routeToTab[this.currentRoute];
        if (currentTabKey) {
          this.headerTemplate[currentTabKey].classList.remove('playlist-header-tab--open');
        }
      }
      this.headerTemplate[routeToTab[newRoute]].classList.add('playlist-header-tab--open');
      this.replaceBody(this[routeToList[newRoute]].element);
      this.open();
    }

    this.currentRoute = newRoute;
    if (itemId) {
      this[routeToList[newRoute]].setOpenItem(itemId);
      this.el.classList.add('playlist--shadowed');
      this.el.addEventListener('click', this.onShadowedClick, { capture: true });
    } else {
      this.el.classList.remove('playlist--shadowed');
      this.el.removeEventListener('click', this.onShadowedClick, { capture: true });
    }
    this[routeToList[newRoute]].startLoad();
    localStorage.setItem('playlist-tab', this.currentRoute);
  };

  // TAB KEY HANDLING ***********************************

  tabBackwards = (): void => {
    const nextRoute = this.currentRoute
      ? (routeOrder.at(routeOrder.indexOf(this.currentRoute) - 1) ?? lastTab)
      : lastTab;
    navigateTo(nextRoute, undefined);
  };

  tabForwards = (): void => {
    const nextRoute = this.currentRoute
      ? (routeOrder.at(routeOrder.indexOf(this.currentRoute) + 1) ?? firstTab)
      : firstTab;
    navigateTo(nextRoute, undefined);
  };

  // KEY NAV ***********************************

  private shouldProcessKeyboardEvent = (evt: KeyboardEvent): boolean => {
    if (!isCurrentlyPowerUserMode()) {
      return false;
    }

    if (evt.ctrlKey || evt.altKey || evt.metaKey) {
      return false;
    }

    if (fKeys.test(evt.key)) {
      return false;
    }

    return navKeys.has(evt.key) || searchChars.test(evt.key);
  };

  private routeKey = (evt: KeyboardEvent): void => {
    // Tab dopesn't require an open list
    if (evt.key === 'Tab') {
      if (evt.shiftKey) {
        this.tabBackwards();
      } else {
        this.tabForwards();
      }
      return;
    }

    if (!this.currentRoute) {
      return;
    }

    if (evt.key === 'ArrowDown') {
      this[routeToList[this.currentRoute]].keyNavDown();
      return;
    } else if (evt.key === 'ArrowUp') {
      this[routeToList[this.currentRoute]].keyNavUp();
      return;
    } else if (evt.key === 'Enter') {
      this[routeToList[this.currentRoute]].keyNavEnter();
      return;
    } else if (evt.key === 'PageDown') {
      this[routeToList[this.currentRoute]].keyNavPageDown();
      return;
    } else if (evt.key === 'PageUp') {
      this[routeToList[this.currentRoute]].keyNavPageUp();
      return;
    } else if (evt.key === 'Home') {
      this[routeToList[this.currentRoute]].keyNavHome();
      return;
    } else if (evt.key === 'End') {
      this[routeToList[this.currentRoute]].keyNavEnd();
      return;
    } else if (searchChars.test(evt.key) || evt.key === ' ') {
      this[routeToList[this.currentRoute]].keyNavAddCharacter(evt.key);
      return;
    } else if (evt.key === 'Backspace') {
      this[routeToList[this.currentRoute]].keyNavBackspace();
      return;
    } else if (evt.key === 'Escape') {
      this[routeToList[this.currentRoute]].keyNavEscape();
      return;
    }
  };

  private handleKeyboardEvent = (evt: KeyboardEvent): void => {
    const target = evt.target as HTMLElement | undefined;
    if (target?.tagName.toLowerCase() === 'input') {
      return;
    }

    this.routeKey(evt);
    evt.preventDefault();
  };

  private onKeyPress = (evt: KeyboardEvent): void => {
    if (!this.shouldProcessKeyboardEvent(evt)) {
      return;
    }

    if (!navKeys.has(evt.key)) {
      this.handleKeyboardEvent(evt);
    } else {
      evt.preventDefault();
    }
  };

  private onKeyDown = (evt: KeyboardEvent): void => {
    if (!this.shouldProcessKeyboardEvent(evt)) {
      return;
    }

    if (navKeys.has(evt.key)) {
      this.handleKeyboardEvent(evt);
      evt.preventDefault();
    }
  };
}

export { Playlist };

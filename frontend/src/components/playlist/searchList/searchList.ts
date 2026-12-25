import { removeElement } from '../../../helpers/removeElement.js';
import { isCurrentlyPowerUserMode } from '../../../helpers/viewportSizeAndLayout.js';
import { makeSearchableString } from '../../../language/get-searchable-name.js';
import { $l } from '../../../language/index.js';
import { THEME_TRANSITION_DURATION } from '../../../theme.js';
import type { DetailPanel } from '../../detailPanel/detailPanel.js';
import { errorCard } from '../../errorCard/errorCard.js';
import { LoadingEffect } from '../../loadingEffect/loadingEffect.js';
import { searchListTemplate } from './searchList.template.js';

type SearchListItem = {
  id: number;
  name: string;
  nameSearchable: string;
};

type SearchListRenderElement = { el: HTMLElement; itemId: number };

// Controls how many items to render outside the strictly visible view
// to enable smoother scrolling
const OVERDRAW_ITEM_COUNT = 2;

// Loading bar: starts at this fraction, real progress fills the remainder
const LOADING_BAR_START = 0.15;
// How far past the last known progress the bar may creep while waiting on a page
const LOADING_BAR_CREEP_MAX = 0.1;
// Time constants in ms: creep speed, and how quickly the drawn bar chases its target
const LOADING_BAR_CREEP_TAU = 1000;
const LOADING_BAR_EASE_TAU = 200;
// The bar never reaches this until loading is actually finished
const LOADING_BAR_CEILING = 0.98;

abstract class SearchList<T extends SearchListItem> {
  private currentOpenItem: T | undefined;
  private fullHeight = 0;
  private keyNavCurrentItem: T | undefined;
  private keyNavItemBeforeSearch: T | undefined;
  private onLoadOpenItemId: number | undefined;
  private rafTimer: ReturnType<typeof requestAnimationFrame> | undefined;
  private scrollMargin = 5; // in items
  private scrollTop = 0;
  private scrollTopBeforeSearch: number | undefined;
  private visibleHeight = 0;

  private loadingBarProgress = LOADING_BAR_START; // last real progress from the API
  private loadingBarScaleX = 0; // fraction currently drawn
  private loadingBarTarget = LOADING_BAR_START; // what the drawn bar is chasing
  private loadingLastFrameTime = 0;
  private loadingLastProgressTime = 0;

  protected detailPanel: DetailPanel;
  protected itemById: Map<number, T> = new Map();
  protected itemHeight = 0;
  protected items: Array<T> = [];
  protected loaded = false;
  protected loading = false;
  protected renderElements: Map<number, SearchListRenderElement> = new Map();
  protected searchString = '';

  public element: HTMLElement;
  public template: ReturnType<typeof searchListTemplate>;
  public visibleItems: Array<T> = [];

  constructor(detailPanel: DetailPanel) {
    this.detailPanel = detailPanel;
    this.template = searchListTemplate();
    this.element = this.template.$root;

    this.template.searchClear.addEventListener('click', this.onSearchCancelClick);
    this.template.searchInput.addEventListener('input', this.onSearchInput);
    this.template.searchInput.addEventListener('keypress', this.onSearchKeyPress);
    this.template.list.addEventListener('scroll', this.onScroll, { passive: true });

    window.addEventListener('resize', this.onResize, { passive: true });
  }

  setItemHeight = (): void => {
    this.itemHeight = document.getElementById('measure-list-item')!.offsetHeight;
  };

  startLoad = (): void => {
    if (!this.loaded && !this.loading) {
      this.loading = true;
      this.template.loadingBarContainer.insertBefore(
        LoadingEffect.create(),
        this.template.loadingBarContainer.firstChild,
      );
      this.loadingLastFrameTime = performance.now();
      this.loadingLastProgressTime = this.loadingLastFrameTime;
      requestAnimationFrame(() => {
        this.template.searchInput.placeholder = $l('Loading...');
      });
      requestAnimationFrame(this.drawLoadingBarLoop);
      this.startLoadApi().catch(this.showApiError);
    }
  };

  // Written by Claude :(
  drawLoadingBarLoop: FrameRequestCallback = (now) => {
    const dt = now - this.loadingLastFrameTime;
    this.loadingLastFrameTime = now;

    // Creep slowly past the last real progress so the bar keeps moving while
    // waiting on a slow page. Never moves backwards, never reaches the end early.
    let target = 1;
    if (!this.loaded) {
      const creep =
        LOADING_BAR_CREEP_MAX *
        (1 - Math.exp(-(now - this.loadingLastProgressTime) / LOADING_BAR_CREEP_TAU));
      target = Math.min(
        LOADING_BAR_CEILING,
        Math.max(this.loadingBarTarget, this.loadingBarProgress + creep),
      );
      this.loadingBarTarget = target;
    }

    // Frame-rate independent easing toward the target
    // Once loaded, ease fast enough to be ~99% done (e^-5) when the fade-out ends
    const tau = this.loaded ? THEME_TRANSITION_DURATION / 5 : LOADING_BAR_EASE_TAU;
    const k = 1 - Math.exp(-dt / tau);
    this.loadingBarScaleX += (target - this.loadingBarScaleX) * k;

    // The bar can't be scaled (it holds the LoadingEffect), so slide it instead.
    // Percentages are of the bar's own width, so 0 fraction = fully hidden, 1 = fully in.
    this.template.loadingBar.style.transform = `translateX(${-(1 - this.loadingBarScaleX) * 100}%)`;

    // Stops once removeElement has taken the bar out of the page, or on API error
    if (this.template.loadingBarContainer.parentElement) {
      requestAnimationFrame(this.drawLoadingBarLoop);
    }
  };

  // progress is the API's 0-100 value
  updateLoadingBarProgress = (progress: number): void => {
    this.loadingBarProgress = LOADING_BAR_START + (progress / 100) * (1 - LOADING_BAR_START);
    this.loadingLastProgressTime = performance.now();
  };

  protected abstract startLoadApi: () => Promise<unknown>;

  addItems = (newItems: Array<T>): void => {
    this.items = this.items.concat(newItems);
    newItems.forEach((item) => this.itemById.set(item.id, item));
    this.sortItems();
    if (this.searchString) {
      this.doSearch(this.searchString);
    } else {
      this.visibleItems = this.items;
      this.redrawDecoupled();
    }
  };

  getTitleFromId = (id: number): string | undefined => {
    return this.items[id]?.name;
  };

  sortItems = (): void => {
    this.items.sort((a, b) => {
      if (a.nameSearchable < b.nameSearchable) {
        return -1;
      } else if (a.nameSearchable > b.nameSearchable) {
        return 1;
      }

      return 0;
    });
  };

  private getNumItemsToDisplay = (): number => {
    return Math.ceil(this.visibleHeight / this.itemHeight);
  };

  protected redrawDecoupled = (): void => {
    if (!this.rafTimer) {
      this.rafTimer = requestAnimationFrame(this.redraw);
    }
  };

  protected showApiError = (apiError: unknown): void => {
    this.template.loadingBar.remove();
    this.loaded = true;
    this.template.list.insertBefore(errorCard(apiError), this.template.list.firstChild);
    this.template.listContents.style.opacity = '0.6';
  };

  private redraw = (): void => {
    if (!this.itemHeight) {
      this.setItemHeight();
    }
    const fullHeight = this.itemHeight * this.visibleItems.length;
    if (fullHeight !== this.fullHeight) {
      this.visibleHeight = this.template.list.offsetHeight;
      this.template.stretcher.style.height = `${fullHeight}px`;
    }

    const topVisibleIndex = Math.max(
      0,
      Math.floor(this.scrollTop / this.itemHeight) - OVERDRAW_ITEM_COUNT,
    );
    const bottomVisibleIndex = Math.min(
      this.visibleItems.length,
      topVisibleIndex + this.getNumItemsToDisplay() + OVERDRAW_ITEM_COUNT + OVERDRAW_ITEM_COUNT,
    );
    const currentlyVisibleItems = this.visibleItems.slice(topVisibleIndex, bottomVisibleIndex);

    const oldRenderedElements: Set<SearchListRenderElement> = new Set(this.renderElements.values());
    const newRenderElements: typeof this.renderElements = new Map();
    currentlyVisibleItems.forEach((item, index) => {
      const existingElement = this.renderElements.get(item.id);
      if (existingElement) {
        this.renderItemUpdate(item, existingElement.el);
        existingElement.el.style.transform = `translateY(${index * this.itemHeight}px)`;
        oldRenderedElements.delete(existingElement);
        newRenderElements.set(item.id, existingElement);
        return existingElement;
      }
      const el = this.renderItem(item);
      el.classList.add('search-list-item');
      el.classList.add('search-list-item--sized');
      el.style.transform = `translateY(${index * this.itemHeight}px)`;
      el.addEventListener('click', () => {
        this.onItemClick(item);
      });
      this.template.listContents.appendChild(el);
      newRenderElements.set(item.id, { el, itemId: item.id });
      return { itemId: item.id, el };
    });

    oldRenderedElements.forEach((oldEl) => {
      oldEl.el.remove();
    });

    this.template.listContents.style.transform = `translateY(${topVisibleIndex * this.itemHeight}px)`;

    this.renderElements = newRenderElements;
    this.rafTimer = undefined;
  };

  private onScroll = (): void => {
    if (this.scrollTop !== this.template.list.scrollTop) {
      this.scrollTop = this.template.list.scrollTop;
      this.redrawDecoupled();
    }
  };

  private onResize = (): void => {
    this.fullHeight = this.template.list.scrollHeight;
    this.visibleHeight = this.template.list.offsetHeight;
    this.redrawDecoupled();
  };

  protected onLoadFinish = (): void => {
    this.updateLoadingBarProgress(100);
    removeElement(this.template.loadingBarContainer);
    this.loading = false;
    this.loaded = true;
    if (this.onLoadOpenItemId) {
      this.setOpenItem(this.onLoadOpenItemId);
    }
    this.doSearchbarStyle();
    this.template.searchInput.placeholder = $l('Filter...');
  };

  protected abstract renderItem(item: T): HTMLElement;

  protected abstract renderItemUpdate(item: T, element: HTMLElement): void;

  // KEY NAV ****************************

  private keyNavRemoveHighlight = (): void => {
    const keyNavCurrentItem = this.keyNavCurrentItem;
    if (keyNavCurrentItem === undefined) {
      return;
    }
    const visibleHighlightedElement = this.renderElements.get(keyNavCurrentItem.id);
    visibleHighlightedElement?.el.classList.remove('search-list-item--hover');
  };

  private keyNavSetCurrentItem = (newKeyNavItem: T | undefined): void => {
    if (!newKeyNavItem) {
      this.keyNavRemoveHighlight();
      this.keyNavCurrentItem = undefined;
      return;
    }

    if (newKeyNavItem === this.keyNavCurrentItem) {
      return;
    }

    if (this.keyNavCurrentItem) {
      this.keyNavRemoveHighlight();
    }

    this.keyNavItemBeforeSearch = undefined;
    this.keyNavCurrentItem = newKeyNavItem;
    const visibleElement = this.renderElements.get(newKeyNavItem.id);
    visibleElement?.el.classList.add('search-list-item--hover');
    this.scrollTo(newKeyNavItem);
  };

  private keyNavArrowAction = (jump: number): void => {
    // If the user has not navigated by keyboard before or has had their
    // keyboard nav state reset, the index starts at -1 so that a jump of 1
    // (i.e. pressing the down arrow) causes the first item to be highlighted.
    let keyNavIndex = -1;
    if (this.keyNavCurrentItem) {
      const currentItemIndex = this.visibleItems.indexOf(this.keyNavCurrentItem);
      if (currentItemIndex >= 0) {
        keyNavIndex = currentItemIndex;
      }
    }

    // Clamp to array boundaries
    keyNavIndex = Math.max(0, Math.min(keyNavIndex + jump, this.visibleItems.length - 1));
    const newItem = this.visibleItems.at(keyNavIndex);
    if (newItem) {
      this.keyNavCurrentItem = newItem;
      this.keyNavSetCurrentItem(newItem);
    }
  };

  keyNavFirstItem = (): void => {
    const newKeyNavItem = this.visibleItems[0];
    if (newKeyNavItem) {
      this.keyNavSetCurrentItem(newKeyNavItem);
    }
  };

  keyNavLastItem = (): void => {
    const newKeyNavItem = this.visibleItems.at(-1);
    if (newKeyNavItem) {
      this.keyNavSetCurrentItem(newKeyNavItem);
    }
  };

  keyNavDown = (): void => {
    this.keyNavArrowAction(1);
  };

  keyNavUp = (): void => {
    this.keyNavArrowAction(-1);
  };

  keyNavPageDown = (): void => {
    this.keyNavArrowAction(Math.floor(this.getNumItemsToDisplay() * 0.75));
  };

  keyNavPageUp = (): void => {
    this.keyNavArrowAction(Math.floor(this.getNumItemsToDisplay() * 0.75));
  };

  keyNavEnd = (): void => {
    this.keyNavLastItem();
  };

  keyNavHome = (): void => {
    this.keyNavFirstItem();
  };

  keyNavEnter = (): void => {
    if (this.keyNavCurrentItem) {
      this.onItemClick(this.keyNavCurrentItem);
    }
  };

  keyNavEscape = (): void => {
    this.clearSearch();
  };

  keyNavBlur = (): void => {
    this.keyNavRemoveHighlight();
  };

  keyNavFocus = (): void => {
    if (this.keyNavCurrentItem) {
      this.keyNavSetCurrentItem(this.keyNavCurrentItem);
    }
  };

  keyNavBackspace = (): void => {
    if (this.searchString.length === 1) {
      this.clearSearch();
    } else if (this.searchString.length > 1) {
      this.searchString = this.searchString.slice(0, -1);
      this.doSearch(this.searchString);
    }
  };

  keyNavAddCharacter = (character: string): void => {
    this.doSearch(this.searchString + character);
  };

  // SEARCHING ****************************

  getSearchFilteredItems = (
    list: typeof this.visibleItems,
    searchString: string,
  ): typeof this.visibleItems => {
    return list.filter((item) => item.nameSearchable.includes(searchString));
  };

  private doSearch = (newValue: string): void => {
    if (newValue === this.searchString) {
      return;
    }

    const useSearchString = makeSearchableString(newValue);

    if (!useSearchString) {
      this.clearSearch();
      return;
    }

    const firstTime = this.searchString.length === 0;
    if (firstTime) {
      this.keyNavItemBeforeSearch = this.keyNavCurrentItem;
      this.keyNavRemoveHighlight();
      this.scrollTopBeforeSearch = this.scrollTop;
    }

    let filteredList: typeof this.visibleItems;
    if (newValue !== this.searchString && newValue.startsWith(this.searchString)) {
      // If the new search string starts with the old, we can narrow
      // down the currently visible list based off the existing visible list.
      filteredList = this.visibleItems;
    } else {
      // Other conditions require a full reset:
      // - `items` contains new items
      // - user is backspacing
      // - user has replaced the entire search string (e.g. via a paste)
      filteredList = this.items;
    }

    this.searchString = newValue;

    this.setVisibleItems(filteredList, useSearchString);
  };

  protected setVisibleItems = (filteredList: T[], useSearchString: string): void => {
    this.visibleItems = this.getSearchFilteredItems(filteredList, useSearchString);
    const scrollToItem = this.visibleItems[0];

    this.doSearchbarStyle();

    this.redraw();

    this.scrollTo(scrollToItem);
  };

  clearSearch = (): void => {
    this.visibleItems = this.items;
    this.searchString = '';
    this.template.searchInput.value = '';
    this.doSearchbarStyle();

    if (this.keyNavItemBeforeSearch) {
      this.scrollTo(this.keyNavItemBeforeSearch);
      this.keyNavItemBeforeSearch = undefined;
    } else if (this.scrollTopBeforeSearch !== undefined) {
      this.scrollToPx(this.scrollTopBeforeSearch);
      this.scrollTopBeforeSearch = undefined;
    } else if (this.currentOpenItem && this.visibleItems.includes(this.currentOpenItem)) {
      this.scrollTo(this.currentOpenItem);
    }
  };

  onSearchCancelClick = (): void => {
    this.clearSearch();
    if (!isCurrentlyPowerUserMode()) {
      this.template.searchInput.focus();
    }
  };

  onSearchInput = (): void => {
    this.doSearch(this.template.searchInput.value);
  };

  // oxlint-disable-next-line no-unused-vars
  onSearchKeyPress = (evt: KeyboardEvent): void => {
    this.clearSearch();
  };

  private doSearchbarStyle = (): void => {
    const inputFocused = document.activeElement === this.template.searchInput;
    if (this.searchString) {
      if (isCurrentlyPowerUserMode() && !inputFocused) {
        this.template.searchInput.value = this.searchString;
      }

      this.template.$root.classList.add('search-list--searching');
      this.template.noResultMessage.classList.remove('search-list-message--visible');

      if (this.visibleItems.length === 0) {
        this.template.$root.classList.add('search-list--no-results');
        this.template.noResultSearchActiveMessage.classList.add('search-list-message--visible');
      } else {
        this.template.$root.classList.remove('search-list--no-results');
        this.template.noResultSearchActiveMessage.classList.remove('search-list-message--visible');
      }
    } else {
      if (isCurrentlyPowerUserMode() && !inputFocused) {
        this.template.searchInput.value = '';
      }
      this.template.$root.classList.remove('search-list--searching');
      this.template.noResultSearchActiveMessage.classList.remove('search-list-message--visible');

      if (this.visibleItems.length === 0) {
        this.template.$root.classList.add('search-list--no-results');
        this.template.noResultMessage.classList.add('search-list-message--visible');
      } else {
        this.template.$root.classList.remove('search-list--no-results');
        this.template.noResultMessage.classList.remove('search-list-message--visible');
      }
    }
  };

  // SCROLL **************************

  private scrollToPx = (newScrollTopPx: number): void => {
    this.scrollTop = newScrollTopPx;
    this.redraw();
    this.template.list.scrollTop = newScrollTopPx;
  };

  scrollTo = (item: T | undefined): void => {
    let newScrollTopPx: undefined | number = 0;
    const firstOnScreenIndex = Math.floor(this.scrollTop / this.itemHeight);
    if (item) {
      const newIndex = this.visibleItems.indexOf(item);
      if (newIndex !== -1) {
        const numItemsToDisplay = this.getNumItemsToDisplay();
        // The top-most item currently visible, as a numeric index of this.visibleItems
        const topBoundaryIndex = firstOnScreenIndex + this.scrollMargin - 1;
        // The bottom-most item currently visible, as a numeric index of this.visibleItems
        const bottomBoundaryIndex = firstOnScreenIndex + numItemsToDisplay - this.scrollMargin - 1;
        if (this.visibleItems.length < numItemsToDisplay) {
          // When the number of visible items fits on 1 page, scroll to the top.
          newScrollTopPx = 0;
        } else if (newIndex > topBoundaryIndex && newIndex < bottomBoundaryIndex) {
          // If the newly selected item is within the current page, do not scroll
          newScrollTopPx = undefined;
        } else if (newIndex >= bottomBoundaryIndex) {
          // If the newly selected item is below the current page, scroll down
          // so that the item appears at the bottom, then add scrollMargin worth
          // of items so it is not at the absolute dead bottom.
          newScrollTopPx = Math.min(
            this.itemHeight * this.visibleItems.length,
            (newIndex - numItemsToDisplay + this.scrollMargin) * this.itemHeight,
          );
        } else {
          // Backup plan - what does this do again?
          newScrollTopPx = Math.max(0, (newIndex - this.scrollMargin) * this.itemHeight);
        }
      }
    }
    if (newScrollTopPx !== undefined) {
      this.scrollToPx(newScrollTopPx);
    }
  };

  scrollToId = (itemId: number): void => {
    const item = this.itemById.get(itemId);
    if (item) {
      this.scrollTo(item);
    }
  };

  // NAV *****************************

  setOpenItem = (itemId: number): void => {
    if (!this.loaded) {
      this.onLoadOpenItemId = itemId;
      return;
    }

    if (this.currentOpenItem?.id === itemId) {
      return;
    }

    this.renderElements.forEach((renderEl) => {
      renderEl.el.classList.remove('search-list-item--open');
    });

    const newItem = this.itemById.get(itemId);
    if (!newItem) {
      return;
    }

    const visibleOpenToElement = this.renderElements.get(itemId);
    visibleOpenToElement?.el.classList.add('search-list-item--open');
    this.keyNavCurrentItem = newItem;
    this.keyNavItemBeforeSearch = undefined;
    this.scrollTopBeforeSearch = undefined;
    this.scrollTo(newItem);
  };

  private onItemClick = (item: T): void => {
    const el = this.renderElements.get(item.id);
    if (!el) {
      return;
    }
    if (el.el.querySelector('.loading-effect')) {
      return;
    }
    const loadingEffect = LoadingEffect.create();
    this.addLoadingEffect(el, loadingEffect);

    // Catch is not necessary here, the playlist will
    // not show loading failures for items.  The failure
    // will show up in the detail panel and is handled there.
    void this.navigateToItem(item).finally(() => {
      removeElement(loadingEffect);
    });
  };

  protected addLoadingEffect = (
    el: SearchListRenderElement,
    loadingEffect: LoadingEffect,
  ): void => {
    el.el.appendChild(loadingEffect);
  };

  abstract navigateToItem(item: T): Promise<void>;
}

export { SearchList };
export type { SearchListItem, SearchListRenderElement };

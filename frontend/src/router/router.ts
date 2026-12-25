import { RainwaveEventListener } from '../rainwaveApi/eventListener';

type Routes = {
  album: ['album', number | undefined];
  artist: ['artist', number | undefined];
  group: ['group', number | undefined];
  listener: ['listener', number | undefined];
  request_line: ['request_line', number | undefined];
  search: ['search', number | undefined];
};

const routeKeys: Set<keyof Routes> = new Set([
  'album',
  'artist',
  'group',
  'listener',
  'request_line',
  'search',
]);

type RouterApi = {
  change: [keyof Routes | undefined, number | undefined];
};

type RouterOnChangeListener = (route: RouterApi['change']) => void;

class RouterClass extends RainwaveEventListener<RouterApi> {
  currentRoute: keyof Routes | undefined;
  currentId: number | undefined;

  constructor() {
    super();

    window.addEventListener('hashchange', this.detectUrlChange);
  }

  detectUrlChange = (): void => {
    const deepLink = decodeURI(location.hash);
    let newRoute: typeof this.currentRoute;
    let newId: typeof this.currentId;
    if (deepLink.startsWith('#!/')) {
      const [route, id] = deepLink.slice(3).split('/');
      if (route && routeKeys.has(route as keyof Routes)) {
        newRoute = route as keyof Routes;
        if (id && !Number.isNaN(Number(id))) {
          newId = Number(id);
        } else {
          newId = undefined;
        }
      }
    }
    this.emitChange(newRoute, newId);
  };

  private emitChange = (route: typeof this.currentRoute, id: typeof this.currentId): void => {
    if (route === this.currentRoute && id === this.currentId) {
      return;
    }
    this.currentRoute = route;
    this.currentId = id;
    this.emit('change', [route, id]);
  };
}

const router = new RouterClass();

export type { Routes, RouterOnChangeListener };
export { router };

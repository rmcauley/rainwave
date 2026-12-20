import { DetailPanel } from './components/detailPanel/detailPanel';
import { initMenu } from './components/menu/menu';
import { showModal } from './components/modal/modal';
import { Playlist } from './components/playlist/playlist';
import { initRatingPreferences } from './components/ratings/ratingPreferences';
import { onErrorHandler } from './helpers/errorHandler';
import { syncClock } from './helpers/serverTime';
import { stations } from './helpers/stations';
import { updateSiteMode } from './helpers/viewportSizeAndLayout';
import { api } from './rainwaveApi/api';
import { router } from './router/router';

import './index.css';

window.addEventListener('error', onErrorHandler);

const devApiKey = import.meta.env.DEV ? __DEV_API_KEY__ : '';
const devUserId = import.meta.env.DEV ? Number(__DEV_USER_ID__) : '';

function rainwaveInit(): void {
  api.setOptions({
    apiKey: devApiKey || window.BOOTSTRAP.user.api_key,
    sid: window.BOOTSTRAP.user.sid,
    userId: devUserId || window.BOOTSTRAP.user.id,
    // debug: (...data) => {
    //   // oxlint-disable-next-line no-console typescript/no-unsafe-argument
    //   console.log(...data);
    // },
  });

  api.processPayload({ user: window.BOOTSTRAP.user });

  api.startWebSocketSync().catch((_err: unknown) => {
    showModal('authFailure');
  });

  api.processPayload({ api_info: window.BOOTSTRAP.api_info });
  syncClock(window.BOOTSTRAP.api_info);

  updateSiteMode();

  initMenu();
  initRatingPreferences();

  // The order of the panel initialization is important, as it affects the flexbox
  // rendering of the <main> content.
  // oxlint-disable-next-line no-new
  new Playlist();
  // oxlint-disable-next-line no-new
  new DetailPanel();

  api.addEventListener('wserror', function (payload) {
    if (payload.tl_key === 'auth_failed') {
      showModal('authFailure');
    }
  });

  if (window.location.pathname === '/') {
    const station = stations.get(api.sid);
    if (station) {
      window.history.replaceState(null, '', station.url);
    }
  }

  api.processPayload(window.BOOTSTRAP);

  router.detectUrlChange();
}

if (window.BOOTSTRAP) {
  rainwaveInit();
} else {
  window.rainwaveInit = rainwaveInit;
}

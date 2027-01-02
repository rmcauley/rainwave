# frontend_r5

A static copy of the current Rainwave website (the `rainwave5` branch), kept so it can be
served next to the new backend on `main`. Nothing else in this repository depends on it, and
it depends on nothing else here. There is no build step.

- Source: branch `rainwave5`, commit `71de84c1`, build 314.
- `static/` mirrors the `/static/` URL path. `static/index.html` is the page for `/` and for
  every station path (`/game/`, `/ocremix/`, `/covers/`, `/chiptune/`, `/all/`, `/chill/`).
- `static/baked/rainwave.js` and `static/baked/style.css` are the finished bundles. They were
  generated from sources that exist only on the `rainwave5` branch. Do not edit them by hand.
  One exception was made in `rainwave.js`: all album art uses the `_320.jpg` files. The original
  also asked for `_120.jpg` and `_240.jpg`.
- `static/images4/`, `static/js5/libs/Fx.js` and the `.js` files directly in `static/` are
  also used by pages the backend renders (login, stream widget) and by third-party apps.

Left out on purpose: SCSS and template sources, unbundled JavaScript, and old numbered
`baked/` builds.

The pages call `/api4/`, `/locale/`, `/oauth/`, `/keys/`, `/pages/`, `/tune_in/` and
`/album_art/` on the same host. The web server must pass those to the backend, or to the
album art directory.

Delete this directory once the new `frontend/` has replaced the old site.

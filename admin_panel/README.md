# Rainwave Admin Panel

Requires the Node version in `.nvmrc` and a current Chrome or Firefox.

## Install

    npm ci

## Development

Copy `.env.example` to `.env.local` (or set the same variables in the environment):

- `RAINWAVE_USER_ID`: your numeric user id
- `RAINWAVE_API_KEY`: your API key
- `RAINWAVE_BACKEND_ORIGIN`: backend to use, default `http://127.0.0.1:24000`

Then run `npm run dev` and open http://localhost:5173/admin_panel/. The app bar shows which backend
you are editing.

## Build

    npm run build

The output is in `dist`. It is served below `/admin_panel/` (change `BASE_PATH` in `vite.config.ts`
to move it), and the web server must answer unknown paths below it with `index.html`. Production
uses the site's session cookie.

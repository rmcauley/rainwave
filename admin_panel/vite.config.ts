import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { checker } from 'vite-plugin-checker';

// Sub path the panel is hosted below.  Also used as the router's base path.
const BASE_PATH = '/admin_panel/';

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, import.meta.dirname, 'RAINWAVE_');
  const backend = env.RAINWAVE_BACKEND_ORIGIN || 'http://127.0.0.1:24000';
  // Development only: these must never end up in a build.
  const isDev = command === 'serve';
  const devAuth =
    isDev && env.RAINWAVE_USER_ID && env.RAINWAVE_API_KEY
      ? { user_id: Number(env.RAINWAVE_USER_ID), key: env.RAINWAVE_API_KEY }
      : null;

  return {
    base: BASE_PATH,
    plugins: [
      tanstackRouter({ target: 'react', autoCodeSplitting: true }),
      react(),
      checker({ typescript: { tsconfigPath: './tsconfig.json' } }),
    ],
    define: {
      __DEV_AUTH__: JSON.stringify(devAuth),
      __DEV_BACKEND__: JSON.stringify(isDev ? backend : null),
    },
    server: {
      proxy: {
        '/api4': { target: backend, changeOrigin: true },
        '/album_art': { target: backend, changeOrigin: true },
      },
    },
  };
});

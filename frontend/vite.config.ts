import { defineConfig } from 'vite';

import { rainwaveTemplates } from './vite/rwTemplatesPlugin/plugin.ts';

const backendOrigin = process.env.RAINWAVE_BACKEND_ORIGIN ?? 'https://rainwave.cc';

export default defineConfig(({ command }) => {
  return {
    define:
      command === 'build'
        ? {}
        : {
            __DEV_API_KEY__: JSON.stringify(process.env.RAINWAVE_API_KEY || ''),
            __DEV_USER_ID__: JSON.stringify(process.env.RAINWAVE_USER_ID || ''),
          },
    plugins: [rainwaveTemplates()],
    server: {
      proxy: {
        '/api4': {
          target: backendOrigin,
          changeOrigin: true,
          ws: true,
        },
        '/oauth': {
          target: backendOrigin,
          changeOrigin: true,
        },
        '/pages': {
          target: backendOrigin,
          changeOrigin: true,
        },
        '/album_art': {
          target: backendOrigin,
          changeOrigin: true,
        },
      },
    },
    build: {
      outDir: 'dist',
      cssCodeSplit: false,
      rolldownOptions: {
        output: {
          codeSplitting: false,
        },
      },
    },
  };
});

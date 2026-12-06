import { defineConfig } from 'vite';
import { PALETTE } from './src/art/palette.ts';
import { GAME_TITLE } from './src/title.ts';

// Built here so the game's name stays in src/title.ts only.
const manifest = JSON.stringify({
  name: GAME_TITLE,
  short_name: GAME_TITLE,
  start_url: '/',
  display: 'standalone',
  background_color: PALETTE[0],
  theme_color: PALETTE[0],
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
  ],
});

export default defineConfig({
  build: {
    // Phaser alone is about 1.2 MB minified; its own chunk is cached across game updates.
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'phaser', test: /node_modules[\/]phaser/ }] } } },
    chunkSizeWarningLimit: 1500,
  },
  plugins: [
    {
      name: 'game-title',
      transformIndexHtml: (html) => html.replaceAll('%GAME_TITLE%', GAME_TITLE),
      configureServer: (server) =>
        void server.middlewares.use('/manifest.webmanifest', (_request, response) => {
          response.setHeader('Content-Type', 'application/manifest+json');
          response.end(manifest);
        }),
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifest });
      },
    },
  ],
});

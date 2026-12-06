import { readdirSync } from 'node:fs';
import { defineConfig } from 'vite';
import { PALETTE } from './src/palette.ts';
import { GAME_TITLE } from './src/title.ts';

// The .glb creature models found in public/models/, listed the same way.
const modelFiles = () => {
  try {
    return JSON.stringify(readdirSync('public/models').filter((name) => name.endsWith('.glb')));
  } catch {
    return '[]';
  }
};

// The site's address, for the link-preview image (social sites need a full URL). Set SITE_URL when building for a
// real address, for example SITE_URL=https://your-game.vercel.app; without it the image path is relative.
const SITE_URL = (process.env.SITE_URL ?? '').replace(/\/+$/, '');

// Built here so the game's name stays in src/title.ts only.
const manifest = JSON.stringify({
  name: GAME_TITLE,
  short_name: GAME_TITLE,
  description: 'An original low-poly 3D monster-catching adventure for your browser.',
  start_url: '/',
  display: 'standalone',
  background_color: PALETTE[0],
  theme_color: PALETTE[0],
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    // The same picture with room around it, so a phone's round or squircle icon mask never cuts a creature.
    { src: '/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
    { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
});

export default defineConfig({
  build: {
    // Three.js gets its own chunk, cached across game updates.
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\/]three/ }] } } },
    chunkSizeWarningLimit: 1500,
  },
  plugins: [
    {
      name: 'game-title',
      transformIndexHtml: (html) => html.replaceAll('%GAME_TITLE%', GAME_TITLE).replaceAll('%SITE_URL%', SITE_URL),
      configureServer(server) {
        server.middlewares.use('/manifest.webmanifest', (_request, response) => {
          response.setHeader('Content-Type', 'application/manifest+json');
          response.end(manifest);
        });
        server.middlewares.use('/models/index.json', (_request, response) => {
          response.setHeader('Content-Type', 'application/json');
          response.end(modelFiles());
        });
      },
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifest });
        this.emitFile({ type: 'asset', fileName: 'models/index.json', source: modelFiles() });
      },
    },
  ],
});

import { readdirSync } from 'node:fs';
import { defineConfig } from 'vite';
import { PALETTE } from './src/art/palette.ts';
import { GAME_TITLE } from './src/title.ts';

// The PNG creature pictures found in public/art/creatures/, so the game loads only files that exist.
const creatureArt = () => {
  try {
    return JSON.stringify(readdirSync('public/art/creatures').filter((name) => name.endsWith('.png')));
  } catch {
    return '[]';
  }
};

// The .glb creature models found in public/models/, listed the same way.
const modelFiles = () => {
  try {
    return JSON.stringify(readdirSync('public/models').filter((name) => name.endsWith('.glb')));
  } catch {
    return '[]';
  }
};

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
    // Phaser (about 1.2 MB) and Three.js each get their own chunk, cached across game updates.
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'phaser', test: /node_modules[\/]phaser/ }, { name: 'three', test: /node_modules[\/]three/ }] } } },
    chunkSizeWarningLimit: 1500,
  },
  plugins: [
    {
      name: 'game-title',
      transformIndexHtml: (html) => html.replaceAll('%GAME_TITLE%', GAME_TITLE),
      configureServer(server) {
        server.middlewares.use('/manifest.webmanifest', (_request, response) => {
          response.setHeader('Content-Type', 'application/manifest+json');
          response.end(manifest);
        });
        server.middlewares.use('/models/index.json', (_request, response) => {
          response.setHeader('Content-Type', 'application/json');
          response.end(modelFiles());
        });
        server.middlewares.use('/art/creatures/index.json', (_request, response) => {
          response.setHeader('Content-Type', 'application/json');
          response.end(creatureArt());
        });
      },
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifest });
        this.emitFile({ type: 'asset', fileName: 'art/creatures/index.json', source: creatureArt() });
        this.emitFile({ type: 'asset', fileName: 'models/index.json', source: modelFiles() });
      },
    },
  ],
});

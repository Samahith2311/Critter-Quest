import { defineConfig } from 'vite';
import { GAME_TITLE } from './src/title.ts';

export default defineConfig({
  plugins: [{ name: 'game-title', transformIndexHtml: (html) => html.replace('%GAME_TITLE%', GAME_TITLE) }],
});

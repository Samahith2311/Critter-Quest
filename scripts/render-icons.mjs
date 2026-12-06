// Renders the app icons and favicon from our 3D models into public/. Run the dev server first, then:
//   node scripts/render-icons.mjs [http://localhost:5173]
// It opens the dev-only icon view of the gallery (/?gallery&icon=...) in the installed Chrome and saves each canvas.
import { chromium } from '@playwright/test';

const base = (process.argv[2] ?? 'http://localhost:5173').replace(/\/$/, '');
const ICONS = [
  { file: 'icon-512.png', size: 512, icon: 'group' },
  { file: 'icon-192.png', size: 192, icon: 'group' },
  { file: 'icon-maskable-512.png', size: 512, icon: 'group', maskable: true },
  { file: 'icon-maskable-192.png', size: 192, icon: 'group', maskable: true },
  { file: 'apple-touch-icon.png', size: 180, icon: 'group' },
  { file: 'favicon-32.png', size: 32, icon: 'face' },
];

const browser = await chromium.launch({ channel: 'chrome' });
for (const { file, size, icon, maskable } of ICONS) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.goto(`${base}/?gallery&icon=${icon}&size=${size}${maskable ? '&maskable' : ''}`);
  await page.waitForSelector('body[data-ready="yes"]');
  await page.locator('canvas').screenshot({ path: `public/${file}` });
  await page.close();
  console.log(`public/${file}  ${size}x${size}`);
}
await browser.close();

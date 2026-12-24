// Renders the tab icons and the share image from public/icons/icon.svg and the README hero.
// The outputs are committed; rerun `npm run page:identity` after changing either source.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = new URL('../', import.meta.url);
const read = (path, encoding) => readFileSync(new URL(path, root), encoding);
const out = (path) => fileURLToPath(new URL(`public/${path}`, root));
const dataUri = (type, path) => `data:${type};base64,${read(path).toString('base64')}`;

// A plain replace() that finds nothing would ship a clipped maskable icon without a word.
const swap = (svg, from, to) => {
  if (!svg.includes(from)) throw new Error(`icon.svg no longer contains ${from}`);
  return svg.replace(from, to);
};

const rounded = read('public/icons/icon.svg', 'utf8');
// Platforms that round or mask the icon themselves need the background to reach the corners.
const square = swap(rounded, ' rx="12"', '');
// Android may crop to a circle 80% of the width; 0.67 pulls the beam tips inside it.
const maskable = swap(
  square,
  '<g id="art">',
  '<g id="art" transform="translate(32 32) scale(.67) translate(-32 -32)">',
);

const icons = [
  { file: 'icons/icon-32.png', size: 32, svg: rounded },
  { file: 'icons/icon-192.png', size: 192, svg: rounded },
  { file: 'icons/icon-512.png', size: 512, svg: rounded },
  { file: 'icons/apple-touch-icon.png', size: 180, svg: square },
  { file: 'icons/icon-maskable-512.png', size: 512, svg: maskable },
];

// The background offsets crop the hero's HUD rails out of the frame.
const sharePage = `<style>
  @font-face { font-family: Title; font-weight: 900; src: url(${dataUri(
    'font/woff2',
    'node_modules/@fontsource/orbitron/files/orbitron-latin-900-normal.woff2',
  )}); }
  body { margin: 0; width: 1200px; height: 630px; overflow: hidden; position: relative; background: #070a18; }
  div { position: absolute; inset: 0; }
  .hero { background: url(${dataUri('image/jpeg', 'docs/readme/hero.jpg')}) -98px -22px / 1397px auto; }
  .shade { background: linear-gradient(180deg, rgba(7,10,24,.94) 0, rgba(7,10,24,.72) 24%,
    rgba(7,10,24,0) 44%, rgba(7,10,24,0) 82%, rgba(7,10,24,.6) 100%); }
  h1 { position: absolute; top: 38px; left: 0; right: 0; margin: 0; text-align: center;
    font: 900 104px Title; letter-spacing: .06em; color: #ffd700; text-shadow: 0 0 28px rgba(255,215,0,.55); }
</style><div class="hero"></div><div class="shade"></div><h1>LAST LIGHT</h1>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const { file, size, svg } of icons) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${svg}`);
    await page.screenshot({ path: out(file), omitBackground: true });
  }
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.setContent(sharePage);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out('share.jpg'), type: 'jpeg', quality: 84 });
} finally {
  await browser.close();
}

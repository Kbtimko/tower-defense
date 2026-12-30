// @vitest-environment node
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const ORIGIN = 'https://tower-defense-black.vercel.app';
const DESCRIPTION =
  'Hold the last station between the Veth and the inner colonies. A browser tower defense game with ' +
  '10 maps, 6 tower types with branching upgrades, and 4 heroes.';

const root = new URL('../../', import.meta.url);
const publicDir = new URL('public/', root);
const publicFile = (path) => fileURLToPath(new URL(path.replace(/^\//, ''), publicDir));

const { document } = new JSDOM(readFileSync(new URL('index.html', root), 'utf8')).window;
const meta = (key) =>
  document.querySelector(`meta[name="${key}"], meta[property="${key}"]`)?.getAttribute('content');
const readManifest = () => JSON.parse(readFileSync(publicFile('manifest.webmanifest'), 'utf8'));

const pngHeader = (path) => {
  const bytes = readFileSync(publicFile(path));
  expect(bytes.subarray(1, 4).toString('ascii')).toBe('PNG');
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), colourType: bytes[25] };
};

// Walks the JPEG segments to the start-of-frame marker, which carries the dimensions.
const jpegSize = (bytes) => {
  expect(bytes.readUInt16BE(0)).toBe(0xffd8);
  for (let at = 2; at < bytes.length; at += 2 + bytes.readUInt16BE(at + 2)) {
    const marker = bytes[at + 1];
    if (marker >= 0xc0 && marker <= 0xc2) {
      return { height: bytes.readUInt16BE(at + 5), width: bytes.readUInt16BE(at + 7) };
    }
  }
  throw new Error('no JPEG frame header');
};

describe('page identity', () => {
  it('links four icon and manifest files that exist under public/', () => {
    const links = [...document.querySelectorAll(
      'link[rel="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]',
    )];
    expect(links).toHaveLength(4);
    for (const link of links) {
      const href = link.getAttribute('href');
      expect(href).toMatch(/^\/(icons\/|manifest\.webmanifest$)/);
      expect(existsSync(publicFile(href)), href).toBe(true);
    }
  });

  it('describes the game the same way in the page, the share card and the manifest', () => {
    expect(meta('description')).toBe(DESCRIPTION);
    expect(meta('og:description')).toBe(DESCRIPTION);
    expect(readManifest().description).toBe(DESCRIPTION);
  });

  it('shares a 1200x630 JPEG under 300 KB from the production origin', () => {
    const image = meta('og:image');
    expect(image?.startsWith(`${ORIGIN}/`)).toBe(true);
    const file = publicFile(image.slice(ORIGIN.length));
    expect(jpegSize(readFileSync(file))).toEqual({ width: 1200, height: 630 });
    expect(statSync(file).size).toBeLessThan(300 * 1024);
    expect(meta('og:title')).toBe('Last Light');
    expect(meta('og:url')).toBe(`${ORIGIN}/`);
    expect(meta('twitter:card')).toBe('summary_large_image');
    expect(meta('og:image:width')).toBe('1200');
    expect(meta('og:image:height')).toBe('630');
  });

  it('declares manifest icons at their real sizes, one of them maskable', () => {
    const { icons } = readManifest();
    for (const icon of icons) {
      const { width, height } = pngHeader(icon.src);
      expect(`${width}x${height}`, icon.src).toBe(icon.sizes);
    }
    expect(icons.map((icon) => `${icon.sizes} ${icon.purpose ?? 'any'}`))
      .toEqual(['192x192 any', '512x512 any', '512x512 maskable']);
  });

  // iOS paints transparency black, so the touch icon must carry no alpha channel.
  it('ships an opaque 180x180 touch icon', () => {
    expect(pngHeader('icons/apple-touch-icon.png')).toEqual({ width: 180, height: 180, colourType: 2 });
  });

  // The itch build is served from a subfolder, where root-absolute paths break.
  it('keeps every manifest path relative', () => {
    const manifest = readManifest();
    expect(manifest.start_url).toBe('./');
    expect(manifest.scope).toBe('./');
    for (const icon of manifest.icons) expect(icon.src).not.toMatch(/^\//);
  });
});

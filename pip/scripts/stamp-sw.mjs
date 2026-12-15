// Post-build: stamp the export fingerprint into the exported service worker's cache
// name, so every deploy ships a byte-different sw.js. The browser then sees an
// updated worker, installs a fresh cache, and purges the old one on activate —
// the whole cache-bust hinges on this string changing per deploy.
//
// Runs against out/sw.js (Next copies public/sw.js there verbatim). Kept out of
// the worker itself so the source stays a plain, build-tool-free file.

import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'

const SW = new URL('../out/sw.js', import.meta.url)

const src = readFileSync(SW, 'utf8')
const pages = [
  '/',
  '/game',
  '/game/free',
  '/play/free',
  '/game/me',
  '/game/players',
  '/stats',
  '/settings',
  '/welcome',
]
const assets = new Set([
  '/manifest.webmanifest',
  '/club-rail.webp',
  '/club-chair.webp',
  '/club-grain.svg',
  '/club-nap.svg',
  '/brand/logo.svg',
  '/brand/mark.svg',
  '/brand/emblem.svg',
  '/icons/club-maskable-512.png',
  '/club-notices.txt',
  '/icons/club-192.png',
  '/icons/club-512.png',
  '/audio/club/cards.wav',
  '/audio/club/chips.wav',
  '/audio/club/room.mp3',
])
const portraits = JSON.parse(
  readFileSync(new URL('../src/config/portraits.json', import.meta.url), 'utf8'),
)
for (const id of [...portraits.cast, ...portraits.players]) {
  assets.add(`/portraits/${id}.webp`)
}
const hash = createHash('sha256').update(src)
for (const route of pages) {
  const html = readFileSync(new URL(`${route === '/' ? 'index' : route.slice(1)}.html`, SW), 'utf8')
  hash.update(html)
  for (const match of html.matchAll(/href="(\/(?:favicon\.ico|icon\.svg|apple-icon\.png)[^"]*)"/g))
    assets.add(match[1])
  for (const match of html.matchAll(/(?:href|src)="(\/_next\/static\/[^"?]+)"/g))
    assets.add(match[1])
}
for (const path of assets) hash.update(path).update(readFileSync(new URL(path.slice(1), SW)))
const buildId = hash.digest('hex').slice(0, 16)
if (
  !src.includes('__CLUB_PAGES__') ||
  !src.includes('__CLUB_ASSETS__') ||
  !src.includes('__BUILD_ID__')
)
  throw Error('Missing service worker placeholders')
writeFileSync(
  SW,
  src
    .replaceAll('__BUILD_ID__', buildId)
    .replace("'__CLUB_ASSETS__'", JSON.stringify([...assets]))
    .replace("'__CLUB_PAGES__'", JSON.stringify(pages)),
)
console.log(`stamp-sw: cache keyed to pip-${buildId}, ${assets.size} assets`)

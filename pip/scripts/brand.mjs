// Run with node scripts/brand.mjs after editing the artwork. Use the same
// rasterizer as Next's image pipeline, without shipping it to the client.
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const sharp = createRequire(require.resolve('next/package.json'))('sharp')
const save = (path, data) => writeFileSync(new URL(`../${path}`, import.meta.url), data)
const svg = (
  w,
  h,
  body,
) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
${body}
</svg>\n`
const gold = `<linearGradient id="gold" x2=".54" y2=".9">
  <stop stop-color="#fff6de"/><stop offset=".24" stop-color="#ffe3ab"/>
  <stop offset=".56" stop-color="#edbf6d"/><stop offset="1" stop-color="#ad6a24"/>
</linearGradient>`
const defs = `<defs>
${gold}
<linearGradient id="metal" x1=".35" x2=".65" y2="1">
  <stop stop-color="#fff9e9"/><stop offset=".18" stop-color="#ffdf99"/>
  <stop offset=".52" stop-color="#d4af6b"/><stop offset=".86" stop-color="#b47630"/>
  <stop offset="1" stop-color="#f7ce86"/>
</linearGradient>
<linearGradient id="face" x1=".25" x2=".6" y2="1">
  <stop stop-color="#343e5a"/><stop offset=".36" stop-color="#1b233b"/>
  <stop offset="1" stop-color="#080e1d"/>
</linearGradient>
<linearGradient id="shade" x1=".48" y1="0" x2=".72" y2="-.115">
  <stop offset="0" stop-color="#341503" stop-opacity=".62"/>
  <stop offset=".92" stop-color="#562608" stop-opacity="0"/>
</linearGradient>
</defs>`
const ace =
  'M0 35V32L4 31L16 1L21 1L35 31L39 32V35H22V32L27 31L24 24H10L7 31L12 32V35ZM11.3 20.6H22.6L16.8 7Z'
const spade =
  'M100 55C86 76 48 88 48 117C48 145 81 155 98 135Q96 155 82 165H118Q104 155 102 135C119 155 152 145 152 117C152 88 114 76 100 55Z'
const symbols = `<path d="${spade}"/>
<path fill-rule="evenodd" d="${ace}" transform="translate(17 15) scale(.95)"/>
<path fill-rule="evenodd" d="${ace}" transform="translate(136 165) scale(.95)"/>`
const front = 'matrix(.985 -.174 .248 .968 5 42)'
const outline = '<rect width="190" height="215" rx="22"/>'
const art = `${defs}
<g transform="translate(110 21) rotate(16)">
  <rect y="4" width="183" height="176" rx="19" fill="#69411e"/>
  <rect width="183" height="176" rx="19" fill="url(#gold)" stroke="#fff1cc" stroke-width="1.5"/>
  <rect x="7" y="7" width="169" height="162" rx="13" fill="none" stroke="#fff0c6"/>
  <rect width="183" height="176" rx="19" fill="url(#shade)"/>
</g>
<g transform="${front}">
  <g fill="#794319" transform="translate(0 4)">${outline}</g>
  <g fill="url(#metal)" stroke="#ffe4af" stroke-width="1.2">${outline}</g>
  <rect x="9" y="8" width="172" height="200" rx="15" fill="url(#face)" stroke="#fff1ca" stroke-width="1.4"/>
  <g fill="#080913" transform="translate(0 3)">${symbols}</g>
  <g fill="#9c5d23" transform="translate(0 1.8)">${symbols}</g>
  <g fill="url(#gold)" stroke="#ffe8b7" stroke-width="1" stroke-linejoin="round">${symbols}</g>
</g>`
const mono = `<g fill="none" stroke="currentColor" stroke-width="11">
  <path d="M201 47L264 65Q282 70 276 90L241 208"/>
  <g transform="${front}">${outline}</g>
</g>
<g transform="${front}" fill="currentColor">${symbols}</g>`
save('public/brand/mark.svg', svg(288, 256, art))
save('public/brand/emblem.svg', svg(288, 256, mono))
save(
  'public/brand/logo.svg',
  svg(
    1040,
    256,
    `${art}
<path d="M313 68V198M365 186H460M900 186H997" stroke="url(#metal)" stroke-width="2"/>
<defs><linearGradient id="type" x2="0" y2="1">
  <stop stop-color="#fff5db"/><stop offset=".55" stop-color="#f6d083"/><stop offset="1" stop-color="#ce984d"/>
</linearGradient></defs>
<g text-anchor="middle" fill="url(#type)" font-family="Georgia,Songti SC,STSong,SimSun,serif">
  <text x="680" y="138" font-size="104" font-weight="bold" textLength="680" lengthAdjust="spacingAndGlyphs">AI 德州俱乐部</text>
  <text x="680" y="205" fill="#f3d7a3" font-size="53" font-style="italic" textLength="376" lengthAdjust="spacingAndGlyphs">AI Poker Club</text>
</g>`,
  ),
)
// Full bleed for OS masks. The expanded maskable canvas keeps the artwork
// within a centred circle of radius 40% of the icon width.
function tile(size) {
  return svg(
    size,
    size,
    `<defs><radialGradient id="navy" cx=".23" cy="0" r="1">
 <stop stop-color="#344367"/><stop offset=".55" stop-color="#0B1B3B"/><stop offset="1" stop-color="#080f20"/>
 </radialGradient></defs>
 <rect width="100%" height="100%" fill="url(#navy)"/>
 <g transform="translate(${size / 2 - 144} ${size / 2 - 128})">${art}</g>`,
  )
}
save('src/app/icon.svg', tile(322))
const render = (size, canvas) =>
  sharp(Buffer.from(tile(canvas)), { density: 288 })
    .resize(size)
    .png()
    .toBuffer()
for (const size of [192, 512]) save(`public/icons/club-${size}.png`, await render(size, 364))
save('public/icons/club-maskable-512.png', await render(512, 470))
save('src/app/apple-icon.png', await render(180, 364))
// ICO directory followed by three PNG frames.
const sizes = [16, 32, 48]
const directory = Buffer.alloc(6 + 16 * sizes.length)
directory.writeUInt16LE(1, 2)
directory.writeUInt16LE(sizes.length, 4)
const images = [directory]
let offset = directory.length
for (const [i, size] of sizes.entries()) {
  const png = await render(size, 322)
  const entry = 6 + 16 * i
  directory[entry] = directory[entry + 1] = size
  directory.writeUInt16LE(1, entry + 4)
  directory.writeUInt16LE(32, entry + 6)
  directory.writeUInt32LE(png.length, entry + 8)
  directory.writeUInt32LE(offset, entry + 12)
  images.push(png)
  offset += png.length
}
save('src/app/favicon.ico', Buffer.concat(images))

import anton from '@fontsource/anton/files/anton-latin-400-normal.woff2?url'
import bagel from '@fontsource/bagel-fat-one/files/bagel-fat-one-latin-400-normal.woff2?url'
import bricolage from '@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2?url'
import pixel from '@fontsource-variable/geist-pixel/files/geist-pixel-latin-full-normal.woff2?url'
import tight from '@fontsource-variable/inter-tight/files/inter-tight-latin-wght-normal.woff2?url'
import news from '@fontsource-variable/newsreader/files/newsreader-latin-wght-normal.woff2?url'
import pinyon from '@fontsource/pinyon-script/files/pinyon-script-latin-400-normal.woff2?url'
import unbounded from '@fontsource-variable/unbounded/files/unbounded-latin-wght-normal.woff2?url'
import type { Site } from './schema'

/** Typefaces a site may wear. All are open licence, and they travel inside the site, so nothing is fetched from anyone. */
const FILES: Record<string, { family: string; url: string; weight: string }> = {
  tight: { family: 'Bloom Tight', url: tight, weight: '100 900' }, poster: { family: 'Bloom Poster', url: anton, weight: '400' }, pixel: { family: 'Bloom Pixel', url: pixel, weight: '400' }, script: { family: 'Bloom Script', url: pinyon, weight: '400' },
  chunky: { family: 'Bloom Chunky', url: bagel, weight: '400' }, wide: { family: 'Bloom Wide', url: unbounded, weight: '200 900' }, news: { family: 'Bloom News', url: news, weight: '200 800' }, grotesk: { family: 'Bloom Grotesk', url: bricolage, weight: '200 800' },
}
export const FONT_NAMES: Record<string, string> = { sans: 'Plain', serif: 'Serif', mono: 'Mono', rounded: 'Rounded', tight: 'Tight', grotesk: 'Grotesk', news: 'Newspaper', wide: 'Wide', poster: 'Poster', chunky: 'Chunky', pixel: 'Pixel', script: 'Script' }
const ready = new Map<string, string>()

export const fontsOf = (s: Site) => [...new Set([s.theme.heading, s.theme.body, ...Object.values(s.nodes).flatMap((n) => [n.style.font, n.phone.font])])].filter((f): f is string => !!f && f in FILES).sort()
export async function loadFonts(names: string[]) {
  await Promise.all(names.filter((n) => FILES[n] && !ready.has(n)).map(async (n) => {
    try { const b = new Uint8Array(await (await fetch(FILES[n].url)).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); ready.set(n, btoa(s)) } catch { /* the fallback face still reads well */ }
  }))
}
export const fontCss = (names: string[]) => names.filter((n) => ready.has(n)).map((n) => `@font-face{font-family:"${FILES[n].family}";font-weight:${FILES[n].weight};font-display:block;src:url(data:font/woff2;base64,${ready.get(n)}) format("woff2")}`).join('')

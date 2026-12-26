import { contrast, rgb } from '../core/critic'
import { ASSET_MAX, type Look } from '../core/project'
import { PLAIN_THEME } from '../core/site'

const TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
/** Every picture is redrawn before it is kept. That shrinks it, and removes hidden data like where it was taken. */
export async function readPicture(file: File): Promise<{ data: string; type: 'image/webp' | 'image/png' | 'image/jpeg'; colors: string[] }> {
  if (!TYPES.includes(file.type)) throw new Error('Use a PNG, JPG, WebP or GIF.')
  if (file.size > 20_000_000) throw new Error('That picture is over 20 MB.')
  const bmp = await createImageBitmap(file).catch(() => { throw new Error("That file isn't really a picture.") })
  const c = document.createElement('canvas'); const g = c.getContext('2d')!
  for (const max of [1600, 1100, 700]) for (const q of [0.85, 0.6]) {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height)); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k)); g.drawImage(bmp, 0, 0, c.width, c.height)
    const data = c.toDataURL('image/webp', q); const type = /^data:(image\/(?:webp|png|jpeg));/.exec(data)?.[1] as 'image/webp' | undefined
    if (type && data.length < ASSET_MAX) return { data, type, colors: palette(bmp) }
  }
  throw new Error('That picture is too big, even after I shrank it.')
}
function palette(bmp: ImageBitmap): string[] {
  const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(bmp, 0, 0, 48, 48); const d = g.getImageData(0, 0, 48, 48).data
  const by = new Map<number, number[]>(); for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; const k = ((d[i] >> 5) << 10) | ((d[i + 1] >> 5) << 5) | (d[i + 2] >> 5); const v = by.get(k) ?? [0, 0, 0, 0]; v[0] += d[i]; v[1] += d[i + 1]; v[2] += d[i + 2]; v[3]++; by.set(k, v) }
  const out: number[][] = []; for (const v of [...by.values()].sort((a, b) => b[3] - a[3])) { const x = [v[0] / v[3], v[1] / v[3], v[2] / v[3]]; if (out.every((o) => Math.hypot(o[0] - x[0], o[1] - x[1], o[2] - x[2]) > 48)) out.push(x); if (out.length === 5) break }
  return out.map((x) => `#${x.map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')}`)
}
/** Turns colours you love into a look that is still readable. */
export function lookFrom(colors: string[]): Look {
  const ink = (bg: string) => (contrast(rgb('#111111'), rgb(bg)) >= contrast(rgb('#ffffff'), rgb(bg)) ? '#111111' : '#ffffff'); const light = (h: string) => contrast(rgb(h), rgb('#000000')); const sat = (h: string) => { const c = rgb(h); return Math.max(...c) - Math.min(...c) }
  const bg = [...colors].sort((a, b) => light(b) - light(a)).find((c) => contrast(rgb(c), rgb(ink(c))) >= 10) ?? '#ffffff'; const text = ink(bg); const mix = (a: string, b: string, k: number) => `#${rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * k).toString(16).padStart(2, '0')).join('')}`
  const accent = [...colors].sort((a, b) => sat(b) - sat(a)).find((c) => contrast(rgb(c), rgb(bg)) >= 3 && contrast(rgb(c), rgb(ink(c))) >= 4.5) ?? text
  return { id: 'yours', name: 'Yours', why: 'Built from the colours in your inspo box, adjusted so people can read it.', theme: { ...PLAIN_THEME, colors: { bg, surface: mix(bg, text, 0.06), text, muted: mix(text, bg, 0.25), accent, onAccent: ink(accent), line: mix(bg, text, 0.2) } } }
}

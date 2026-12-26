/** Artwork made for Bloomspace. Every piece is our own render, so nobody else has a claim on it. */
const FILES = import.meta.glob<string>('./pictures/*.webp', { query: '?url', import: 'default', eager: true })
const NAMES: Record<string, string> = { dripper: 'Coffee dripper', three: 'Balloon three', zero: 'Balloon zero', toggle: 'Toy switch', cursor: 'Toy cursor', window: 'Toy window', flower: 'Moonflower', cloud1: 'Cloud one', cloud2: 'Cloud two', cloud3: 'Cloud three', hillday: 'Hills by day', hilldusk: 'Hills at dusk' }
const ready = new Map<string, string>()
export async function fetchPictures(ids: string[]) {
  await Promise.all(ids.filter((id) => !ready.has(id)).map(async (id) => { const url = FILES[`./pictures/${id}.webp`]; if (!url) return; try { const b = new Uint8Array(await (await fetch(url)).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); ready.set(id, `data:image/webp;base64,${btoa(s)}`) } catch { /* the site still works, with a gap where the picture goes */ } }))
}
export const pictures = (ids: string[]) => ids.filter((id) => ready.has(id)).map((id) => ({ id, name: NAMES[id] ?? id, data: ready.get(id)! }))

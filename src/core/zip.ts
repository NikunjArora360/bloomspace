/** A small zip writer (stored, not compressed) so a download needs no library. */
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
const crc = (b: Uint8Array) => { let c = 0xffffffff; for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
export function zip(files: Record<string, string | Uint8Array>): Blob {
  const enc = new TextEncoder(); const body: BlobPart[] = []; const index: Uint8Array[] = []; let at = 0
  const head = (sig: number, nums: [number, number][], tail: Uint8Array) => { const size = 4 + nums.reduce((a, [s]) => a + s, 0); const u = new Uint8Array(size + tail.length); const v = new DataView(u.buffer); v.setUint32(0, sig, true); let p = 4; for (const [s, n] of nums) { if (s === 2) v.setUint16(p, n, true); else v.setUint32(p, n, true); p += s } u.set(tail, size); return u }
  for (const [name, raw] of Object.entries(files)) {
    const n = enc.encode(name), d = typeof raw === 'string' ? enc.encode(raw) : raw, c = crc(d); const common: [number, number][] = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, c], [4, d.length], [4, d.length], [2, n.length], [2, 0]]
    const h = head(0x04034b50, common, n); body.push(h as BlobPart, d as BlobPart)
    index.push(head(0x02014b50, [[2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]], n)); at += h.length + d.length
  }
  const size = index.reduce((a, b) => a + b.length, 0); const k = index.length
  return new Blob([...body, ...(index as BlobPart[]), head(0x06054b50, [[2, 0], [2, 0], [2, k], [2, k], [4, size], [4, at], [2, 0]], new Uint8Array()) as BlobPart], { type: 'application/zip' })
}

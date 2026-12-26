import { useEffect, useRef } from 'react'
import { BLOOM } from './art'

const { w: W, h: H, frames: N } = BLOOM
const DOTS = (() => { const raw = atob(BLOOM.data); const out = new Uint8Array(raw.length * 4); for (let i = 0; i < raw.length; i++) { const b = raw.charCodeAt(i); for (let k = 0; k < 4; k++) out[i * 4 + k] = (b >> (k * 2)) & 3 } return out })()
const LIGHT = [0, 0.4, 0.72, 1]

/** The co-founder's face: a flower made of dots. It opens and closes while it thinks, and rests in full bloom. */
export function Bloom({ alive = false, size = 38 }: { alive?: boolean; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null); const at = useRef(N - 1); const way = useRef(-1); const on = useRef(alive); on.current = alive; const kick = useRef(() => {})
  useEffect(() => {
    const c = ref.current!; const x = c.getContext('2d')!; const k = Math.max(1, Math.round(((size / W) * (devicePixelRatio || 1)) * 2) / 2); c.width = W * k; c.height = H * k; const still = matchMedia('(prefers-reduced-motion: reduce)').matches; let id = 0, last = 0
    const paint = () => { const f = Math.floor(at.current), t = at.current - f, a = f * W * H, b = Math.min(N - 1, f + 1) * W * H; x.clearRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; for (let i = 0; i < W * H; i++) { const v = LIGHT[DOTS[a + i]] * (1 - t) + LIGHT[DOTS[b + i]] * t; if (v < 0.03) continue; x.globalAlpha = v; x.fillRect((i % W) * k, Math.floor(i / W) * k, k * 0.82, k * 0.82) } }
    // Asked to stop, it always finishes opening first.
    const step = (now: number) => { id = 0; const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; if (!on.current) way.current = 1; at.current += way.current * dt * (way.current > 0 ? 22 : 34); if (at.current <= 0) { at.current = 0; way.current = 1 } if (at.current >= N - 1) { at.current = N - 1; way.current = -1 } paint(); if (on.current || at.current < N - 1) id = requestAnimationFrame(step) }
    kick.current = () => { if (!id && !still) { last = performance.now(); id = requestAnimationFrame(step) } }; paint(); if (on.current) kick.current(); return () => cancelAnimationFrame(id)
  }, [size])
  useEffect(() => { if (alive) kick.current() }, [alive])
  return <canvas ref={ref} aria-hidden style={{ width: size, height: (size * H) / W, display: 'block', flex: 'none' }} />
}

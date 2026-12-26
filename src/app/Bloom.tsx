import { useEffect, useRef } from 'react'
import type { ModelId } from '../core/models'
import { drawFlower } from './flower'

const OPEN = 1.9, HOLD = 0.45, CLOSE = 1.15, BUD = 0.1
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2)

/** The flower beside the AI's words. It opens and closes while the AI is busy, and rests in full bloom. */
export function Bloom({ alive = false, size = 34, kind = 'rose' }: { alive?: boolean; size?: number; kind?: ModelId }) {
  const ref = useRef<HTMLCanvasElement>(null); const on = useRef(alive); on.current = alive; const kick = useRef(() => {}); const now = useRef({ open: 1, spin: 0, speed: 0, t: 0, going: false })
  useEffect(() => {
    const c = ref.current!; const x = c.getContext('2d')!; const px = Math.round(size * Math.min(3, devicePixelRatio || 1)); c.width = c.height = px; const still = matchMedia('(prefers-reduced-motion: reduce)').matches; const s = now.current; let id = 0, last = 0
    const paint = () => drawFlower(x, kind, px, s.open, s.spin)
    const step = (at: number) => {
      id = 0; const dt = Math.min(0.05, (at - last) / 1000 || 0); last = at
      if (on.current && !s.going) { s.going = true; s.t = OPEN + HOLD * 0.4 } // it starts from full bloom, so it closes first
      if (s.going) {
        s.t += dt; const round = OPEN + HOLD + CLOSE; const back = s.t % round
        s.open = back < OPEN ? BUD + (1 - BUD) * ease(back / OPEN) : back < OPEN + HOLD ? 1 : 1 - (1 - BUD) * ease((back - OPEN - HOLD) / CLOSE)
        // Asked to stop, it always finishes opening first.
        if (!on.current && back >= OPEN && back < OPEN + HOLD) { s.going = false; s.open = 1 }
      }
      s.speed += ((s.going ? 0.42 : 0) - s.speed) * Math.min(1, dt * 2.2); s.spin += s.speed * dt; paint(); if (s.going || on.current || s.speed > 0.004) id = requestAnimationFrame(step)
    }
    kick.current = () => { if (!id && !still) { last = performance.now(); id = requestAnimationFrame(step) } }; paint(); if (on.current) kick.current(); return () => cancelAnimationFrame(id)
  }, [size, kind])
  useEffect(() => { if (alive) kick.current() }, [alive])
  return <canvas ref={ref} aria-hidden style={{ width: size, height: size, display: 'block', flex: 'none' }} />
}

import type { ModelId } from '../core/models'

/**
 * The co-founder's face. Four flowers, one for each model, drawn petal by petal so they stay sharp at any size.
 * `open` runs from 0, a closed bud, to 1, full bloom.
 */
type Shape = 'round' | 'point' | 'fan'
interface Ring { n: number; long: number; wide: number; shape: Shape; from: number; turn: number; late: number; tone: number }
const FLOWERS: Record<ModelId, { rings: Ring[]; heart: number }> = {
  iris: { heart: 0.09, rings: [{ n: 3, long: 1, wide: 0.46, shape: 'fan', from: 0, turn: 0.5, late: 0, tone: 0.8 }, { n: 3, long: 0.72, wide: 0.24, shape: 'round', from: 0.5, turn: 0.7, late: 0.22, tone: 1 }] },
  rose: { heart: 0, rings: [{ n: 5, long: 1, wide: 0.64, shape: 'round', from: 0, turn: 0.7, late: 0, tone: 0.62 }, { n: 5, long: 0.76, wide: 0.52, shape: 'round', from: 0.5, turn: 0.9, late: 0.14, tone: 0.78 }, { n: 4, long: 0.53, wide: 0.4, shape: 'round', from: 0.2, turn: 1.1, late: 0.26, tone: 0.9 }, { n: 3, long: 0.31, wide: 0.27, shape: 'round', from: 0.6, turn: 1.3, late: 0.36, tone: 1 }] },
  lotus: { heart: 0.1, rings: [{ n: 8, long: 1, wide: 0.3, shape: 'point', from: 0, turn: 0.4, late: 0, tone: 0.66 }, { n: 8, long: 0.8, wide: 0.27, shape: 'point', from: 0.5, turn: 0.55, late: 0.16, tone: 0.84 }, { n: 6, long: 0.54, wide: 0.23, shape: 'point', from: 0.25, turn: 0.7, late: 0.3, tone: 1 }] },
  moonflower: { heart: 0.1, rings: [{ n: 5, long: 1, wide: 0.6, shape: 'fan', from: 0, turn: 0.95, late: 0, tone: 0.92 }, { n: 5, long: 0.5, wide: 0.075, shape: 'point', from: 0, turn: 0.95, late: 0.3, tone: 0.42 }] },
}
const soft = (x: number) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x) }

function petal(x: CanvasRenderingContext2D, shape: Shape, l: number, w: number) {
  x.beginPath(); x.moveTo(0, 0)
  if (shape === 'round') { x.bezierCurveTo(-w * 0.9, -l * 0.16, -w * 1.18, -l * 0.98, 0, -l); x.bezierCurveTo(w * 1.18, -l * 0.98, w * 0.9, -l * 0.16, 0, 0) }
  else if (shape === 'point') { x.bezierCurveTo(-w * 1.05, -l * 0.26, -w * 0.92, -l * 0.66, 0, -l); x.bezierCurveTo(w * 0.92, -l * 0.66, w * 1.05, -l * 0.26, 0, 0) }
  else { x.bezierCurveTo(-w * 0.34, -l * 0.3, -w * 1.42, -l * 0.6, -w * 0.72, -l * 0.94); x.quadraticCurveTo(-w * 0.34, -l * 1.05, 0, -l * 0.94); x.quadraticCurveTo(w * 0.34, -l * 1.05, w * 0.72, -l * 0.94); x.bezierCurveTo(w * 1.42, -l * 0.6, w * 0.34, -l * 0.3, 0, 0) }
  x.closePath()
}

/** Draws into a square of `size` real pixels. */
export function drawFlower(x: CanvasRenderingContext2D, kind: ModelId, size: number, open: number, spin: number) {
  const { rings, heart } = FLOWERS[kind]; const R = size * 0.47; const gap = Math.max(0.9, size * 0.026)
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, size, size); x.lineJoin = 'round'
  for (const g of rings) {
    const o = soft(open * (1 + 0.42) - g.late); const l = R * g.long * (0.3 + 0.7 * o), w = R * g.wide * (0.42 + 0.58 * o)
    for (let i = 0; i < g.n; i++) {
      x.setTransform(1, 0, 0, 1, size / 2, size / 2); x.rotate(spin + ((i + g.from) / g.n) * Math.PI * 2 - (1 - o) * g.turn)
      petal(x, g.shape, l, w)
      // A clean gap round every petal, cut out of what is behind it.
      x.globalCompositeOperation = 'destination-out'; x.lineWidth = gap * 2; x.stroke(); x.globalCompositeOperation = 'source-over'
      const c = x.createLinearGradient(0, 0, 0, -l); const v = (k: number) => Math.round(255 * Math.min(1, k * g.tone * (0.72 + 0.28 * o))); const s = (k: number) => `rgb(${v(k)} ${v(k)} ${Math.min(255, v(k) + 4)})`
      c.addColorStop(0, s(0.24)); c.addColorStop(0.42, s(0.66)); c.addColorStop(1, s(1)); x.fillStyle = c; x.fill()
    }
  }
  x.setTransform(1, 0, 0, 1, size / 2, size / 2); const h = heart * R * soft(open * 1.5 - 0.4)
  if (h > 0.2) { x.beginPath(); x.arc(0, 0, h + gap, 0, 7); x.globalCompositeOperation = 'destination-out'; x.fill(); x.globalCompositeOperation = 'source-over'; x.beginPath(); x.arc(0, 0, h, 0, 7); x.fillStyle = '#fff'; x.fill() }
}

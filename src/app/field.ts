import { LEFT, RIGHT } from './art'

/**
 * One canvas behind the whole app, and one continuous scene:
 * two hands wait beside the prompt, the prompt is drawn into itself until nothing is left, the fingers touch,
 * and the ripple from that touch turns them into the mesh that becomes the builder's right side.
 */
const PITCH_X = 4.128, PITCH_Y = 7.77 // the spacing of the founder's picture
const TIP_L = [72, 14], TIP_R = [0, 11]
const GLYPHS = ['.', ':', '-', '+', '=', '*', '0', '1']
const GAP_X = 13, GAP_Y = 17
const LIQUID = 1150, REACH_AT = 760, REACH = 2150, ENTER = 620, SETTLE = 1100
const PAGE = [10 / 255, 10 / 255, 11 / 255], PANE = [18 / 255, 18 / 255, 20 / 255], BOX = [198 / 255, 198 / 255, 203 / 255] // --black, --pane and --box in src/theme.css

const DOTS_V = 'attribute vec2 p; attribute vec3 q; uniform vec2 res; uniform float dpr; varying vec2 v; void main() { gl_Position = vec4(p.x / res.x * 2. - 1., 1. - p.y / res.y * 2., 0., 1.); gl_PointSize = q.x * dpr; v = q.yz; }'
const DOTS_F = `precision mediump float; uniform sampler2D atlas; varying vec2 v;
void main() { float a = v.y < .5 ? 1. - smoothstep(.34, .5, length(gl_PointCoord - .5)) : texture2D(atlas, vec2((floor(v.y + .5) - 1. + gl_PointCoord.x) / 8., gl_PointCoord.y)).a; a *= v.x; gl_FragColor = vec4(a); }`
const LIQUID_V = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }'
const LIQUID_F = `precision highp float; uniform vec2 res, c, h; uniform vec3 ink; uniform float dpr, r, k, t;
float ease(float x) { x = clamp(x, 0., 1.); return x * x * (3. - 2. * x); }
void main() {
  vec2 p = vec2(gl_FragCoord.x, res.y * dpr - gl_FragCoord.y) / dpr - c;
  // It lets go slowly, then is drawn in faster and faster. Both sides reach zero at speed, so nothing is ever left behind.
  float tall = h.y * (1. - pow(k, 1.75)); float wide = h.x * (1. - pow(min(1., k / .9), 2.1)); wide = .5 * (wide + tall + sqrt((wide - tall) * (wide - tall) + 90. * (1. - k)));
  float soft = sin(3.14159 * k), along = clamp(p.x / wide, -1., 1.);
  // The surface: one slow swell travelling inwards, and ends that thin out as they are pulled.
  float skin = soft * (7. * sin(abs(p.x) * .021 + t * 5.2) + 3.5 * sin(abs(p.x) * .043 + t * 7.4 + .8)) * (1. - ease((k - .62) / .3));
  float lean = 1. - .5 * ease(k / .45) * (1. - ease((k - .7) / .25)) * along * along;
  vec2 b = vec2(wide + soft * 5. * sin(p.y * .03 + t * 4.6) * (1. - ease((k - .6) / .3)), max(0., tall * lean + skin)); float rr = min(mix(r, 400., ease(k / .42)), min(b.x, b.y));
  vec2 q = abs(p) - b + rr; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - rr;
  float a = (1. - smoothstep(-.75, .75, d)) * smoothstep(0., 3., tall); gl_FragColor = vec4(ink * a, a);
}`

const smooth = (x: number) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x) }
const inOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2)
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

/** The arms carry on past the edge of the picture and fade into the dark, so they never look cut off. */
function arms() {
  const dots: number[] = [] // side, column, row, bright, fade
  const put = (side: number, rows: string[]) => rows.forEach((l, r) => [...l].forEach((ch, c) => { if (ch !== ' ') dots.push(side, c, r, ch === 'o' ? 1 : 0, 1) }))
  put(0, LEFT); put(1, RIGHT)
  for (let k = 1; k <= 130; k++) {
    const fade = 1 - k / 131
    for (let r = Math.ceil(4 + k * 0.2), end = Math.floor(18 + k * 0.23), top = 4 + k * 0.2; r <= end; r++) dots.push(0, -k, r, r - top < 6 || r === end ? 1 : 0, fade)
    for (let r = Math.ceil(2 - k * 0.075), end = Math.floor(14 - k * 0.03), top = 2 - k * 0.075; r <= end; r++) dots.push(1, 82 + k, r, r - top < 8.5 || r === end ? 1 : 0, fade)
  }
  return Float32Array.from(dots)
}

class Field {
  private gl: WebGLRenderingContext | null = null; private canvas: HTMLCanvasElement | null = null; private still = false
  private dots!: WebGLProgram; private liquid!: WebGLProgram; private bufDots!: WebGLBuffer; private bufQuad!: WebGLBuffer; private u: Record<string, WebGLUniformLocation | null> = {}
  private w = 1; private h = 1; private dpr = 1; private frame = 0; private last = 0; private time = 0; private flow = 0
  private hands = arms(); private cols = 0; private rows = 0
  private off = new Float32Array(0); private vel = new Float32Array(0); private seen = new Float32Array(0); private out = new Float32Array(0)
  private mouse = { x: -999, y: -999, tx: -999, ty: -999, vx: 0, vy: 0, on: false }
  private box: HTMLElement | null = null; private pane: HTMLElement | null = null; private paneAt = 0; private stopAt = 0
  private bornAt = 0; private launchAt = 0; private from = { x: 0, y: 0, w: 0, h: 0, r: 0 }; private wave: { at: number; x: number; y: number; first: boolean } | null = null
  private meshOn = 0; private enter: (() => void) | null = null; private energy = 0; private wantEnergy = 0

  mount(canvas: HTMLCanvasElement) {
    this.canvas = canvas; this.still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) { canvas.style.display = 'none'; return () => {} }
    const program = (v: string, f: string) => { const p = gl.createProgram()!; for (const [t, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const s = gl.createShader(t)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s) } gl.linkProgram(p); return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null }
    const dots = program(DOTS_V, DOTS_F), liquid = program(LIQUID_V, LIQUID_F); if (!dots || !liquid) { canvas.style.display = 'none'; return () => {} }
    this.gl = gl; this.dots = dots; this.liquid = liquid; this.bufDots = gl.createBuffer()!; this.bufQuad = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bufQuad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    for (const n of ['res', 'dpr', 'atlas']) this.u[`d.${n}`] = gl.getUniformLocation(dots, n); for (const n of ['res', 'dpr', 'c', 'h', 'r', 'k', 't', 'ink']) this.u[`l.${n}`] = gl.getUniformLocation(liquid, n)
    const a = document.createElement('canvas'); a.width = 512; a.height = 64; const x = a.getContext('2d')!; x.font = '600 58px ui-monospace, Consolas, Menlo, monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; GLYPHS.forEach((g, i) => x.fillText(g, i * 64 + 32, 34))
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, a); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    const move = (e: PointerEvent) => { const m = this.mouse; m.tx = e.clientX; m.ty = e.clientY; if (!m.on) { m.x = m.tx; m.y = m.ty; m.on = true } }
    const leave = () => { this.mouse.on = false }; const lost = (e: Event) => { e.preventDefault(); this.gl = null; canvas.style.display = 'none'; this.enter?.() }
    addEventListener('pointermove', move, { passive: true }); document.addEventListener('pointerleave', leave); canvas.addEventListener('webglcontextlost', lost)
    const seen = new ResizeObserver(() => { this.fit(); this.go() }); seen.observe(document.documentElement); this.fit(); this.go()
    return () => { cancelAnimationFrame(this.frame); this.frame = 0; this.gl = null; seen.disconnect(); removeEventListener('pointermove', move); document.removeEventListener('pointerleave', leave); canvas.removeEventListener('webglcontextlost', lost) }
  }
  private fit() {
    const c = this.canvas!; this.dpr = Math.min(devicePixelRatio || 1, 2); this.w = innerWidth; this.h = innerHeight; c.width = Math.round(this.w * this.dpr); c.height = Math.round(this.h * this.dpr)
    const cols = Math.ceil(this.w / GAP_X) + 1, rows = Math.ceil(this.h / GAP_Y) + 1; if (cols === this.cols && rows === this.rows) return
    this.cols = cols; this.rows = rows; const n = cols * rows + this.hands.length / 5
    this.off = new Float32Array(n * 2); this.vel = new Float32Array(n * 2); this.seen = new Float32Array(cols * rows).fill(this.pane || this.wave ? 1 : 0); this.out = new Float32Array(n * 5)
  }
  private go() { if (this.stopAt && performance.now() > this.stopAt) return; if (this.canvas) this.canvas.style.visibility = ''; if (!this.frame && this.gl) { this.last = performance.now(); this.frame = requestAnimationFrame(this.loop) } }

  /** The hands wait beside this. */
  home(box: HTMLElement) { this.box = box; this.pane = null; this.stopAt = 0; this.wave = null; this.launchAt = 0; this.meshOn = 0; this.seen.fill(0); this.bornAt = performance.now(); if (this.canvas) this.canvas.style.clipPath = ''; this.go(); return () => { if (this.box === box) this.box = null } }
  /** The prompt closes, the fingers touch. Resolves at the moment to open the builder. */
  launch(rect: DOMRect, radius: number): Promise<void> {
    if (!this.gl || this.still) return Promise.resolve()
    this.from = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, w: rect.width / 2, h: rect.height / 2, r: radius }; this.launchAt = performance.now(); this.go()
    return new Promise((r) => { this.enter = () => { this.enter = null; r() } })
  }
  skip() { this.enter?.() }
  /** The mesh lives inside this panel from now on, and follows it wherever it goes. */
  into(pane: HTMLElement) {
    const flying = !!this.wave && performance.now() - this.wave.at < 4000; this.pane = pane; this.paneAt = flying ? performance.now() : 0; this.box = null; this.stopAt = 0
    if (!flying) { this.launchAt = 0; this.wave = null; this.seen.fill(1); this.meshOn = 0 } this.go()
    return () => { if (this.pane === pane) { this.pane = null; this.canvas!.style.clipPath = 'inset(100%)'; this.wantEnergy = 0 } }
  }
  /** Nothing to draw while something solid is on top. */
  cover(on: boolean) { this.stopAt = !on ? 0 : this.stopAt || performance.now() + 1200; if (!on) this.go() }
  work(on: boolean) { this.wantEnergy = on ? 1 : 0 }
  pulse() { const r = this.pane?.getBoundingClientRect(); if (r && !this.still) this.wave = { at: performance.now(), x: r.left + r.width / 2, y: r.top + r.height / 2, first: false } }

  private loop = (now: number) => {
    this.frame = 0; if (!this.gl) return; if (!this.box && !this.pane && !this.launchAt) return; if (this.stopAt && now > this.stopAt) { this.canvas!.style.visibility = 'hidden'; return }
    const dt = Math.min(1 / 30, Math.max(0.001, (now - this.last) / 1000)); this.last = now; this.draw(now, dt); this.frame = requestAnimationFrame(this.loop)
  }

  private draw(now: number, dt: number) {
    const { w, h, off, vel, seen, out, hands, cols, rows, mouse: m } = this; const gl = this.gl!; const mesh = cols * rows
    this.time += dt; this.energy += (this.wantEnergy - this.energy) * Math.min(1, dt * 1.6); this.flow += this.still ? 0 : dt * (0.55 + this.energy * 1.5)
    // The cursor has weight. Its speed is smoothed, so the mesh is dragged along like cloth and never kicked.
    const px = m.x, py = m.y; const pull = 1 - Math.exp(-dt * 16); m.x += (m.tx - m.x) * pull; m.y += (m.ty - m.y) * pull
    const vx = m.on ? clamp((m.x - px) / dt, -1500, 1500) : 0, vy = m.on ? clamp((m.y - py) / dt, -1500, 1500) : 0
    if (m.on) { m.vx += (vx - m.vx) * Math.min(1, dt * 14); m.vy += (vy - m.vy) * Math.min(1, dt * 14) } else { m.vx = m.vy = 0 }

    // Where in the story are we?
    let liquid = -1, reach = 0
    if (this.launchAt) {
      const t = now - this.launchAt; liquid = Math.min(1, t / LIQUID); reach = inOut(clamp((t - REACH_AT) / REACH, 0, 1))
      if (!this.wave && t >= REACH_AT + REACH + 90) this.wave = { at: now, x: this.from.x, y: this.from.y, first: true }
      if (this.wave?.first && now - this.wave.at > ENTER) this.enter?.()
    }
    const far = Math.hypot(w, h); const wt = this.wave ? (now - this.wave.at) / 1000 : 0; const front = this.wave ? far * (1 - Math.exp(-wt * 1.15)) * 1.12 : 0; const hush = this.wave ? Math.exp(-wt * 1.1) : 0
    this.meshOn = this.pane || this.wave ? Math.min(1, this.meshOn + dt * 1.3) : 0
    if (this.wave && wt > 6) { this.wave = null; this.launchAt = 0 }

    let n = 0; const R = 150, R2 = R * R; const near = m.on && !this.still
    const put = (x: number, y: number, size: number, a: number, g: number) => { out[n++] = x; out[n++] = y; out[n++] = size; out[n++] = a; out[n++] = g }
    if (this.pane || this.wave) {
      const f = this.flow
      for (let j = 0, i = 0; j < rows; j++) for (let c = 0; c < cols; c++, i++) {
        const hx = c * GAP_X + (j % 2) * GAP_X * 0.5, hy = j * GAP_Y; const o = i * 2; const ox = off[o], oy = off[o + 1]
        let ax = -14 * ox - 15 * vel[o], ay = -14 * oy - 15 * vel[o + 1]
        // Every knot is tied to its neighbours, which is what makes it move as one piece.
        if (c > 0 && c < cols - 1 && j > 0 && j < rows - 1) { const r = cols * 2; ax += 24 * ((off[o - 2] + off[o + 2] + off[o - r] + off[o + r]) / 4 - ox); ay += 24 * ((off[o - 1] + off[o + 3] + off[o + 1 - r] + off[o + 1 + r]) / 4 - oy) }
        let touch = 0
        if (near) { const dx = hx + ox - m.x, dy = hy + oy - m.y, d2 = dx * dx + dy * dy; if (d2 < R2) { const q = 1 - d2 / R2; touch = q * q; const room = Math.max(0, 1 - Math.hypot(ox, oy) / 54); ax += m.vx * touch * 5.4 * room; ay += m.vy * touch * 5.4 * room } }
        let crest = 0
        if (this.wave) { const dx = hx - this.wave.x, dy = hy - this.wave.y, d = Math.hypot(dx, dy) + 0.01; const z = (front - d) / 95; crest = Math.exp(-z * z) * hush * (this.wave.first ? 1 : 0.34); ax += (dx / d) * crest * 760; ay += (dy / d) * crest * 760; if (this.wave.first) { const s = smooth((front - d) / 220); if (s > seen[i]) seen[i] = s } }
        vel[o] += ax * dt; vel[o + 1] += ay * dt; off[o] += vel[o] * dt; off[o + 1] += vel[o + 1] * dt
        if (seen[i] < 0.004 && crest < 0.02) continue
        const fold = Math.sin(hx * 0.0105 + f * 0.5 + 1.5 * Math.sin(hy * 0.0135 - f * 0.36)) * Math.cos(hy * 0.0165 - f * 0.3 + hx * 0.0045); const bend = Math.min(1, Math.hypot(off[o], off[o + 1]) / 34)
        const level = clamp(0.5 + 0.42 * fold + 0.55 * bend + 0.7 * crest + 0.12 * touch, 0, 1)
        put(hx + off[o], hy + off[o + 1] + fold * 4, 13 + bend * 3, seen[i] * this.meshOn * (0.05 + 0.34 * level * level + 0.42 * bend + 0.3 * crest + 0.1 * touch + 0.05 * this.energy * level) + crest * 0.62, 1 + Math.min(7, Math.floor(level * 7.99)))
      }
    }

    // The hands
    const gone = this.wave?.first ? wt : 0; const r = this.box?.getBoundingClientRect()
    if ((r || this.launchAt) && gone < 2.2) {
      const born = this.still ? 1 : smooth((now - this.bornAt - 150) / 1500); const b = r && !this.launchAt ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width / 2, h: r.height / 2 } : this.from
      const side = b.x - b.w; const beside = side >= 230; const gap = beside ? clamp(side * 0.13, 30, 68) : clamp(w * 0.04, 14, 34)
      const s0 = beside ? clamp((side - gap) / 300, 0.66, 1.4) : clamp(w / 2 / 330, 0.5, 1.25); const y0 = beside ? b.y : b.y - b.h - clamp(h * 0.16, 92, 160)
      const s = s0 + (Math.max(s0 * 1.3, Math.min(1.9, w / 2 / 430)) - s0) * reach; const breath = this.still ? 0 : (1 - reach) * Math.sin(this.time * 0.8) * 3.5
      const lx = (beside ? b.x - b.w - gap : b.x - gap) * (1 - reach) + (this.from.x - 2.2 * s) * reach + breath - (1 - born) * 70; const rx = (beside ? b.x + b.w + gap : b.x + gap) * (1 - reach) + (this.from.x + 2.2 * s) * reach - breath + (1 - born) * 70; const y = y0 * (1 - reach) + this.from.y * reach
      for (let i = 0, k = mesh * 2; i < hands.length; i += 5, k += 2) {
        const left = hands[i] === 0, tip = left ? TIP_L : TIP_R, bright = hands[i + 3]; const sway = this.still ? 0 : Math.sin(this.time * 1.1 + hands[i + 1] * 0.05 + (left ? 0 : 2)) * 1.6 * (1 - reach) * clamp(1 - Math.abs(hands[i + 1] - tip[0]) / 90, 0, 1)
        const hx = (left ? lx : rx) + (hands[i + 1] - tip[0]) * PITCH_X * s, hy = y + (hands[i + 2] - tip[1]) * PITCH_Y * s + sway + (bright ? 0 : s); if (hx < -30 || hx > w + 30 || hy < -30 || hy > h + 30) continue
        let ax = -26 * off[k] - 11 * vel[k], ay = -26 * off[k + 1] - 11 * vel[k + 1], a = (bright ? 0.96 : 0.36) * hands[i + 4] * born
        if (near && !this.launchAt) { const dx = hx + off[k] - m.x, dy = hy + off[k + 1] - m.y, d2 = dx * dx + dy * dy; if (d2 < 8100) { const q = 1 - d2 / 8100; ax += m.vx * q * q * 4; ay += m.vy * q * q * 4; a = Math.min(1, a + 0.3 * q * hands[i + 4]) } }
        if (this.wave?.first) { const dx = hx - this.wave.x, dy = hy - this.wave.y, d = Math.hypot(dx, dy) + 0.01, z = (front - d) / 80; const c = Math.exp(-z * z); const j = Math.sin(i * 12.9898) * 0.9; ax += (dx / d + j * 0.6) * c * 2600; ay += (dy / d - j) * c * 2600; a *= 1 - smooth((front - d) / 260) }
        vel[k] += ax * dt; vel[k + 1] += ay * dt; off[k] += vel[k] * dt; off[k + 1] += vel[k + 1] * dt
        if (a > 0.01) put(hx + off[k], hy + off[k + 1], (bright ? 3.5 : 1.9) * Math.max(0.8, s), a, 0)
      }
    }

    // Inside the builder the whole canvas is cut down to the panel's own rounded shape.
    let ink = 0
    if (this.pane) {
      const p = this.pane.getBoundingClientRect(); ink = this.paneAt ? inOut(clamp((now - this.paneAt) / SETTLE, 0, 1)) : 1; if (ink === 1) this.paneAt = 0
      this.canvas!.style.clipPath = `inset(${(p.top * ink).toFixed(1)}px ${((w - p.right) * ink).toFixed(1)}px ${((h - p.bottom) * ink).toFixed(1)}px ${(p.left * ink).toFixed(1)}px round ${(16 * ink).toFixed(1)}px)`
    }
    gl.viewport(0, 0, this.canvas!.width, this.canvas!.height); gl.clearColor(PAGE[0] + (PANE[0] - PAGE[0]) * ink, PAGE[1] + (PANE[1] - PAGE[1]) * ink, PAGE[2] + (PANE[2] - PAGE[2]) * ink, 1); gl.clear(gl.COLOR_BUFFER_BIT)
    if (n) {
      gl.useProgram(this.dots); gl.bindBuffer(gl.ARRAY_BUFFER, this.bufDots); gl.bufferData(gl.ARRAY_BUFFER, out.subarray(0, n), gl.DYNAMIC_DRAW); const a = gl.getAttribLocation(this.dots, 'p'), b = gl.getAttribLocation(this.dots, 'q')
      gl.enableVertexAttribArray(a); gl.enableVertexAttribArray(b); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(b, 3, gl.FLOAT, false, 20, 8); gl.uniform2f(this.u['d.res'], w, h); gl.uniform1f(this.u['d.dpr'], this.dpr); gl.uniform1i(this.u['d.atlas'], 0); gl.drawArrays(gl.POINTS, 0, n / 5); gl.disableVertexAttribArray(b)
    }
    if (liquid >= 0 && liquid < 1) {
      gl.useProgram(this.liquid); gl.bindBuffer(gl.ARRAY_BUFFER, this.bufQuad); const a = gl.getAttribLocation(this.liquid, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); const f = this.from
      gl.uniform2f(this.u['l.res'], w, h); gl.uniform1f(this.u['l.dpr'], this.dpr); gl.uniform2f(this.u['l.c'], f.x, f.y); gl.uniform2f(this.u['l.h'], f.w, f.h); gl.uniform1f(this.u['l.r'], f.r); gl.uniform1f(this.u['l.k'], liquid); gl.uniform1f(this.u['l.t'], (now - this.launchAt) / 1000); gl.uniform3f(this.u['l.ink'], BOX[0], BOX[1], BOX[2]); gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
  }
}
export const field = new Field()

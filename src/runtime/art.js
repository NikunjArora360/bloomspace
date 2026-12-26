// Living artwork for sites. A site can only pick a piece by name and tune it with plain values.
// Each piece gets an empty element and returns { set(values), stop() }. Nothing here reads anything outside its own element.

const TAU = Math.PI * 2
const mixn = (a, b, t) => a + (b - a) * t
const clampn = (v, a, b) => Math.min(b, Math.max(a, v))
const smoothn = (x) => { x = clampn(x, 0, 1); return x * x * (3 - 2 * x) }
const noise2 = (() => {
  const h = (x, y, s) => { let n = (x * 374761393 + y * 668265263 + s * 1274126177) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295 }
  const f = (x, y, s = 0) => { const i = Math.floor(x), j = Math.floor(y), u = smoothn(x - i), v = smoothn(y - j); return mixn(mixn(h(i, j, s), h(i + 1, j, s), u), mixn(h(i, j + 1, s), h(i + 1, j + 1, s), u), v) }
  f.dot = h; return f
})()
const mk = (tag, css, into) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (into) into.append(e); return e }
const svgEl = (tag, at, into) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in at) e.setAttribute(k, at[k]); if (into) into.append(e); return e }

/** A sharp canvas that fits its element, draws only while you can see it, and keeps still when asked. */
function stage(host, env, draw, sized) {
  const c = mk('canvas', 'position:absolute;inset:0;width:100%;height:100%', host); const x = c.getContext('2d'); let id = 0, seen = false, w = 0, h = 0, last = 0
  const fit = () => { const k = Math.min(devicePixelRatio || 1, 2); w = host.clientWidth; h = host.clientHeight; if (!w || !h) return; c.width = Math.round(w * k); c.height = Math.round(h * k); x.setTransform(k, 0, 0, k, 0, 0); if (sized) sized(w, h, x); paint(performance.now()) }
  const paint = (now) => { const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; if (w && h) draw(x, w, h, now / 1000, dt) }
  const loop = (now) => { id = 0; if (!seen) return; paint(now); if (!env.calm) id = requestAnimationFrame(loop) }
  const go = () => { if (!id) { last = performance.now(); id = requestAnimationFrame(loop) } }
  const ro = new ResizeObserver(fit); ro.observe(host); const io = new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; if (seen) go() }, { rootMargin: '80px' }); io.observe(host)
  return { canvas: c, go, stop() { cancelAnimationFrame(id); seen = false; ro.disconnect(); io.disconnect() } }
}
/** Where the pointer is, inside this element. Off screen when it has left. */
function pointer(host, env) {
  const p = { x: -9999, y: -9999, vx: 0, vy: 0, on: false }; if (env.calm) return { ...p, stop() {} }
  const move = (e) => { const r = host.getBoundingClientRect(); const nx = e.clientX - r.left, ny = e.clientY - r.top; p.vx = p.on ? nx - p.x : 0; p.vy = p.on ? ny - p.y : 0; p.x = nx; p.y = ny; p.on = nx > -60 && ny > -60 && nx < r.width + 60 && ny < r.height + 60 }
  const out = () => { p.on = false; p.x = p.y = -9999 }
  addEventListener('pointermove', move, { passive: true }); document.addEventListener('pointerleave', out)
  p.stop = () => { removeEventListener('pointermove', move); document.removeEventListener('pointerleave', out) }; return p
}

const ART = {
  /** A real sky. Clouds drift, and it can move between day, dusk and night. */
  sky(host, tune, env) {
    const SKIES = { day: ['#1b5fbd', '#4a92df', '#b5daf6'], dusk: ['#2c3f8f', '#d9785f', '#ffd08a'], night: ['#050a1f', '#13235a', '#3b4f94'] }
    const bg = {}; for (const k in SKIES) { bg[k] = mk('div', `position:absolute;inset:0;opacity:0;transition:opacity 1.8s ease;background:linear-gradient(180deg,${SKIES[k][0]} 0%,${SKIES[k][1]} ${k === 'dusk' ? 62 : 58}%,${SKIES[k][2]} 100%)`, host) }
    const stars = mk('div', 'position:absolute;inset:0;opacity:0;transition:opacity 1.8s ease', host); for (let i = 0; i < 90; i++) { const s = noise2.dot(i, 3, 9); mk('i', `position:absolute;left:${noise2.dot(i, 1, 9) * 100}%;top:${noise2.dot(i, 2, 9) * 62}%;width:${1 + s * 1.8}px;height:${1 + s * 1.8}px;border-radius:50%;background:#fff;opacity:${0.35 + s * 0.6}`, stars) }
    const orb = mk('div', 'position:absolute;width:min(13vw,150px);aspect-ratio:1;border-radius:50%;transition:left 1.8s cubic-bezier(.5,0,.2,1),top 1.8s cubic-bezier(.5,0,.2,1),scale 1.8s cubic-bezier(.5,0,.2,1),opacity 1.8s', host)
    const TINT = { day: 'none', dusk: 'sepia(.55) saturate(2.1) hue-rotate(-24deg) brightness(.98)', night: 'sepia(1) hue-rotate(188deg) saturate(1.7) brightness(.42)' }
    const names = String(tune.picClouds || '').split(',').filter(Boolean); const drops = []
    const spots = [[4, 12, 40, 0.5, 210], [58, 4, 46, 0.8, 260], [30, 34, 26, 0.35, 170], [82, 30, 32, 0.6, 230], [-12, 44, 34, 0.9, 200], [48, 50, 22, 0.3, 150]]
    if (names.length) spots.slice(0, Number(tune.clouds) || 6).forEach(([x, y, size, depth, slow], i) => {
      const wrap = mk('div', `position:absolute;left:${x}%;top:${y}%;width:${size}%;min-width:${size * 7}px;will-change:translate`, host); const im = mk('img', 'width:100%;display:block;transition:filter 1.8s ease,opacity 1.8s', wrap); im.src = env.pic(names[i % names.length]); im.alt = ''; im.draggable = false; if (i % 2) im.style.scale = '-1 1'; im.style.opacity = 0.72 + depth * 0.28; drops.push({ wrap, im, depth, slow, x, size })
    })
    const land = {}; for (const [k, id] of [['day', tune.picLand], ['dusk', tune.picLandDusk || tune.picLand]]) if (id) { const im = mk('img', 'position:absolute;left:0;bottom:0;width:100%;height:auto;min-height:46%;object-fit:cover;object-position:50% 100%;opacity:0;transition:opacity 1.8s ease,filter 1.8s ease', host); im.src = env.pic(id); im.alt = ''; im.draggable = false; land[k] = im }
    const set = (v) => {
      const t = SKIES[v.time] ? v.time : 'day'; for (const k in bg) bg[k].style.opacity = k === t ? 1 : 0; stars.style.opacity = t === 'night' ? 1 : 0
      Object.assign(orb.style, t === 'day' ? { left: '80%', top: '2%', background: 'radial-gradient(circle closest-side,#fff 0%,#fffdf0 17%,rgb(255 251 230/.5) 25%,rgb(255 251 230/.16) 52%,rgb(255 251 230/0) 100%)', boxShadow: 'none', scale: 3.4, opacity: 1 } : t === 'dusk' ? { left: '14%', top: '46%', background: 'radial-gradient(circle closest-side,#fffbe6 0%,#fff1c4 20%,rgb(255 214 140/.7) 32%,rgb(255 190 110/.2) 62%,rgb(255 190 110/0) 100%)', boxShadow: 'none', scale: 4.2, opacity: 1 } : { left: '74%', top: '12%', background: 'radial-gradient(circle at 38% 36%,#fffdf2,#d9dcef 70%)', boxShadow: '0 0 90px 24px rgb(190 205 255/.28)', scale: 1, opacity: 1 })
      for (const d of drops) d.im.style.filter = TINT[t]; if (land.day) land.day.style.opacity = t === 'day' ? 1 : 0; if (land.dusk) { land.dusk.style.opacity = t === 'day' ? 0 : 1; land.dusk.style.filter = t === 'night' ? 'brightness(.26) saturate(.7) hue-rotate(110deg)' : 'none' }
    }
    set({ time: tune.time }); let id = 0; const p = pointer(host, env); let px = 0, py = 0; const born = performance.now()
    const tick = (now) => { const w = host.clientWidth || 1; const gx = p.on ? p.x / w - 0.5 : 0, gy = p.on ? p.y / (host.clientHeight || 1) - 0.5 : 0; px += (gx - px) * 0.04; py += (gy - py) * 0.04; for (const d of drops) { const span = 130 + d.size; const at = ((d.x + d.size + ((now - born) / 1000 / d.slow) * span) % span) - d.size; d.wrap.style.left = at + '%'; d.wrap.style.translate = `${-px * 70 * d.depth}px ${-py * 34 * d.depth}px` } id = requestAnimationFrame(tick) }
    if (!env.calm && drops.length) id = requestAnimationFrame(tick)
    return { set, stop() { cancelAnimationFrame(id); p.stop() } }
  },

  /** Two worlds meeting as pixels. The small numbers count the dark neighbours, like the old game. Your cursor leaves light behind. */
  pixels(host, tune, env) {
    let w = 0, h = 0, cols = 0, rows = 0, cell = 24, on = [], heat = [], flips = [], ox = 0; const seed = Number(tune.seed) || 7; const p = pointer(host, env); let ink = {}, step = 0, lx = -1, ly = -1, keep = null, look = 0
    // Pixels never sit on top of the headline.
    const clear = () => { const t = host.parentElement && host.parentElement.querySelector('h1,h2'); if (!t) { keep = null; return } const range = document.createRange(); range.selectNodeContents(t); const a = host.getBoundingClientRect(), b = range.getBoundingClientRect(), pad = cell * 0.8; keep = { l: b.left - a.left - pad, r: b.right - a.left + pad, t: b.top - a.top - pad, b: b.bottom - a.top + pad * 0.4 } }
    const at = (c, r) => (c < 0 || r < 0 || c >= cols || r >= rows ? 0 : on[r * cols + c])
    const want = (c, r, t) => {
      if (keep) { const X = ox + (c + 0.5) * cell, Y = (r + 0.5) * cell; if (X > keep.l && X < keep.r && Y > keep.t && Y < keep.b) return 0 }
      const u = c / Math.max(1, cols - 1), v = r / Math.max(1, rows - 1); const n = noise2(c * 0.17 + t, r * 0.2, seed), f = noise2(c * 0.62, r * 0.62 - t * 1.5, seed + 3); let edge
      if (tune.shape === 'corner') edge = (1 - u) * 0.75 + v * 1.05 - (h > w ? 1.12 : 1.25); else if (tune.shape === 'band') edge = 0.23 - Math.abs(v - 0.5 - 0.16 * Math.sin(u * 5 + 0.6)); else if (tune.shape === 'foot') edge = v - 0.62; else edge = v - 0.40 - 0.20 * Math.cos(u * 3.4 + 0.9)
      return edge * 1.5 + (n - 0.5) * 0.62 + (f - 0.5) * 0.34 > 0 ? 1 : 0
    }
    const s = stage(host, env, (x, W, H, now, dt) => {
      if (!cols) return; const t = now * 0.022; if ((look -= dt) < 0) { look = 0.7; const was = JSON.stringify(keep); clear(); if (JSON.stringify(keep) !== was) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) on[r * cols + c] = want(c, r, t) }
      if (!env.calm && (step += dt) > 0.09) { step = 0; for (let k = 0; k < cols * rows * 0.012; k++) { const c = (Math.random() * cols) | 0, r = (Math.random() * rows) | 0, i = r * cols + c; if (flips[i] > 0) continue; on[i] = want(c, r, t) } }
      if (p.on) { const c = Math.floor((p.x - ox) / cell), r = Math.floor(p.y / cell); if (c !== lx || r !== ly) { lx = c; ly = r; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (c + a >= 0 && r + b >= 0 && c + a < cols && r + b < rows) { const i = (r + b) * cols + c + a; heat[i] = Math.max(heat[i], a || b ? 0.34 + 0.2 * noise2.dot(c + a, r + b, 5) : 1) } } }
      x.clearRect(0, 0, w, h); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `500 ${Math.max(9, cell * 0.36)}px ${getComputedStyle(host).fontFamily}`
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const i = r * cols + c, X = ox + c * cell, Y = r * cell; if (flips[i] > 0 && (flips[i] -= dt) <= 0) on[i] = want(c, r, t)
        if (on[i]) { x.fillStyle = ink.dark; x.fillRect(X, Y, cell + 0.6, cell + 0.6) } else { let n = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (a || b) n += at(c + a, r + b); if (n) { x.fillStyle = ink.num; x.globalAlpha = 0.55; x.fillText(n, X + cell / 2, Y + cell / 2 + 1); x.globalAlpha = 1 } }
        if (heat[i] > 0.01) { x.globalAlpha = heat[i]; x.fillStyle = ink.glow; x.fillRect(X, Y, cell + 0.6, cell + 0.6); x.globalAlpha = 1; heat[i] *= Math.exp(-dt * 1.7) }
      }
    }, (W, H) => { w = W; h = H; cell = clampn(Number(tune.cell) || 26, 12, 80) * (w < 640 ? 0.8 : 1); cols = Math.ceil(w / cell); rows = Math.ceil(h / cell); ox = (w - cols * cell) / 2; clear(); on = new Uint8Array(cols * rows); heat = new Float32Array(cols * rows); flips = new Float32Array(cols * rows); for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) on[r * cols + c] = want(c, r, 0); ink = { dark: env.ink(tune.dark || 'text'), num: env.ink('text'), glow: env.ink(tune.glow || 'accent') } })
    const dig = (e) => { if (env.calm || env.edit()) return; const b = host.getBoundingClientRect(); const c0 = Math.floor((e.clientX - b.left - ox) / cell), r0 = Math.floor((e.clientY - b.top) / cell); if (c0 < 0 || r0 < 0 || c0 >= cols || r0 >= rows) return; const v = at(c0, r0) ? 0 : 1; for (let a = -3; a < 4; a++) for (let k = -3; k < 4; k++) { const c = c0 + a, r = r0 + k; if (c < 0 || r < 0 || c >= cols || r >= rows || Math.hypot(a, k) + noise2.dot(c, r, 8) * 1.4 > 3.3) continue; const i = r * cols + c; setTimeout(() => { on[i] = v; heat[i] = 0.8; flips[i] = 2.5 + Math.random() * 3 }, Math.hypot(a, k) * 45) } }
    host.parentElement && host.parentElement.addEventListener('click', dig)
    return { set() {}, stop() { s.stop(); p.stop(); host.parentElement && host.parentElement.removeEventListener('click', dig) } }
  },

  /** One day as pixels: light is day, dark is night, and the bright block is when to sleep. */
  shift(host, tune, env) {
    let v = { ends: 450, trip: 40, need: 7.5 }, show = null, ink = {}; const font = () => getComputedStyle(host).fontFamily; const p = pointer(host, env)
    const s = stage(host, env, (x, w, h, now, dt) => {
      const goal = { from: v.ends + v.trip + 80, to: v.ends + v.trip + 80 + v.need * 60, ends: v.ends, home: v.ends + v.trip, cup: v.ends + v.trip + 60 - 360 }; if (!show || env.calm) show = { ...goal }; else for (const k in goal) show[k] += (goal[k] - show[k]) * Math.min(1, dt * 5)
      const cols = w < 640 ? 48 : 96, cell = w / cols, foot = 30, rows = Math.max(3, Math.floor((h - foot - 46) / cell)), top = h - foot - rows * cell, start = 0; x.clearRect(0, 0, w, h)
      const inside = (m, a, b) => { m = ((m % 1440) + 1440) % 1440; a = ((a % 1440) + 1440) % 1440; b = ((b % 1440) + 1440) % 1440; return a <= b ? m >= a && m < b : m >= a || m < b }
      for (let c = 0; c < cols; c++) { const m = start + (c + 0.5) * (1440 / cols); const sun = Math.sin(((m - 370) / 1440) * TAU); const line = rows * (0.5 - sun * 0.42)
        for (let r = 0; r < rows; r++) { const n = noise2(c * 0.55 + now * 0.05, r * 0.6, 4) - 0.5; const day = r + n * 3.4 < rows - line; const X = c * cell, Y = top + r * cell; let col = day ? ink.light : ink.dark
          if (inside(m, show.from, show.to)) col = noise2.dot(c, r, 2) > 0.13 + 0.1 * Math.sin(now * 1.2 + c * 0.5 + r) ? ink.glow : ink.glow2; else if (inside(m, show.ends, show.home) && r >= rows - 2) col = ink.mid
          if (col === ink.glow2) { x.fillStyle = ink.glow; x.globalAlpha = 0.62; x.fillRect(X, Y, cell - 1, cell - 1); x.globalAlpha = 1; } else { x.fillStyle = col; x.fillRect(X, Y, cell - 1, cell - 1) }
          if (p.on && Math.hypot(p.x - X - cell / 2, p.y - Y - cell / 2) < cell * 1.6) { x.globalAlpha = 0.45; x.fillStyle = ink.glow; x.fillRect(X, Y, cell - 1, cell - 1); x.globalAlpha = 1 } } }
      x.fillStyle = ink.text; x.font = `500 13px ${font()}`; x.textBaseline = 'alphabetic'; for (const k of w < 640 ? [0, 6, 12, 18] : [0, 3, 6, 9, 12, 15, 18, 21]) { x.textAlign = k ? 'center' : 'left'; x.fillText(k === 0 ? '12am' : k === 12 ? '12pm' : k < 12 ? k + 'am' : k - 12 + 'pm', (k / 24) * w, h - 8) }
      const flag = (m, text) => { const X = ((((m % 1440) + 1440) % 1440) / 1440) * w; x.font = `600 13px ${font()}`; const tw = x.measureText(text).width + 18; const left = clampn(X - tw / 2, 0, w - tw); x.fillStyle = ink.text; x.beginPath(); x.roundRect(left, top - 40, tw, 26, 6); x.fill(); x.fillRect(clampn(X, 1, w - 1) - 1, top - 14, 2, 14); x.fillStyle = ink.bg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, left + tw / 2, top - 26.500); x.textBaseline = 'alphabetic' }
      flag(show.from, 'Asleep'); flag(show.to, 'Alarm'); if (w > 640) flag(show.cup, 'Last coffee')
    }, () => { ink = { light: env.ink('surface'), dark: env.ink('text'), glow: env.ink('accent'), glow2: 'soft', mid: env.ink('muted'), text: env.ink('text'), bg: env.ink('bg') } })
    return { set(n) { for (const k of ['ends', 'trip', 'need']) if (Number.isFinite(Number(n[k])) && n[k] !== '') v[k] = clampn(Number(n[k]), 0, 1440); s.go() }, stop() { s.stop(); p.stop() } }
  },

  /** The café from above. Every seat is a real button, and the one you pick fills in the form. */
  seats(host, tune, env) {
    host.style.position ||= 'relative'; const svg = svgEl('svg', { viewBox: '0 0 1200 700', style: 'display:block;width:100%;height:auto;overflow:visible' }, host); const I = (n) => `var(--${n})`
    const r = (x, y, w, h, rx, fill, more = {}) => svgEl('rect', { x, y, width: w, height: h, rx, fill, ...more }, svg); const c = (x, y, rad, fill, more = {}) => svgEl('circle', { cx: x, cy: y, r: rad, fill, ...more }, svg)
    r(0, 0, 1200, 700, 34, I('surface')); for (let i = 0; i < 24; i++) r(20 + i * 48.500, 20, 46, 660, 0, I('text'), { opacity: i % 2 ? 0.035 : 0.015 })
    // The window wall, with morning light falling in.
    for (let i = 0; i < 4; i++) { svgEl('path', { d: `M${70 + i * 182} 26h150l92 250h-170z`, fill: '#fff', opacity: 0.16 }, svg); r(70 + i * 182, 12, 150, 14, 7, I('accent')) }
    const plant = (x, y, s) => { const g = svgEl('g', { transform: `translate(${x} ${y})` }, svg); for (let k = 0; k < 11; k++) { const a = (k / 11) * 360 + 9; svgEl('path', { d: `M0 0C${s * 0.35} ${-s * 0.3} ${s * 0.8} ${-s * 0.2} ${s} 0C${s * 0.8} ${s * 0.2} ${s * 0.35} ${s * 0.3} 0 0`, transform: `rotate(${a})`, fill: I('bg'), opacity: k % 2 ? 1 : 0.72 }, g) } svgEl('circle', { r: s * 0.2, fill: I('text') }, g); if (!env.calm) g.firstChild.parentNode.animate([{ rotate: '-2deg' }, { rotate: '2deg' }], { duration: 5200 + x, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' }) }
    r(858, 54, 292, 92, 20, I('text')); for (let k = 0; k < 4; k++) c(902 + k * 26, 100, 8, I('surface'), { opacity: 0.5 }); r(1030, 74, 92, 52, 10, I('surface'), { opacity: 0.9 }); svgEl('text', { x: 1076, y: 106, 'text-anchor': 'middle', style: `font:650 17px var(--body);fill:var(--text)` }, svg).textContent = 'Bar'
    const table = (x, y, w, h, rx) => r(x, y, w, h, rx, I('text'), { opacity: 0.92 }); table(110, 118, 92, 92, 46); table(300, 118, 92, 92, 46); table(490, 118, 92, 92, 46); table(960, 300, 104, 104, 52); table(214, 478, 560, 92, 26); plant(812, 86, 58); plant(1118, 640, 74); plant(64, 640, 62); plant(1116, 250, 44)
    for (let k = 0; k < 4; k++) c(290 + k * 136, 524, 15, I('surface'), { opacity: 0.28 })
    const SEATS = [['Window 1', 76, 164], ['Window 2', 236, 164], ['Window 3', 266, 164 + 78], ['Window 4', 426, 164], ['Window 5', 456, 164 + 78], ['Window 6', 616, 164], ['Quiet corner 1', 924, 402], ['Quiet corner 2', 1100, 402], ...[0, 1, 2, 3].map((k) => [`Long table ${k + 1}`, 284 + k * 140, 444]), ...[0, 1, 2, 3].map((k) => [`Long table ${k + 5}`, 284 + k * 140, 604])]
    for (const [name, x, y] of [['The window', 70, 290], ['The quiet corner', 890, 470], ['The long table', 214, 660]]) svgEl('text', { x, y, style: 'font:650 21px var(--head);fill:var(--text)' }, svg).textContent = name
    const btns = SEATS.map(([name, x, y], i) => { const b = mk('button', `position:absolute;left:${(x / 1200) * 100}%;top:${(y / 700) * 100}%;width:clamp(26px,4.500%,54px);aspect-ratio:1;translate:-50% -50%;padding:0;border:0;border-radius:34%;background:var(--accent);cursor:pointer;transition:scale .35s cubic-bezier(.2,1.6,.4,1),background .25s,box-shadow .25s;font:0/0 a`, host); b.type = 'button'; b.setAttribute('aria-label', name); b.title = name; b.onmouseenter = b.onfocus = () => { b.style.scale = '1.22' }; b.onmouseleave = b.onblur = () => { b.style.scale = b.dataset.on ? '1.12' : '1' }; b.onclick = (e) => { if (env.edit()) return; e.stopPropagation(); env.bind(name) }; if (!env.calm) b.animate([{ scale: 0 }, { scale: 1 }], { duration: 620, delay: 200 + i * 38, easing: 'cubic-bezier(.2,1.5,.4,1)', fill: 'backwards' }); return b })
    const set = (v) => { btns.forEach((b, i) => { const on = SEATS[i][0] === v.seat; if (on) b.dataset.on = '1'; else delete b.dataset.on; b.setAttribute('aria-pressed', on); b.style.background = on ? 'var(--text)' : 'var(--accent)'; b.style.boxShadow = on ? '0 0 0 5px var(--surface),0 0 0 9px var(--text)' : 'none'; b.style.scale = on ? '1.12' : '1' }) }
    set({ seat: env.value() }); return { set, stop() {} }
  },

  /** Foil balloons on strings. They bob, and move out of the way of your cursor. */
  balloons(host, tune, env) {
    const ids = String(tune.pics || '').split(',').filter(Boolean); const p = pointer(host, env); const items = []
    const s = stage(host, env, (x, w, h, now, dt) => {
      const size = Math.min(w / (ids.length * 0.66 + 0.2), h * 0.84); x.clearRect(0, 0, w, h)
      items.forEach((b, i) => {
        const hw = size * 0.32, hh = size * 0.5; const hx = w / 2 + (i - (ids.length - 1) / 2) * size * 0.68, hy = h * 0.46 + (i % 2 ? size * 0.05 : -size * 0.02); if (!b.w) Object.assign(b, { w: 1, x: hx, y: env.calm ? hy : h + size, vx: 0, vy: 0, a: 0, va: 0 })
        if (env.calm) { b.x = hx; b.y = hy } else { let ax = (hx - b.x) * 9 + Math.sin(now * 0.7 + i * 2) * 26, ay = (hy + Math.sin(now * 0.9 + i * 1.7) * 15 - b.y) * 9; const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy); if (p.on && d < size * 0.62) { const f = (1 - d / (size * 0.62)) * 2600; ax += (dx / (d + 1)) * f + p.vx * 60; ay += (dy / (d + 1)) * f + p.vy * 60 } b.vx = (b.vx + ax * dt) * Math.exp(-dt * 2.6); b.vy = (b.vy + ay * dt) * Math.exp(-dt * 2.6); b.x += b.vx * dt; b.y += b.vy * dt; b.va += (-b.a * 24 + b.vx * 0.05) * dt; b.va *= Math.exp(-dt * 2.2); b.a += b.va * dt }
        const ex = w / 2 + (i - (ids.length - 1) / 2) * size * 0.2, kx = b.x - Math.sin(b.a) * hh * 0.86, ky = b.y + Math.cos(b.a) * hh * 0.86; x.strokeStyle = tune.string || 'rgb(255 255 255/.75)'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(kx, ky); x.bezierCurveTo(kx + Math.sin(now + i) * 16, ky + (h - ky) * 0.5, ex - Math.cos(now * 0.8 + i) * 22, ky + (h - ky) * 0.6, ex, h + 10); x.stroke()
        Object.assign(b.el.style, { height: size + 'px', transform: `translate(${b.x - hw}px,${b.y - hh}px) rotate(${b.a}rad)` })
      })
    })
    for (const id of ids) { const el = mk('img', 'position:absolute;left:0;top:0;will-change:transform;filter:drop-shadow(0 30px 40px rgb(60 10 40/.28))', host); el.src = env.pic(id); el.alt = ''; el.draggable = false; items.push({ el }) }
    return { set() {}, stop() { s.stop(); p.stop() } }
  },

  /** String lights. Brush them and they swing. */
  lights(host, tune, env) {
    const p = pointer(host, env); let bulbs = []; const n = Number(tune.count) || 15; const COLORS = String(tune.colors || '#ffd58a,#ffc163,#ffe7b8').split(',')
    const s = stage(host, env, (x, w, h, now, dt) => {
      const lineY = (u) => h * 0.12 + Math.sin(u * Math.PI * 2.999 - 0.0) ** 2 * h * 0.30; x.clearRect(0, 0, w, h); x.strokeStyle = tune.wire || 'rgb(30 12 30/.7)'; x.lineWidth = 2; x.beginPath(); for (let k = 0; k <= 90; k++) x.lineTo((k / 90) * w, lineY(k / 90)); x.stroke()
      bulbs.forEach((b, i) => { const u = (i + 0.5) / bulbs.length, X = u * w, Y = lineY(u); if (!env.calm) { const dx = X - p.x, dy = Y + 22 - p.y, d = Math.hypot(dx, dy); if (p.on && d < 80) b.v += clampn(p.vx, -30, 30) * 0.05 * (1 - d / 80); b.v += (-b.a * 34 + Math.sin(now * 1.1 + i) * 0.5) * dt; b.v *= Math.exp(-dt * 1.5); b.a = clampn(b.a + b.v * dt, -1.4, 1.4) } const L = 24, bx = X + Math.sin(b.a) * L, by = Y + Math.cos(b.a) * L; const glow = 0.82 + 0.18 * Math.sin(now * 2.1 + i * 1.9); const g = x.createRadialGradient(bx, by, 1, bx, by, 46); g.addColorStop(0, COLORS[i % COLORS.length]); g.addColorStop(1, 'rgb(255 190 90/0)'); x.globalAlpha = 0.55 * glow; x.fillStyle = g; x.beginPath(); x.arc(bx, by, 46, 0, TAU); x.fill(); x.globalAlpha = 1; x.beginPath(); x.moveTo(X, Y); x.lineTo(bx, by - 6); x.stroke(); x.fillStyle = COLORS[i % COLORS.length]; x.beginPath(); x.ellipse(bx, by + 2, 7, 9.500, -b.a, 0, TAU); x.fill(); x.fillStyle = 'rgb(255 255 255/.75)'; x.beginPath(); x.arc(bx - 2, by - 1, 2.2, 0, TAU); x.fill() })
    }, (w) => { const k = Math.max(5, Math.round(n * Math.min(1, w / 1100))); if (bulbs.length !== k) bulbs = Array.from({ length: k }, () => ({ a: 0, v: 0 })) })
    return { set() {}, stop() { s.stop(); p.stop() } }
  },

  /** A city at dusk. Windows switch on near your cursor, and one stays on for you. */
  skyline(host, tune, env) {
    const p = pointer(host, env); let towers = [], mine = false
    const s = stage(host, env, (x, w, h, now, dt) => {
      x.clearRect(0, 0, w, h)
      for (const layer of [0, 1]) for (const b of towers) if (b.layer === layer) { x.fillStyle = layer ? env.ink(tune.front || 'text') : tune.back || 'rgb(90 30 80/.55)'; x.fillRect(b.x, h - b.h, b.w, b.h); if (b.cap) x.fillRect(b.x + b.w * 0.3, h - b.h - b.cap, b.w * 0.4, b.cap); if (b.mast) x.fillRect(b.x + b.w / 2 - 1, h - b.h - b.mast, 2, b.mast)
        if (layer) for (const o of b.lit) { const d = p.on ? Math.hypot(b.x + o.x - p.x, h - b.h + o.y - p.y) : 999; const want = o.mine && mine ? 1 : d < 110 ? 1 : o.on && Math.sin(now * 0.11 + o.seed * 40) > -0.55 ? 0.85 : 0; o.v += (want - o.v) * Math.min(1, dt * (d < 110 ? 9 : 1.6)); if (env.calm) o.v = o.on ? 0.85 : 0; if (o.v < 0.03) continue; x.globalAlpha = o.v; x.fillStyle = o.mine && mine ? '#fff6d8' : o.seed > 0.5 ? '#ffcf7a' : '#ffb35c'; x.fillRect(b.x + o.x, h - b.h + o.y, o.w, o.h); if (o.mine && mine) { const g = x.createRadialGradient(b.x + o.x + 4, h - b.h + o.y + 6, 2, b.x + o.x + 4, h - b.h + o.y + 6, 70); g.addColorStop(0, 'rgb(255 236 180/.9)'); g.addColorStop(1, 'rgb(255 236 180/0)'); x.fillStyle = g; x.fillRect(b.x + o.x - 70, h - b.h + o.y - 70, 150, 150) } x.globalAlpha = 1 } }
    }, (w, h) => { towers = []; for (const layer of [0, 1]) { let X = -20, i = 0; while (X < w + 20) { const q = noise2.dot(i, layer, 21), bw = (layer ? 46 : 62) + q * 74, bh = h * (layer ? 0.24 + 0.48 * noise2.dot(i, layer, 5) : 0.42 + 0.5 * noise2.dot(i, layer, 6)); const b = { layer, x: X, w: bw, h: bh, cap: noise2.dot(i, 3, 2) > 0.55 ? 14 : 0, mast: noise2.dot(i, 4, 2) > 0.8 ? 44 : 0, lit: [] }; if (layer) for (let r = 0; 18 + r * 21 < bh; r++) for (let c = 0; 12 + c * 17 < bw - 12; c++) { const sd = noise2.dot(i * 31 + c, r, 9); b.lit.push({ x: 11 + c * 17, y: 16 + r * 21, w: 8, h: 11, seed: sd, on: sd > 0.62, v: sd > 0.62 ? 0.8 : 0 }) } towers.push(b); X += bw + (layer ? 4 : -6); i++ } } const mid = towers.filter((b) => b.layer && b.lit.length > 6).sort((a, b) => Math.abs(a.x + a.w / 2 - w * 0.62) - Math.abs(b.x + b.w / 2 - w * 0.62))[0]; if (mid) mid.lit[Math.floor(mid.lit.length / 3)].mine = true })
    return { set(v) { mine = !!v.mine; s.go() }, stop() { s.stop(); p.stop() } }
  },

  /** Fern leaves that grow in, then sway. */
  fern(host, tune, env) {
    const born = performance.now() / 1000; const p = pointer(host, env); let push = 0; const FR = String(tune.fronds || '-3,108,-74,1.25;10,112,-48,1;104,106,-112,1.2;88,114,-138,.95;50,120,-94,.8').split(';').map((q) => q.split(',').map(Number))
    const s = stage(host, env, (x, w, h, now, dt) => {
      x.clearRect(0, 0, w, h); x.fillStyle = env.ink(tune.color || 'accent'); const u = Math.min(w, h * 1.5); push += ((p.on ? clampn(p.vx, -20, 20) * 0.006 : 0) - push) * Math.min(1, dt * 3)
      FR.forEach(([px, py, deg, size], fi) => {
        const grow = env.calm ? 1 : smoothn((now - born - fi * 0.18) / 2.2); if (grow <= 0) return; const len = u * 0.62 * size; let a = (deg * Math.PI) / 180, X = (px / 100) * w, Y = (py / 100) * h; const curl = (deg < -90 ? -1 : 1) * 0.022, N = 30
        for (let k = 0; k < N; k++) { const t = k / N; if (t > grow) break; const seg = len / N; a += curl + (env.calm ? 0 : Math.sin(now * 0.8 + fi * 1.3 + t * 2.4) * 0.0024 + push * t * 0.5); const nx = X + Math.cos(a) * seg, ny = Y + Math.sin(a) * seg; x.lineWidth = Math.max(1, (1 - t) * len * 0.011); x.strokeStyle = x.fillStyle; x.beginPath(); x.moveTo(X, Y); x.lineTo(nx, ny); x.stroke()
          const leaf = len * 0.34 * Math.sin(Math.min(1, t * 1.02 + 0.13) * Math.PI) ** 0.8 * smoothn((grow - t) * 5); if (leaf > 2 && k > 1) for (const side of [-1, 1]) { const b = a + side * (1.2 - t * 0.42); const c = Math.cos(b), d = Math.sin(b), ox = -d * side, oy = c * side, W = Math.min(leaf * 0.17, seg * 0.62); const tip = [nx + c * leaf - ox * leaf * 0.16, ny + d * leaf - oy * leaf * 0.16]
            x.beginPath(); x.moveTo(nx, ny); x.bezierCurveTo(nx + c * leaf * 0.18 + ox * W * 1.5, ny + d * leaf * 0.18 + oy * W * 1.5, nx + c * leaf * 0.72 + ox * W * 0.7, ny + d * leaf * 0.72 + oy * W * 0.7, tip[0], tip[1]); x.bezierCurveTo(nx + c * leaf * 0.7 - ox * W * 1.2, ny + d * leaf * 0.7 - oy * W * 1.2, nx + c * leaf * 0.2 - ox * W * 1.1, ny + d * leaf * 0.2 - oy * W * 1.1, nx, ny); x.fill() } X = nx; Y = ny }
      })
    })
    return { set() {}, stop() { s.stop(); p.stop() } }
  },

  /** Paper confetti, once, when something good happens. */
  confetti(host, tune, env) {
    let bits = [], was = false; const COLORS = String(tune.colors || '#ff5a3c,#ffd166,#5b8cff,#ffffff,#ff9ad5').split(',')
    const s = stage(host, env, (x, w, h, now, dt) => { x.clearRect(0, 0, w, h); bits = bits.filter((b) => b.y < h + 40); for (const b of bits) { b.vy += 620 * dt; b.vx *= Math.exp(-dt * 0.9); b.vy *= Math.exp(-dt * 1.1); b.x += b.vx * dt + Math.sin(now * 3 + b.s) * 0.8; b.y += b.vy * dt; b.a += b.va * dt; x.save(); x.translate(b.x, b.y); x.rotate(b.a); x.scale(1, Math.cos(now * 6 + b.s)); x.fillStyle = b.c; x.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); x.restore() } })
    return { set(v) { const go = !!v.go; if (go && !was && !env.calm) { const w = host.clientWidth, h = host.clientHeight; bits = Array.from({ length: 190 }, (_, i) => { const l = i % 2; const a = l ? -Math.PI * (0.55 + Math.random() * 0.22) : -Math.PI * (0.22 + Math.random() * 0.24), q = 700 + Math.random() * 900; return { x: l ? w : 0, y: h * 0.9, vx: Math.cos(a) * q, vy: Math.sin(a) * q, a: Math.random() * 6, va: (Math.random() - 0.5) * 12, w: 7 + Math.random() * 8, h: 10 + Math.random() * 12, s: Math.random() * 9, c: COLORS[i % COLORS.length] } }); s.go() } was = go }, stop() { s.stop() } }
  },

  /** A whisper of paper texture over flat colour. */
  grain(host, tune) { host.style.pointerEvents = 'none'; host.style.opacity = tune.amount || 0.16; host.style.mixBlendMode = 'overlay'; const c = document.createElement('canvas'); c.width = c.height = 180; const x = c.getContext('2d'); const d = x.createImageData(180, 180); for (let i = 0; i < d.data.length; i += 4) { const v = noise2.dot(i, 1, 3) * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255 } x.putImageData(d, 0, 0); host.style.backgroundImage = `url(${c.toDataURL()})`; return { set() {}, stop() {} } },

  /** Before and after, told by the screen itself. Press it to see the decision. */
  story(host, tune, env) {
    host.style.position ||= 'relative'; const root = mk('button', 'position:absolute;inset:0;border:0;padding:0;background:none;cursor:pointer;color:inherit;font:inherit;text-align:left', host); root.type = 'button'; let after = false, timer = 0; const E = 'cubic-bezier(.6,0,.15,1)'
    const scene = mk('span', 'position:absolute;inset:0;display:block', root); const pill = mk('span', `position:absolute;left:18px;bottom:16px;z-index:3;padding:7px 14px;border-radius:99px;background:#0c0d10;color:#fff;font:600 13px/1.3 var(--body)`, root); const parts = []
    const put = (css, a, b) => { const e = mk('span', `position:absolute;display:block;transition:all .9s ${E};${css}`, scene); parts.push([e, a, b]); return e }
    if (tune.scene === 'bank') {
      const phone = mk('span', 'position:absolute;left:50%;top:50%;height:86%;aspect-ratio:.56;translate:-50% -50%;border-radius:34px;background:#fff;box-shadow:0 40px 90px -30px rgb(0 20 70/.5);overflow:hidden', scene); const add = (css, a, b, text) => { const e = mk('span', `position:absolute;display:block;transition:all .9s ${E};${css}`, phone); if (text) e.textContent = text; parts.push([e, a, b]) }
      add('left:9%;top:7%;font:600 12px/1 var(--body);color:#6b7280', {}, {}, 'Balance'); add('left:9%;top:11%;font:700 clamp(18px,2.3vw,30px)/1 var(--body);color:#0b1220;letter-spacing:-.03em', {}, {}, '$2,480.00')
      for (let i = 0; i < 12; i++) { const c = i % 3, r = Math.floor(i / 3); add(`left:${9 + c * 29}%;width:24%;aspect-ratio:1;border-radius:14px;background:${['#dbe7ff', '#ffe1d6', '#d9f5e5', '#efe3ff'][(i * 5) % 4]}`, { top: 24 + r * 17 + '%', opacity: 1, scale: 1 }, { top: '58%', opacity: 0, scale: 0.3 }) }
      add('left:9%;right:9%;border-radius:20px;background:#1447ff;color:#fff;display:grid;place-items:center;font:650 clamp(14px,1.5vw,20px)/1 var(--body)', { top: '75%', height: '6%', opacity: 0, scale: 0.6 }, { top: '66%', height: '15%', opacity: 1, scale: 1 }, 'Send money'); add('left:9%;font:500 12px/1 var(--body);color:#6b7280', { top: '93%', opacity: 1 }, { top: '87%', opacity: 1 }, 'More')
      for (let i = 0; i < 3; i++) add(`left:9%;right:9%;height:9%;border-radius:14px;background:#f1f3f7`, { top: '60%', opacity: 0 }, { top: 26 + i * 12 + '%', opacity: 1 })
    } else if (tune.scene === 'clinic') {
      const sheet = mk('span', 'position:absolute;left:50%;top:50%;width:min(58%,430px);height:84%;translate:-50% -50%;border-radius:22px;background:#fff;box-shadow:0 40px 90px -30px rgb(60 20 10/.45);overflow:hidden', scene); const add = (css, a, b) => { const e = mk('span', `position:absolute;display:block;transition:all .9s ${E};${css}`, sheet); parts.push([e, a, b]) }
      for (let i = 0; i < 31; i++) { const keep = i % 5 === 0 && i < 31; const k = i / 5; add(`left:8%;border-radius:8px;background:${keep ? '#ffd9cc' : '#eceef2'};transition-delay:${i * 12}ms`, { top: 5 + i * 2.9 + '%', height: '1.9%', width: i % 3 ? '84%' : '52%', opacity: 1 }, keep ? { top: 6 + k * 11.200 + '%', height: '8%', width: '84%', opacity: 1 } : { top: 5 + i * 2.9 + '%', height: '1.9%', width: '0%', opacity: 0 }) }
      add('left:8%;width:84%;height:9.500%;border-radius:12px;background:#ff5a2c', { top: '104%', opacity: 0 }, { top: '85%', opacity: 1 })
    } else for (let i = 0; i < 40; i++) { const c = i % 8, r = Math.floor(i / 8), g = i % 3; const h = 208 + noise2.dot(i, 1, 4) * 34, l = 34 + noise2.dot(i, 2, 4) * 44; put(`border-radius:14px;transition-delay:${(c + r) * 26}ms`, { left: 8 + c * 10.700 + '%', top: 10 + r * 16.500 + '%', width: '8.800%', height: '13%', background: `hsl(${h} ${62 + noise2.dot(i, 3, 4) * 34}% ${l}%)` }, { left: 12 + g * 26.500 + '%', top: '22%', width: '23%', height: '56%', background: ['hsl(222 88% 30%)', 'hsl(221 100% 55%)', 'hsl(214 100% 88%)'][g] }) }
    const show = () => { pill.textContent = after ? tune.after || 'After' : tune.before || 'Before'; root.setAttribute('aria-pressed', after); for (const [e, a, b] of parts) Object.assign(e.style, after ? b : a) }
    root.setAttribute('aria-label', `${tune.before || 'Before'} and ${tune.after || 'after'}`); root.onclick = (e) => { if (env.edit()) return; e.stopPropagation(); clearInterval(timer); after = !after; show() }; after = !!env.calm; show(); if (!env.calm) timer = setInterval(() => { after = !after; show() }, 3400)
    return { set() {}, stop() { clearInterval(timer) } }
  },

  /** A spinning badge with words around it. */
  star(host, tune, env) {
    const words = (String(tune.words || 'made by hand').trim() + '\u00a0\u00a0\u00a0').repeat(Number(tune.times) || 2); const svg = svgEl('svg', { viewBox: '-100 -100 200 200', style: 'display:block;width:100%;height:100%;overflow:visible' }, host); const n = Number(tune.points) || 16; let d = ''; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU, r = i % 2 ? 86 : 100; d += `${i ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}` }
    svgEl('path', { d: d + 'Z', fill: `var(--${tune.color || 'accent'})`, 'stroke-linejoin': 'round' }, svg); const g = svgEl('g', {}, svg); const id = 'c' + Math.random().toString(36).slice(2); svgEl('path', { id, d: 'M-62 0a62 62 0 1 1 124 0a62 62 0 1 1-124 0', fill: 'none' }, g); const t = svgEl('text', { style: `font:700 15.500px var(--body);fill:var(--${tune.ink || 'onAccent'});letter-spacing:.02em` }, g); const tp = svgEl('textPath', { href: '#' + id, textLength: 384 }, t); tp.textContent = words
    svgEl('text', { 'text-anchor': 'middle', y: 15, style: `font:400 44px var(--head);fill:var(--${tune.ink || 'onAccent'})` }, svg).textContent = tune.middle || ''; if (!env.calm) g.animate([{ rotate: '0deg' }, { rotate: '360deg' }], { duration: 22000, iterations: Infinity }); return { set() {}, stop() {} }
  },
}

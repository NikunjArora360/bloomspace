// Runs inside every site: the sealed preview, the published copy and the exported files.
// It draws the page, runs its rules, and in edit mode lets you pick things up.

const BOOT = window.__BLOOM__ || {}
const STATIC = BOOT.static || null
const site = document.getElementById('site')
const S = { mode: 'preview', page: '', logic: {}, pages: [], vars: {}, open: {}, data: {}, rev: 0, selected: '', compiled: new Map(), editing: null, late: null, sent: 0, pics: {}, art: new Map(), quiet: false, once: false }
const waiting = new Map()
// Browsers slow timers right down in hidden frames, and the tester lives in one. Messages aren't slowed.
const turn = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r() }; c.port2.postMessage(0) })
const pause = async (ms) => { const end = performance.now() + ms; do await turn(); while (performance.now() < end) }
const errors = []

const post = (t, d) => { if (!STATIC) parent.postMessage({ bloom: BOOT.token, t, ...d }, '*') }
const at = (id) => site.querySelector('[data-n="' + id + '"]')
const L = (el) => S.logic[el.dataset.n] || {}
const fail = (m) => { errors.push(String(m)); post('error', { say: String(m).slice(0, 300) }) }
addEventListener('error', (e) => fail(e.message))

const compile = (kind, src) => {
  const k = kind + src
  if (!S.compiled.has(k)) S.compiled.set(k, kind === 't' ? parseTemplate(src) : parseExpr(src))
  return S.compiled.get(k)
}
const scope = (item) => ({ vars: S.vars, item, rows: (id) => S.data[id] || [] })
const ask = (src, item) => { try { return evalExpr(compile('e', src), scope(item)) } catch (e) { fail(e.message); return '' } }
const say = (src, item) => { try { return runTemplate(compile('t', src), scope(item)) } catch (e) { fail(e.message); return '' } }

// ---------- drawing ----------
function draw(m) {
  const y = m.fresh || (S.shown && S.shown !== S.page) ? 0 : scrollY; S.shown = S.page
  S.logic = m.logic; S.pages = m.pages; S.rev = m.rev || 0; S.data = m.data || S.data
  S.vars = { ...m.vars, ...(m.keep ? S.vars : {}) }
  S.compiled.clear()
  if (m.css !== undefined) { const c = document.getElementById('css'); if (c && c.textContent !== m.css) c.textContent = m.css }
  if (m.fonts !== undefined) { const c = document.getElementById('fonts'); if (c) c.textContent = m.fonts }
  for (const k in m.pics || {}) S.pics[k] = picture(m.pics[k])
  const first = !S.once || m.fresh; S.once = true
  for (const a of S.art.values()) a.root.remove()
  site.innerHTML = m.html
  for (const i of site.querySelectorAll('img[data-src]')) if (S.pics[i.dataset.src]) i.src = S.pics[i.dataset.src]
  for (const el of site.querySelectorAll('[data-n]')) if (L(el).repeat) el._tpl = el.innerHTML
  if (!S.pages.some((p) => p.id === S.page)) S.page = S.pages[0].id
  document.documentElement.classList.toggle('calm', calm())
  update(); marquees(); showPage(S.page, true); mountArt(); scrollTo({ top: y, behavior: 'instant' }); entrances(!first)
  paint()
}

// ---------- artwork ----------
// Each picture becomes one address in memory, so redrawing never flickers.
function picture(data) { const [head, body] = data.split(','); const raw = atob(body); const b = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i); return URL.createObjectURL(new Blob([b], { type: head.slice(5, head.indexOf(';')) })) }
const calm = () => S.mode === 'edit' || S.quiet || matchMedia('(prefers-reduced-motion: reduce)').matches
/** A piece that hasn't changed is carried over to the new page, still running. */
function mountArt() {
  const now = new Set()
  for (const el of site.querySelectorAll('[data-art]')) {
    const id = el.dataset.n, sig = el.dataset.art + el.dataset.tune + calm() + document.getElementById('css').textContent.length; if (now.has(id)) continue; now.add(id)
    const old = S.art.get(id); if (old && old.sig === sig) { el.append(old.root); continue }
    if (old) { old.it.stop(); old.root.remove() }
    const make = ART[el.dataset.art]; if (!make) continue; const root = document.createElement('div'); root.style.cssText = getComputedStyle(el).height === '0px' || el.dataset.fill !== undefined || el.dataset.art !== 'seats' ? 'position:absolute;inset:0' : 'position:relative'; if (getComputedStyle(el).position === 'static') el.style.position = 'relative'; el.append(root)
    const env = { calm: calm(), edit: () => S.mode === 'edit', pic: (k) => S.pics[k] || '', ink: (k) => (/^#/.test(k) ? k : getComputedStyle(document.documentElement).getPropertyValue('--' + k).trim()), value: () => S.vars[L(el).bind], bind: (v) => { const l = S.logic[id] || {}; if (l.bind) { S.vars[l.bind] = v; update() } } }
    try { S.art.set(id, { sig, root, it: make(root, JSON.parse(el.dataset.tune || '{}'), env), last: '' }) } catch (e) { fail(e.message) }
  }
  for (const [id, a] of S.art) if (!now.has(id)) { a.it.stop(); S.art.delete(id) }
  tellArt()
}
function tellArt() { for (const [id, a] of S.art) { const l = S.logic[id] || {}; const v = {}; for (const k in l.watch || {}) v[k] = ask(l.watch[k], null); if (l.bind) v[l.bind] = S.vars[l.bind]; const j = JSON.stringify(v); if (j !== a.last && j !== '{}') { a.last = j; a.it.set(v) } } }

// ---------- motion ----------
let eye = null
function entrances(seen) {
  if (eye) eye.disconnect(); if (calm()) return
  eye = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); eye.unobserve(e.target) } }, { threshold: 0.12, rootMargin: '0px 0px -5% 0px' })
  for (const el of site.querySelectorAll('[data-motion=rise],[data-motion=words]')) {
    if (el.dataset.motion === 'words' && !el.querySelector('.wd') && L(el).tpl === undefined) { const w = el.textContent.split(/\s+/).filter(Boolean); el.setAttribute('aria-label', el.textContent); el.textContent = ''; w.forEach((t, i) => { const o = document.createElement('span'), n = document.createElement('span'); o.className = 'wd'; o.style.setProperty('--i', i); n.textContent = t; o.append(n); el.append(o, i < w.length - 1 ? ' ' : '') }) }
    if (seen) el.classList.add('in'); else eye.observe(el)
  }
}
function marquees() { if (S.mode === 'edit') return; for (const el of site.querySelectorAll('[data-motion=marquee]')) { if (el.querySelector('.mq')) continue; const inner = el.innerHTML; el.innerHTML = ''; for (let i = 0; i < 4; i++) { const m = document.createElement('span'); m.className = 'mq'; m.innerHTML = inner; if (i) { m.setAttribute('aria-hidden', 'true'); for (const f of m.querySelectorAll('a,button')) f.tabIndex = -1 } el.append(m) } } }
// Drift follows the cursor a little. Loose things can be picked up and thrown.
let pull = null; const gaze = { x: 0, y: 0, tx: 0, ty: 0, id: 0 }
function look() { gaze.id = 0; gaze.x += (gaze.tx - gaze.x) * 0.07; gaze.y += (gaze.ty - gaze.y) * 0.07; site.querySelectorAll('[data-motion=drift]').forEach((el, i) => { const k = 14 + (i % 4) * 11; el.style.translate = `${(-gaze.x * k).toFixed(1)}px ${(-gaze.y * k).toFixed(1)}px` }); if (Math.abs(gaze.tx - gaze.x) + Math.abs(gaze.ty - gaze.y) > 0.004) gaze.id = requestAnimationFrame(look) }
addEventListener('pointermove', (e) => { if (calm()) return; gaze.tx = e.clientX / innerWidth - 0.5; gaze.ty = e.clientY / innerHeight - 0.5; if (!gaze.id && site.querySelector('[data-motion=drift]')) gaze.id = requestAnimationFrame(look)
  if (pull) { const dx = e.clientX - pull.x, dy = e.clientY - pull.y; if (Math.hypot(dx, dy) > 4) pull.far = true; pull.vx = e.clientX - pull.lx; pull.vy = e.clientY - pull.ly; pull.lx = e.clientX; pull.ly = e.clientY; pull.el._at = [pull.ox + dx, pull.oy + dy]; pull.el.style.translate = `${pull.ox + dx}px ${pull.oy + dy}px` } }, { passive: true })
site.addEventListener('pointerdown', (e) => { const el = e.target.closest('[data-motion=loose]'); if (!el || calm() || e.button) return; const [ox, oy] = el._at || [0, 0]; pull = { el, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, ox, oy, vx: 0, vy: 0, far: false }; S.top = (S.top || 10) + 1; el.style.zIndex = Math.min(19, S.top) })
addEventListener('pointerup', () => { if (!pull) return; const q = pull; pull = null; if (!q.far) return; S.dropped = performance.now(); let [x, y] = q.el._at; let vx = q.vx, vy = q.vy; const slide = () => { if (pull && pull.el === q.el) return; vx *= 0.92; vy *= 0.92; x += vx; y += vy; q.el._at = [x, y]; q.el.style.translate = `${x}px ${y}px`; if (Math.abs(vx) + Math.abs(vy) > 0.3) requestAnimationFrame(slide) }; slide() })
site.addEventListener('dragstart', (e) => e.preventDefault())

function fill(el, item) {
  const l = L(el); const editing = S.mode === 'edit'
  let show = true
  if (el.dataset.hidden !== undefined) { show = editing; if (editing) el.style.opacity = '.3' }
  if (show && l.when) show = !!ask(l.when, item)
  if (S.open[el.dataset.n] !== undefined) show = S.open[el.dataset.n]
  el.hidden = !show
  if (!show) return
  if (l.tpl !== undefined && el !== S.editing) { const t = say(l.tpl, item); if (el.textContent !== t) el.textContent = t }
  // A button that chooses something shows when it is the one chosen.
  if (l.action && l.action.length === 1 && l.action[0].do === 'set') el.setAttribute('aria-pressed', ask(l.action[0].value, item) === S.vars[l.action[0].name])
  if (l.bind) { const c = el.querySelector('input,select,textarea'); if (c && document.activeElement !== c && S.vars[l.bind] !== undefined) c.value = S.vars[l.bind] }
  if (l.repeat && el._tpl !== undefined) {
    let rows = S.data[l.repeat.from] || []
    if (l.repeat.where) rows = rows.filter((r) => ask(l.repeat.where, r))
    if (l.repeat.newest) rows = [...rows].reverse()
    rows = rows.slice(0, l.repeat.limit || 100)
    el.innerHTML = rows.map(() => el._tpl).join('') || (editing ? el._tpl : '')
    const per = el.children.length / Math.max(1, rows.length || 1)
    ;[...el.children].forEach((c, i) => fill(c, rows[Math.floor(i / per)] || {}))
    return
  }
  for (const c of el.children) if (c.dataset.n) fill(c, item)
}
function update() { for (const r of site.querySelectorAll('[data-t="page"]')) fill(r, null); if (S.art.size) tellArt() }

function showPage(id, quiet) {
  if (!S.pages.some((p) => p.id === id)) return false
  S.page = id
  for (const m of site.querySelectorAll('[data-page]')) m.hidden = m.dataset.page !== id
  for (const a of site.querySelectorAll('a[href="#/' + id + '"]')) a.setAttribute('aria-current', 'page')
  for (const a of site.querySelectorAll('a[aria-current]')) if (a.getAttribute('href') !== '#/' + id) a.removeAttribute('aria-current')
  if (!quiet) { for (const el of site.querySelectorAll('[data-page="' + id + '"] .in')) el.classList.remove('in'); entrances(false); scrollTo({ top: 0, behavior: 'instant' }); post('page', { page: id }); if (STATIC) { const at = S.pages.findIndex((p) => p.id === id); document.title = at && STATIC.name ? S.pages[at].title + ', ' + STATIC.name : STATIC.name || S.pages[at].title } }
  return true
}

// ---------- rules ----------
function run(actions, form) {
  for (const a of actions || []) {
    if (a.do === 'navigate') showPage(a.page)
    else if (a.do === 'scroll') { const el = at(a.node); if (el) { S.moved = true; scrollTo({ top: el.getBoundingClientRect().top + scrollY, behavior: 'smooth' }) } }
    else if (a.do === 'toggle') { const el = at(a.node); if (el) { S.open[a.node] = el.hidden; update() } }
    else if (a.do === 'set') { S.vars[a.name] = ask(a.value, null); update() }
    else if (a.do === 'submit' && form) send(form, a)
  }
}

const note = (form, cls, text) => {
  let n = form.querySelector('.' + cls)
  if (!n) { n = document.createElement('p'); n.className = cls; n.setAttribute('role', cls === 'err' ? 'alert' : 'status'); form.append(n) }
  n.textContent = text; return n
}
const clear = (form) => form.querySelectorAll('.err,.ok').forEach((n) => n.remove())

const called = (l) => (l.label || l.field).replace(/[?:!.\s]+$/, '')
function send(form, action) {
  clear(form)
  if (form._busy) return
  const values = {}
  for (const f of form.querySelectorAll('[data-t="input"]')) {
    const l = L(f); if (!l.field) continue
    const c = f.querySelector('input,select,textarea'); const v = c.value.trim()
    if (l.required && !v) { note(form, 'err', called(l) + ' is missing.'); c.focus(); return }
    if (c.type === 'number' && c.validity.badInput) { note(form, 'err', called(l) + ' should be a number.'); c.focus(); return }
    values[l.field] = v
  }
  form._busy = true
  store(action.collection, values).then((r) => {
    form._busy = false
    if (!r.ok) { note(form, 'err', r.say || 'That did not save. Try again.'); return }
    form.reset(); if (r.data) S.data = r.data; S.vars.sent = action.collection
    update(); note(form, 'ok', action.message)
  })
}

function store(table, values) {
  if (STATIC) return Promise.resolve(keepLocal(table, values))
  return new Promise((done) => {
    const req = 'r' + ++S.sent
    const t = setTimeout(() => { waiting.delete(req); done({ ok: false, say: 'No answer. Try again.' }) }, 6000)
    waiting.set(req, (r) => { clearTimeout(t); done(r) })
    post('submit', { req, table, values })
  })
}
// Exported files have no server yet, so answers stay in the visitor's own browser.
function keepLocal(table, values) {
  const t = STATIC.tables.find((x) => x.id === table); if (!t) return { ok: false }
  const clean = {}
  for (const f of t.fields) { const v = String(values[f.key] ?? '').slice(0, 2000); if (!v && f.required) return { ok: false, say: f.label + ' is missing.' }; if (v) clean[f.key] = f.kind === 'number' ? Number(v) : v }
  try { const k = 'bloom:' + table; const all = JSON.parse(localStorage.getItem(k) || '[]'); all.push(clean); localStorage.setItem(k, JSON.stringify(all.slice(-500))) } catch { return { ok: false, say: 'This browser will not save it.' } }
  return { ok: true, data: localData() }
}
function localData() {
  const d = {}
  for (const t of STATIC.tables) { if (t.access === 'private') continue; let mine = []; try { mine = JSON.parse(localStorage.getItem('bloom:' + t.id) || '[]') } catch { /* empty */ } d[t.id] = [...t.seed, ...mine] }
  return d
}

// ---------- using the site ----------
site.addEventListener('submit', (e) => { e.preventDefault(); if (S.mode !== 'edit') run(L(e.target).action, e.target) })
site.addEventListener('input', (e) => { const f = e.target.closest('[data-t="input"]'); const l = f && L(f); if (l && l.bind) { S.vars[l.bind] = e.target.type === 'number' ? Number(e.target.value) || 0 : e.target.value; update() } })
site.addEventListener('click', (e) => {
  const el = e.target.closest('[data-n]'); if (!el) return
  if (S.mode === 'edit') { e.preventDefault(); return }
  if (S.dropped && performance.now() - S.dropped < 60) { e.preventDefault(); return }
  const hit = e.target.closest('button[data-n],a[data-n]') || (() => { let x = el; while (x && !(L(x).action && x.dataset.t !== 'form')) x = x.parentElement && x.parentElement.closest('[data-n]'); return x })()
  if (!hit) return
  const l = L(hit); const href = hit.getAttribute('href') || ''
  if (href.startsWith('#')) { e.preventDefault(); if (href.startsWith('#/')) showPage(href.slice(2)) }
  else if (href && !STATIC) { e.preventDefault(); post('open', { url: href }) }
  if (l.action) run(l.action, hit.closest('form'))
})

// ---------- edit mode ----------
const overlay = document.createElement('div'); overlay.style.cssText = 'position:absolute;inset:0;height:0;z-index:99999;pointer-events:none'
const mkBox = (css) => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;display:none;' + css; overlay.append(d); return d }
const hoverBox = mkBox('outline:1px dashed #06f'); const selBox = mkBox('outline:2px solid #06f'); const dropBox = mkBox('background:#06f')
const tag = document.createElement('span'); tag.style.cssText = 'position:absolute;left:-2px;top:-20px;background:#06f;color:#fff;font:600 11px/18px system-ui;padding:0 6px;white-space:nowrap'; selBox.append(tag)
document.body.append(overlay)
let hover = null; let drag = null

const place = (box, el) => { if (!el || el.hidden || !el.isConnected) { box.style.display = 'none'; return } const r = el.getBoundingClientRect(); box.style.display = r.width ? 'block' : 'none'; box.style.left = r.left + scrollX + 'px'; box.style.top = r.top + scrollY + 'px'; box.style.width = r.width + 'px'; box.style.height = r.height + 'px' }
function paint() {
  const on = S.mode === 'edit'; overlay.style.display = on ? '' : 'none'; if (!on) return
  place(selBox, S.selected ? at(S.selected) : null); place(hoverBox, hover && hover.dataset.n !== S.selected && !drag ? hover : null)
}
let sizing = 0
addEventListener('resize', () => { paint(); if (STATIC) return; clearTimeout(sizing); sizing = setTimeout(() => { if (S.rev) post('measured', { snap: measure() }) }, 120) })
const pickable = (t) => { const el = t && t.closest && t.closest('[data-n]'); return el && el.dataset.t !== 'page' ? el : null }

document.addEventListener('pointermove', (e) => {
  if (S.mode !== 'edit' || S.editing) return
  if (drag && !drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) { drag.on = true; document.body.style.userSelect = 'none'; document.body.style.cursor = 'grabbing'; drag.el.style.opacity = '.4' }
  if (drag && drag.on && drag.el.dataset.free !== undefined) { drag.el.style.opacity = ''; drag.el.style.translate = `${e.clientX - drag.x}px ${e.clientY - drag.y}px` }
  else if (drag && drag.on) { drag.drop = findDrop(e.clientX, e.clientY, drag.el); if (e.clientY < 40) scrollBy(0, -14); else if (e.clientY > innerHeight - 40) scrollBy(0, 14) } else hover = pickable(e.target)
  paint()
})
document.addEventListener('pointerdown', (e) => {
  if (S.mode !== 'edit' || e.button) return
  if (S.editing) { if (!S.editing.contains(e.target)) S.editing.blur(); return }
  const el = pickable(e.target); if (!el) { S.selected = ''; post('select', { id: null }); paint(); return }
  if (e.target.closest('input,select,textarea')) e.preventDefault()
  const cur = S.selected && at(S.selected); drag = { el: cur && cur.contains(el) && cur !== el ? cur : el, tap: el, x: e.clientX, y: e.clientY, on: false, drop: null }
})
document.addEventListener('pointerup', () => {
  if (!drag) return
  const d = drag; drag = null; dropBox.style.display = 'none'; document.body.style.userSelect = ''; document.body.style.cursor = ''; d.el.style.opacity = ''
  if (d.on && d.el.dataset.free !== undefined) { const r = d.el.getBoundingClientRect(), o = (d.el.offsetParent || site).getBoundingClientRect(); d.el.style.translate = ''; const pc = (v, of) => Math.max(-140, Math.min(140, (v / of) * 100)).toFixed(1) + '%'; const cs = getComputedStyle(d.el), spin = cs.rotate !== 'none'; const cx = r.left + r.width / 2 - d.el.offsetWidth / 2, cy = r.top + r.height / 2 - d.el.offsetHeight / 2; post('place', { id: d.el.dataset.n, x: pc((spin ? cx : r.left) - o.left, o.width), y: pc((spin ? cy : r.top) - o.top, o.height) }) }
  else if (d.on) { if (d.drop) post('move', { id: d.el.dataset.n, parent: d.drop.parent, index: d.drop.index }) }
  else { S.selected = d.tap.dataset.n; post('select', { id: S.selected }) }
  paint()
})

function findDrop(x, y, el) {
  dropBox.style.display = 'none'
  const isSection = el.dataset.t === 'section'
  let box = document.elementsFromPoint(x, y).map((n) => n.closest('[data-n]')).find((n) => n && !el.contains(n))
  while (box && !(box.dataset.c !== undefined && (isSection ? box.dataset.t === 'page' : box.dataset.t !== 'page') && !L(box).repeat && !(el.dataset.t === 'form' && box.closest('form')))) box = box.parentElement && box.parentElement.closest('[data-n]')
  if (!box || el.contains(box)) return null
  const all = [...box.children].filter((c) => c.dataset.n); const kids = all.filter((c) => c !== el && !c.hidden)
  const rects = kids.map((c) => c.getBoundingClientRect())
  const across = rects.length > 1 && Math.abs(rects[0].top - rects[1].top) < rects[0].height / 2 && rects[0].left !== rects[1].left
  let i = rects.findIndex((r) => (across ? y < r.bottom && x < r.left + r.width / 2 : y < r.top + r.height / 2)); if (i < 0) i = kids.length
  const r = rects[i] || rects[rects.length - 1]; const b = box.getBoundingClientRect(); const end = !rects[i]
  const p = r ? (across ? [end ? r.right + 3 : r.left - 5, r.top, 3, r.height] : [r.left, end ? r.bottom + 3 : r.top - 5, r.width, 3]) : [b.left + 4, b.top + 4, b.width - 8, 3]
  Object.assign(dropBox.style, { display: 'block', left: p[0] + scrollX + 'px', top: p[1] + scrollY + 'px', width: p[2] + 'px', height: p[3] + 'px' })
  // Index counted without the dragged part, hidden neighbours included.
  const rest = all.filter((c) => c !== el); return { parent: box.dataset.n, index: kids[i] ? rest.indexOf(kids[i]) : rest.length }
}

document.addEventListener('dblclick', (e) => {
  if (S.mode !== 'edit') return
  const el = pickable(e.target); if (!el || !['heading', 'text', 'button', 'link'].includes(el.dataset.t)) return
  if (L(el).tpl !== undefined) { post('calculated', { id: el.dataset.n }); return }
  const was = el.textContent; S.editing = el; el.contentEditable = 'plaintext-only'; el.focus(); getSelection().selectAllChildren(el); hoverBox.style.display = 'none'
  const done = (save) => {
    if (S.editing !== el) return
    S.editing = null; el.contentEditable = 'false'; el.removeEventListener('blur', blur); el.removeEventListener('keydown', key)
    const now = el.textContent.replace(/\s+/g, ' ').trim(); if (save && now !== was) post('text', { id: el.dataset.n, text: now }); else el.textContent = was
    if (S.late) { const m = S.late; S.late = null; receive(m) }
    paint()
  }
  const blur = () => done(true)
  const key = (k) => { k.stopPropagation(); if (k.key === 'Enter') { k.preventDefault(); done(true) } if (k.key === 'Escape') done(false) }
  el.addEventListener('blur', blur); el.addEventListener('keydown', key)
})
document.addEventListener('keydown', (e) => {
  if (S.mode !== 'edit' || S.editing) return
  const mod = e.ctrlKey || e.metaKey; const k = e.key.toLowerCase()
  const cmd = mod && k === 'z' ? (e.shiftKey ? 'redo' : 'undo') : mod && k === 'y' ? 'redo' : mod && k === 'd' ? 'copy' : k === 'delete' || k === 'backspace' ? 'delete' : k === 'escape' ? 'up' : k === 'arrowup' || k === 'arrowleft' ? 'earlier' : k === 'arrowdown' || k === 'arrowright' ? 'later' : ''
  if (cmd) { e.preventDefault(); post('key', { cmd }) }
})

// ---------- measuring, for the design critic ----------
const channels = (c) => { const f = /color\(srgb ([^)]+)\)/.exec(c); if (f) { const v = f[1].split(/[ /]+/).filter(Boolean).map(Number); return [v[0] * 255, v[1] * 255, v[2] * 255, v[3] ?? 1] } const m = /rgba?\(([^)]+)\)/.exec(c); return m ? m[1].split(/[ ,/]+/).filter(Boolean).map(Number) : [0, 0, 0, 1] }
function behind(el) {
  for (let x = el; x && x.nodeType === 1; x = x.parentElement) {
    if (x.tagName === 'IMG') return null; const cs = getComputedStyle(x); const c = channels(cs.backgroundColor); if ((c[3] ?? 1) > 0.5) return c.slice(0, 3)
    const g = cs.backgroundImage.match(/rgba?\([^)]+\)/g); if (g && cs.backgroundImage.startsWith('linear')) { const q = g.map(channels); return [0, 1, 2].map((i) => q.reduce((a, b) => a + b[i], 0) / q.length) }
    // Artwork says what colour it mostly is. A photo behind words can't be judged, so it isn't.
    const back = x !== el && x.dataset.n && [...x.children].find((k) => k.dataset.fill !== undefined && !k.contains(el)); if (back) { let t = ''; try { t = JSON.parse(back.dataset.tune || '{}').tone || '' } catch { /* no tone */ } if (!t) { if (back.dataset.art === 'grain') continue; return null } const v = /^#/.test(t) ? t : getComputedStyle(document.documentElement).getPropertyValue('--' + t).trim(); return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)) }
  }
  return [255, 255, 255]
}
function measure() {
  const nodes = []; const done = new Set(); document.documentElement.classList.add('still')
  for (const el of site.querySelectorAll('[data-n]')) {
    const id = el.dataset.n; if (done.has(id) || el.dataset.t === 'page' || el.dataset.hidden !== undefined || !el.getClientRects().length || getComputedStyle(el).position === 'fixed') continue
    done.add(id); const r = el.getBoundingClientRect(); const c = getComputedStyle(el); const worded = ['heading', 'text', 'button', 'link'].includes(el.dataset.t); const fs = parseFloat(c.fontSize); const lh = parseFloat(c.lineHeight) || fs * 1.3
    const inner = r.height - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom)
    let op = 1; for (let x = el; x && x !== site; x = x.parentElement) op *= Number(getComputedStyle(x).opacity)
    nodes.push({ id, x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height, fs, lh, fw: Number(c.fontWeight) || 400, ls: parseFloat(c.letterSpacing) || 0, align: c.textAlign, font: c.fontFamily.split(',')[0], color: channels(c.color), bg: behind(el), chars: worded ? el.textContent.trim().length : 0, lines: worded ? Math.max(1, Math.round(inner / lh)) : 0, tap: el.dataset.t === 'button' || (el.dataset.t === 'link' && el.classList.contains('btn')), free: el.dataset.free !== undefined || el.dataset.fill !== undefined || el.dataset.t === 'art', cut: worded && c.overflow !== 'visible' && el.dataset.motion !== 'marquee' && el.scrollWidth > el.clientWidth + 2, opacity: op })
  }
  document.documentElement.classList.remove('still')
  return { rev: S.rev, page: S.page, width: document.documentElement.clientWidth, height: site.scrollHeight, docWidth: document.documentElement.scrollWidth, nodes }
}

// ---------- the Test button: really uses the site ----------
const print = () => S.page + JSON.stringify(S.vars) + JSON.stringify(S.open) + site.innerText + scrollY
const tryValue = (el) => { const c = el.querySelector('input,select,textarea'); if (c.tagName === 'SELECT') return c.options[1] ? c.options[1].value : ''; return { email: 'test@example.com', number: '2', date: '2030-01-15', time: '19:30' }[c.type] || 'Test' }
async function selfTest() {
  const out = []; const add = (ok, what, id) => out.push({ ok, say: what, id: id || null })
  const reset = (p) => { S.open = {}; S.vars = { ...S.start }; update(); showPage(p, true) }
  S.start = { ...S.vars }
  for (const p of S.pages) {
    errors.length = 0; reset(p.id); await pause(20)
    const main = site.querySelector('[data-page="' + p.id + '"]'); add(main.innerText.trim().length > 0, main.innerText.trim() ? p.title + ' opens.' : p.title + ' is empty.')
    add(document.documentElement.scrollWidth <= innerWidth + 2, p.title + (document.documentElement.scrollWidth <= innerWidth + 2 ? ' fits a ' : ' is wider than a ') + innerWidth + 'px screen.')
    const where = p === S.pages[0] ? site : main // the shared top and bottom are tested once
    const ids = [...new Set([...where.querySelectorAll('button[data-n],a[data-n]')].filter((b) => b.offsetParent && !(b.type === 'submit' && b.closest('form'))).map((b) => b.dataset.n))]
    for (const id of ids) {
      reset(p.id); const b = at(id); if (!b || !b.offsetParent) continue
      const href = b.getAttribute('href') || ''; const name = '"' + b.textContent.trim().slice(0, 40) + '"'
      if (/^(https?:|mailto:|tel:)/.test(href)) { add(true, name + ' has a real address.', id); continue }
      const before = print(); S.moved = false; b.click(); await pause(15)
      const l = L(b); const same = href === '#/' + p.id || (l.action || []).some((a) => a.do === 'set')
      const ok = S.moved || same || print() !== before; add(ok, name + (ok ? ' works.' : ' does nothing.'), id)
    }
    reset(p.id)
    for (const f of [...main.querySelectorAll('form[data-n]')].filter((x) => x.offsetParent)) {
      const fields = [...f.querySelectorAll('[data-t="input"]')]; const name = S.names[f.dataset.n] || 'The form'
      if (fields.some((x) => L(x).required)) { f.requestSubmit(); await pause(20); add(!!f.querySelector('.err'), name + (f.querySelector('.err') ? ' stops empty answers.' : ' accepts empty answers.'), f.dataset.n) }
      for (const x of fields) { const c = x.querySelector('input,select,textarea'); c.value = tryValue(x); c.dispatchEvent(new Event('input', { bubbles: true })) }
      f.requestSubmit(); for (let i = 0; i < 40 && !f.querySelector('.ok,.err'); i++) await pause(50)
      const ok = !!f.querySelector('.ok'); add(ok, name + (ok ? ' saves an answer and says so.' : ' did not save: ' + ((f.querySelector('.err') || {}).textContent || 'no reply.')), f.dataset.n)
    }
    add(!errors.length, errors.length ? p.title + ' had an error: ' + errors[0] : p.title + ' ran with no errors.')
  }
  return out
}

// ---------- talking to the builder ----------
function receive(m) {
  if (S.editing && m.t === 'draw') { S.late = m; return }
  if (m.t === 'draw') {
    S.mode = m.mode; S.quiet = !!m.quiet; S.names = m.names || {}; if (m.fresh) { S.open = {}; S.vars = {} }
    if (m.page) S.page = m.page
    draw({ ...m, keep: !m.fresh })
    pause(5).then(() => post('drawn', { snap: measure() }))
  }
  if (m.t === 'data') { S.data = m.data; update(); paint() }
  if (m.t === 'select') { S.selected = m.id || ''; tag.textContent = m.name || ''; const el = S.selected && at(S.selected); if (el && m.reveal) { const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) scrollTo({ top: r.top + scrollY - innerHeight / 3 }) } paint() }
  if (m.t === 'saved') { const f = waiting.get(m.req); if (f) { waiting.delete(m.req); f(m) } }
  if (m.t === 'test') selfTest().then((results) => post('tested', { results }), (e) => post('tested', { results: [{ ok: false, say: 'The test itself broke: ' + e.message, id: null }] }))
}
if (STATIC) {
  S.data = localData(); S.mode = 'live'; for (const k in STATIC.pics || {}) S.pics[k] = picture(STATIC.pics[k]); S.page = location.hash.slice(2) || ''
  draw({ ...STATIC, pics: {}, data: S.data }); if (S.page) showPage(S.page)
} else {
  addEventListener('message', (e) => { if (e.source === parent && e.data && e.data.bloom === BOOT.token) receive(e.data) })
  post('ready', {})
}

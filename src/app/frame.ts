import { fontCss, fontsOf, loadFonts } from '../core/fonts'
import { picturesOf, render, shell, type AssetMap } from '../core/render'
import type { Snapshot } from '../core/critic'
import type { Row } from '../core/data'
import type { Site } from '../core/schema'
import { uid } from '../core/schema'

export type Rows = Record<string, Row['values'][]>
export interface Check { ok: boolean; say: string; id: string | null }
export type FrameEvent =
  | { t: 'select'; id: string | null } | { t: 'text'; id: string; text: string } | { t: 'move'; id: string; parent: string; index: number } | { t: 'place'; id: string; x: string; y: string } | { t: 'key'; cmd: string }
  | { t: 'page'; page: string } | { t: 'open'; url: string } | { t: 'submit'; req: string; table: string; values: unknown } | { t: 'error'; say: string } | { t: 'calculated'; id: string } | { t: 'measured'; snap: Snapshot }
export interface Draw { site: Site; assets: AssetMap; mode: 'edit' | 'preview' | 'live' | 'test'; page: string; data: Rows; fresh?: boolean; /** Hold every animation still, for measuring. */ quiet?: boolean }

const str = (v: unknown, n = 4000) => (typeof v === 'string' ? v.slice(0, n) : '')
/** The only way in or out of a sealed site. Messages without the right token, or from the wrong window, are ignored. */
export class Frame {
  private line: Promise<void> = Promise.resolve(); private wearing: string | null = null; private given = new Set<string>()
  private token = uid('t'); private ready: Promise<void>; private isReady = () => {}; private rev = 0
  private waiting: { rev: number; done: (s: Snapshot) => void }[] = []; private testing: ((r: Check[]) => void) | null = null; dead = false
  constructor(public el: HTMLIFrameElement, private on: (e: FrameEvent) => void) {
    this.ready = new Promise((r) => { this.isReady = r }); addEventListener('message', this.hear); el.srcdoc = shell(this.token)
  }
  private send(t: string, d: object) { void this.ready.then(() => { if (!this.dead) this.el.contentWindow?.postMessage({ bloom: this.token, t, ...d }, '*') }) }
  private hear = (e: MessageEvent) => {
    const m = e.data; if (e.source !== this.el.contentWindow || !m || m.bloom !== this.token) return
    switch (m.t) {
      case 'ready': return this.isReady()
      case 'drawn': { const s = m.snap as Snapshot; const go = this.waiting.filter((w) => w.rev <= s.rev); this.waiting = this.waiting.filter((w) => w.rev > s.rev); return go.forEach((w) => w.done(s)) }
      case 'tested': { const f = this.testing; this.testing = null; return f?.((Array.isArray(m.results) ? m.results : []).slice(0, 500).map((r: Check) => ({ ok: r.ok === true, say: str(r.say, 300), id: typeof r.id === 'string' ? r.id : null }))) }
      case 'measured': if (m.snap?.rev === this.rev) this.on({ t: 'measured', snap: m.snap }); return
      case 'select': return this.on({ t: 'select', id: m.id === null ? null : str(m.id, 60) })
      case 'text': return this.on({ t: 'text', id: str(m.id, 60), text: str(m.text) })
      case 'move': return this.on({ t: 'move', id: str(m.id, 60), parent: str(m.parent, 60), index: Math.max(0, Number(m.index) | 0) })
      case 'submit': return this.on({ t: 'submit', req: str(m.req, 40), table: str(m.table, 60), values: m.values })
      case 'place': { const ok = (v: unknown) => typeof v === 'string' && /^-?\d{1,3}(\.\d)?%$/.test(v); if (ok(m.x) && ok(m.y)) this.on({ t: 'place', id: str(m.id, 60), x: m.x, y: m.y }); return }
      case 'key': return this.on({ t: 'key', cmd: str(m.cmd, 20) })
      case 'page': return this.on({ t: 'page', page: str(m.page, 60) })
      case 'open': return this.on({ t: 'open', url: str(m.url, 500) })
      case 'error': return this.on({ t: 'error', say: str(m.say, 300) })
      case 'calculated': return this.on({ t: 'calculated', id: str(m.id, 60) })
    }
  }
  draw(d: Draw): Promise<Snapshot | null> {
    const rev = ++this.rev; const names = Object.fromEntries(Object.values(d.site.nodes).filter((n) => n.type === 'form').map((n) => [n.id, n.name]))
    // Typefaces and pictures are heavy, so each one crosses over once.
    this.line = this.line.then(async () => {
      if (rev < this.rev && !d.fresh) return; const faces = fontsOf(d.site); await loadFonts(faces); const wear = faces.join(); const pics = Object.fromEntries(picturesOf(d.site).filter((id) => d.assets[id] && !this.given.has(id)).map((id) => [id, d.assets[id].data])); Object.keys(pics).forEach((k) => this.given.add(k))
      this.send('draw', { ...render(d.site), ...(wear !== this.wearing ? { fonts: fontCss(faces) } : {}), pics, mode: d.mode, page: d.page, data: d.data, rev, names, fresh: !!d.fresh, quiet: !!d.quiet }); this.wearing = wear
    }).catch(() => {})
    return new Promise((done) => { const t = setTimeout(() => { this.waiting = this.waiting.filter((w) => w.rev !== rev); done(null) }, 8000); this.waiting.push({ rev, done: (s) => { clearTimeout(t); done(s) } }) })
  }
  data(data: Rows) { this.send('data', { data }) }
  select(id: string | null, name: string, reveal = false) { this.send('select', { id, name, reveal }) }
  saved(req: string, r: { ok: boolean; say?: string; data?: Rows }) { this.send('saved', { req, ...r }) }
  test(): Promise<Check[]> { return new Promise((done) => { const t = setTimeout(() => { this.testing = null; done([{ ok: false, say: 'The test took too long and was stopped.', id: null }]) }, 60_000); this.testing = (r) => { clearTimeout(t); done(r) }; this.send('test', {}) }) }
  close() { this.dead = true; removeEventListener('message', this.hear) }
}

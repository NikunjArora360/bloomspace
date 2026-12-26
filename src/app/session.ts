import { demoBrain } from '../brain/demo'
import { eventSchema, type Asked, type Turn } from '../brain/types'
import { CreditError, credits, hold, settle, type Wallet } from '../core/credits'
import { judge, review, type Snapshot, type Verdict } from '../core/critic'
import { readValues, visibleRows, type Env, type Row } from '../core/data'
import { emptyHistory, record, redo, undo } from '../core/history'
import { EFFORTS, IDEA_CREDITS, MODELS, price, TEST_CREDITS, type EffortId, type ModelId } from '../core/models'
import { applyOps, copyNodes, OpError, type OpContext } from '../core/ops'
import { go, newProject, type Message, type Phase, type Project } from '../core/project'
import { drawRoadmap, tick } from '../core/roadmap'
import { findSecret, safetyCheck } from '../core/safety'
import { safeHref, uid, type Op, type Site } from '../core/schema'
import { ancestors, emptySite, pageOf } from '../core/site'
import * as store from './store'
import type { Frame, FrameEvent, Rows } from './frame'
import { lookFrom, readPicture } from './pictures'

/** Runs a project: the conversation, the building, the editing and the judging. Screens only show what this says. */
export type Mode = 'build' | 'edit' | 'plan'
export type Width = 'laptop' | 'tablet' | 'phone'
export interface State {
  project: Project | null; missing: boolean; wallet: Wallet | null; rows: Row[]; events: store.Happened[]; readOnly: boolean
  mode: Mode; page: string; selected: string | null; width: Width; trying: string | null
  busy: { id: string; label: string; stop: boolean } | null; queue: string[]; verdict: { v: Verdict; group: string } | null; judging: boolean
  notice: string | null; saved: 'saved' | 'saving' | 'failed'
}
const PROBE = { laptop: 1200, phone: 390 }
const brain = demoBrain
const STOPPED = Symbol('stopped')
const lc = (s: string) => s[0].toLowerCase() + s.slice(1)

/** Rows a page may see: your own content, plus answers its rules allow. */
export const rowsFor = (site: Site, rows: Row[], env: Env, visitor: string): Rows => Object.fromEntries(site.collections.filter((c) => c.access !== 'private').map((c) => [c.id, [...c.seed, ...visibleRows(c, rows.filter((r) => r.env === env && r.table === c.id), visitor)]]))
/** A form may only write to the table it was built for. */
export const accept = (site: Site, table: string, values: unknown) => {
  const c = site.collections.find((x) => x.id === table); const asked = Object.values(site.nodes).some((n) => n.action?.some((a) => a.do === 'submit' && a.collection === table))
  if (!c || !asked) return { ok: false as const, say: 'This form is not connected.' }
  return readValues(c, values)
}

export class Session {
  state: State = { project: null, missing: false, wallet: null, rows: [], events: [], readOnly: false, mode: 'build', page: 'home', selected: null, width: 'laptop', trying: null, busy: null, queue: [], verdict: null, judging: false, notice: null, saved: 'saved' }
  private subs = new Set<() => void>(); private preview: Frame | null = null; private probe: Frame | null = null; private snap: Snapshot | null = null; private snapOf: Site | null = null
  private abort: AbortController | null = null; private release = () => {}; private quiet = () => {}; private timer = 0; private noticeTimer = 0; private judgeTimer = 0; private closed = false
  private judged: { group: string; before: Site; was: Snapshot; ops: Op[] } | null = null; private probing: Promise<unknown> = Promise.resolve(); private phones = new WeakMap<Site, Map<string, Snapshot>>(); private saving: Promise<void> = Promise.resolve()

  constructor(public id: string) {}
  subscribe = (fn: () => void) => { this.subs.add(fn); return () => { this.subs.delete(fn) } }
  get = () => this.state
  private set(p: Partial<State>) { this.state = { ...this.state, ...p }; this.subs.forEach((f) => f()) }
  private get p(): Project { return this.state.project! }
  notice(say: string) { clearTimeout(this.noticeTimer); this.set({ notice: say }); this.noticeTimer = window.setTimeout(() => this.set({ notice: null }), 6000) }

  // ---------- opening, saving, closing ----------
  static async begin(prompt: string, model: ModelId, effort: EffortId, screen?: 'laptop' | 'phone'): Promise<string> { const p: Project = { ...newProject(prompt.trim().slice(0, 4000), model, effort, brain.read(prompt).recipe), ...(screen ? { screen } : {}) }; await store.saveProject(p); return p.id }
  static needsMore(prompt: string, model: ModelId) { return model === 'iris' && brain.read(prompt).pages === 'many' }
  static hint(prompt: string) { return findSecret(prompt) }

  async open() {
    this.quiet = store.listen((n) => { if (this.closed) return; if (n.type === 'wallet') void this.wallet((w) => w, true); if (n.type === 'rows' && n.id === this.id) void this.refreshRows(); if (n.type === 'project' && n.id === this.id && this.state.readOnly) void this.reload() })
    addEventListener('pagehide', this.flush); document.addEventListener('visibilitychange', this.flush)
    try { await this.reload() } catch (e) { this.set({ missing: true, notice: (e as Error).message }); return }
    if (!this.state.project) { this.set({ missing: true }); return }
    if (this.p.screen) this.set({ width: this.p.screen })
    await this.take(false)
    // A tab that is just closing needs a moment to save and let go.
    for (let i = 0; i < 4 && this.state.readOnly && !this.closed; i++) { await new Promise((r) => setTimeout(r, 200)); await this.take(false) }
    if (!this.state.readOnly) await this.reload()
    await Promise.all([this.wallet((w) => w, true), this.refreshRows()])
    if (this.closed) return
    if (this.p.phase === 'talk' && !this.p.chat.length && !this.state.readOnly) void this.idea()
  }
  private async reload() { const project = await store.loadProject(this.id); if (project) { const page = project.site.pages.some((x) => x.id === this.state.page) ? this.state.page : 'home'; this.set({ project, page }); void this.redraw() } }
  async take(steal: boolean) {
    const c = await store.claim(this.id, steal, () => this.set({ readOnly: true })); this.release = c.release
    if (this.closed) { c.release(); return }
    if (steal) await this.reload(); this.set({ readOnly: !c.ok })
  }
  private flush = () => { if (this.state.saved !== 'saved' && document.visibilityState !== 'visible') void this.save() }
  private save(): Promise<void> {
    clearTimeout(this.timer); const p = this.state.project; if (!p || this.state.readOnly) return Promise.resolve()
    this.saving = this.saving.then(() => store.saveProject(p)).then(() => { if (this.state.project === p) this.set({ saved: 'saved' }) }, () => { this.set({ saved: 'failed' }); this.notice("I couldn't save. Your browser may be out of space. Download a copy from Files.") }); return this.saving
  }
  close() { this.closed = true; this.stop(); clearTimeout(this.judgeTimer); removeEventListener('pagehide', this.flush); document.removeEventListener('visibilitychange', this.flush); this.quiet(); void this.save().then(() => this.release()) }
  /** Every change to a project passes here, so it is always saved. */
  private change(fn: (p: Project) => Project) { if (this.state.readOnly || !this.state.project) return; this.set({ project: { ...fn(this.p), updatedAt: Date.now() }, saved: 'saving' }); clearTimeout(this.timer); this.timer = window.setTimeout(() => void this.save(), 400) }
  update(fn: (p: Project) => Project) { this.change(fn) }
  private to(phase: Phase) { this.change((p) => ({ ...p, phase: go(p.phase, phase) })) }
  private async wallet(fn: (w: Wallet) => Wallet, quiet = false) { const w = quiet ? await store.changeWalletQuietly(fn) : await store.changeWallet(fn); this.set({ wallet: w }) }
  refill() { void this.wallet((w) => ({ ...w, allowance: w.allowance + 600 })); this.notice('600 demo credits added. No money involved.') }
  setLimit(limit: number) { if (Number.isInteger(limit) && limit > 0 && limit <= 5000) void this.wallet((w) => ({ ...w, limit })) }
  /** Other tabs hear about it on their own. This one has to ask. */
  private async log(env: 'build' | 'test' | 'live', say: string) { await store.logEvent(this.id, env, say); if (!this.closed) await this.refreshRows() }
  async refreshRows() {
    const [rows, events] = await Promise.all([store.rowsOf(this.id), store.eventsOf(this.id)]); if (this.closed) return
    this.set({ rows, events }); if (this.state.project) { this.preview?.data(this.previewRows()); if (rows.some((r) => r.env === 'live') && this.p.roadmap.cards.some((c) => c.auto === 'answer' && !c.checked)) this.change((p) => ({ ...p, roadmap: tick(p.roadmap, 'answer') })) }
  }

  // ---------- the conversation ----------
  private post(m: Omit<Message, 'id' | 'at'>): string { const id = uid('m'); this.change((p) => ({ ...p, chat: [...p.chat, { ...m, id, at: Date.now() }].slice(-2000) })); return id }
  private patch(id: string, fn: (m: Message) => Message) { this.change((p) => ({ ...p, chat: p.chat.map((m) => (m.id === id ? fn(m) : m)) })) }
  private note(text: string) { this.post({ who: 'note', text }) }

  /** One turn of the AI, whoever the model is. It is paid for up front, checked at every step, and leaves nothing half done. */
  private async turn(o: { label: string; cost: number; gen: (a: Asked) => Turn; text?: string; scope?: OpContext['scope'] }): Promise<{ ok: boolean; id: string; group: string; changed: boolean }> {
    const group = uid('g'); const none = { ok: false, id: '', group, changed: false }; let ticket = ''
    if (this.state.readOnly || this.state.busy) return none
    const abort = new AbortController(); this.abort = abort; this.set({ busy: { id: group, label: o.label, stop: false } })
    try { await this.wallet((w) => { const r = hold(w, o.cost, o.label); ticket = r.id; return r.wallet }) } catch (e) { this.set({ busy: null }); this.note(e instanceof CreditError ? `${e.message} Pick a lighter model, or add demo credits.` : "I couldn't read your credits, so I haven't started anything."); return none }
    const id = this.post({ who: 'ai', text: '' }); const start = this.p; const was = this.fresh(); let free = false, changed = false, ok = false, done = 0, total = 1
    const gen = o.gen({ project: this.p, text: o.text ?? '', mode: this.state.mode, selected: this.state.selected, page: this.state.page, snap: this.snap, issues: this.issues() })
    const stopped = new Promise<never>((_, no) => abort.signal.addEventListener('abort', () => no(STOPPED), { once: true })); stopped.catch(() => {})
    try {
      for (;;) {
        let clock = 0; const late = new Promise<never>((_, no) => { clock = window.setTimeout(() => no(new Error('That took too long, so I stopped.')), 60_000) })
        const n = await Promise.race([gen.next(), stopped, late]).finally(() => clearTimeout(clock)); if (n.done) break
        const e = eventSchema.safeParse(n.value); if (!e.success) throw new Error('Something came back broken, so I stopped.')
        const v = e.data
        if (v.type === 'say') this.patch(id, (m) => ({ ...m, text: (m.text + v.text).slice(0, 6000) }))
        else if (v.type === 'options') this.patch(id, (m) => ({ ...m, options: v.options }))
        else if (v.type === 'report') this.change((p) => ({ ...p, report: v.report, name: p.name === 'Untitled' ? v.name : p.name }))
        else if (v.type === 'looks') this.change((p) => ({ ...p, looks: v.looks }))
        else if (v.type === 'plan') this.change((p) => ({ ...p, plan: v.plan }))
        else if (v.type === 'roadmap') this.change((p) => ({ ...p, roadmap: p.roadmap.cards.length ? p.roadmap : drawRoadmap(v.cards) }))
        else if (v.type === 'asset') this.change((p) => ({ ...p, assets: { ...p.assets, [v.id]: { name: v.name, type: v.data.slice(5, v.data.indexOf(';')) as 'image/webp', data: v.data } } }))
        else if (v.type === 'free') free = true
        else if (v.type === 'propose') this.patch(id, (m) => ({ ...m, proposal: applyOps(this.p.site, v.ops, { by: 'ai', scope: 'build' }).ops, group }))
        else if (v.type === 'step') { const steps = this.p.plan?.steps.filter((s) => s.on) ?? []; total = steps.length || 1; if (v.state === 'done') done++; this.patch(id, (m) => ({ ...m, steps: (m.steps ?? steps.map((s) => ({ id: s.id, title: s.title, state: 'wait' as const }))).map((s) => (s.id === v.id ? { ...s, state: v.state } : s)) })) }
        else if (v.type === 'ops') { this.apply(v.ops, v.label, { by: 'ai', scope: o.scope ?? 'build' }, group); changed = true }
      }
      ok = true
    } catch (e) {
      void gen.return().catch(() => {}); if (changed) { this.change((p) => ({ ...p, site: start.site, history: start.history, rev: p.rev + 1 })); void this.redraw() }
      const why = e === STOPPED ? 'Stopped.' : e instanceof OpError ? e.message : (e as Error).message || 'Something went wrong on my side.'
      if (e !== STOPPED) done = 0
      const paid = Math.floor((o.cost * done) / total); const bill = paid ? ` ${done === 1 ? 'The step I finished' : `The ${done} steps I finished`} cost ${credits(paid)}.` : ''
      this.patch(id, (m) => ({ ...m, options: undefined, steps: m.steps?.map((s) => (s.state === 'done' ? s : { ...s, state: 'skip' as const })), text: `${m.text}${m.text ? '\n\n' : ''}${why}${changed ? ' Everything is back how it was.' : ''}${bill}` }))
    }
    const cost = ok ? (free ? 0 : o.cost) : Math.floor((o.cost * done) / total); await this.wallet((w) => settle(w, ticket, cost)).catch(() => {})
    if (cost || ok) this.patch(id, (m) => ({ ...m, credits: cost, ...(changed && ok ? { group } : {}) }))
    this.abort = null; this.set({ busy: null })
    if (ok && changed && was && this.p.phase === 'studio') this.judgeSoon({ group, before: start.site, was, ops: this.p.history.done.filter((c) => c.group === group).flatMap((c) => c.ops) }, id)
    return { ok, id, group, changed }
  }
  stop() { if (this.abort) { if (this.state.busy) this.set({ busy: { ...this.state.busy, stop: true } }); this.abort.abort() } }

  private idea() { return this.turn({ label: 'Idea check', cost: IDEA_CREDITS, gen: (a) => brain.idea(a) }) }

  async send(raw: string) {
    const text = raw.trim().slice(0, 4000); if (!text || this.state.readOnly || !this.state.project) return
    const key = findSecret(text); if (key) { this.notice(`That looks like ${key}. Best not to paste keys in a chat. I didn't save it.`); return }
    if (this.state.busy) { if (this.state.queue.length < 10) this.set({ queue: [...this.state.queue, text] }); return }
    this.post({ who: 'you', text }); await this.answer(text); this.next()
  }
  private next() { const [q, ...rest] = this.state.queue; if (q && !this.state.busy && !this.closed) { this.set({ queue: rest }); void this.send(q) } }
  unqueue(i: number) { this.set({ queue: this.state.queue.filter((_, k) => k !== i) }) }

  private async answer(text: string) {
    const p = this.p
    if (p.phase === 'talk') { if (!p.report) { await this.idea(); return } const r = await this.turn({ label: 'Thinking', cost: 0, text, gen: (a) => brain.argue(a) }); if (r.ok) this.change((q) => ({ ...q, asked: text === 'skip' ? q.report!.challenges.length : q.asked + 1 })); return }
    if (p.phase === 'promise') { this.showLooks(); return }
    if (p.phase === 'look' || p.phase === 'plan') { this.post({ who: 'ai', text: p.phase === 'look' ? 'Pick a direction first and I\'ll take it from there. Nothing is final, we can change it later.' : 'Press Build when the plan looks right. You can change anything afterwards.' }); return }
    if (/^(please\s+)?(undo|go back|revert)( that| it| this)?[.!]?$/i.test(text)) { this.post({ who: 'ai', text: this.undo() ? 'Undone.' : "There's nothing left to undo." }); return }
    const cost = price('edit', p.model, p.effort); await this.turn({ label: 'Changing it', cost, text, gen: (a) => brain.edit(a), scope: this.state.mode === 'edit' ? 'design' : 'build' })
  }
  async pick(messageId: string, optionId: string) {
    const m = this.p.chat.find((x) => x.id === messageId); const o = m?.options?.find((x) => x.id === optionId); if (!m || !o || m.picked || this.state.busy || this.state.readOnly) return
    this.patch(messageId, (x) => ({ ...x, picked: optionId })); const kind = optionId.split(':')[0], rest = optionId.slice(kind.length + 1)
    if (kind === 'take') { this.post({ who: 'you', text: o.label }); this.choose(rest === 'better' ? 'better' : 'mine') }
    else if (kind === 'skip') { this.post({ who: 'you', text: o.label }); await this.answer('skip') }
    else if (kind === 'aim') { this.select(rest, true); const last = [...this.p.chat].reverse().find((x) => x.who === 'you'); this.post({ who: 'you', text: o.label }); if (last) await this.answer(last.text) }
    else await this.send(o.label)
    this.next()
  }

  // ---------- idea to building ----------
  private choose(choice: 'mine' | 'better') {
    const r = this.p.report!; const better = choice === 'better' && r.better; this.change((p) => ({ ...p, choice, name: better ? better.name : p.name, promise: better && r.promise.better ? r.promise.better : r.promise.mine }))
    this.showLooks()
  }
  private showLooks() { this.change((p) => ({ ...p, phase: go(p.phase, 'look') })); void brain.warm(this.p.recipe).then(() => this.set({})); void this.turn({ label: 'Sketching', cost: 0, gen: (a) => brain.looks(a) }) }
  tryLook(id: string | null) { this.set({ trying: id }); void this.redraw(true) }
  looks() { const colors = this.p.inspo.flatMap((i) => i.colors ?? []).slice(0, 8); return [...this.p.looks.filter((l) => l.id !== 'yours'), ...(colors.length ? [lookFrom(colors)] : [])] }
  async pickLook(id: string) { if (this.state.busy) return; const looks = this.looks(); if (!looks.some((l) => l.id === id)) return; this.change((p) => ({ ...p, looks, look: id, phase: go(p.phase, 'plan') })); this.set({ trying: id }); void this.redraw(true); await this.turn({ label: 'Planning', cost: 0, gen: (a) => brain.plan(a) }) }
  toggleStep(id: string) { if (this.p.phase === 'plan' && !this.state.busy) this.change((p) => ({ ...p, plan: p.plan && { ...p.plan, steps: p.plan.steps.map((s) => (s.id === id && s.optional ? { ...s, on: !s.on } : s)) } })) }
  back() { const b: Partial<Record<Phase, Phase>> = { promise: 'talk', look: 'talk', plan: 'look' }; const to = b[this.p.phase]; if (!to || this.state.busy) return; this.to(to); this.set({ trying: null }); if (to === 'talk') this.post({ who: 'ai', text: 'Sure. Which version should I go with?', options: [...(this.p.report?.better ? [{ id: 'take:better', label: `Go with ${this.p.report.better.name}` }] : []), { id: 'take:mine', label: 'Keep my original' }] }) }
  replan() { if (this.state.busy || this.p.phase !== 'studio') return; this.keepVersion('Before planning again', true); this.to('plan'); this.post({ who: 'ai', text: 'Here\'s the plan again. Building it starts the site over, and your current one stays saved in Files, under Versions.' }) }
  backToStudio() { if (this.p.phase !== 'plan' || !this.p.versions.length || this.state.busy) return; this.change((p) => ({ ...p, phase: 'studio' })); void this.redraw(true) }
  setModel(model: ModelId, effort: EffortId) { this.change((p) => ({ ...p, model, effort })) }
  buildCost() { return price('build', this.p.model, this.p.effort) }

  async build() {
    const p0 = this.p; if (p0.phase !== 'plan' || !p0.plan || this.state.busy || this.state.readOnly) return
    const effort = p0.effort; this.to('building'); this.change((p) => ({ ...p, site: emptySite(p.name), history: emptyHistory(), rev: p.rev + 1, tested: null })); this.set({ trying: null, selected: null, page: 'home', verdict: null, mode: 'build' }); void this.redraw(true)
    const r = await this.turn({ label: `${MODELS[p0.model].name} is building`, cost: this.buildCost(), gen: (a) => brain.build(a) })
    if (!r.ok || !r.changed) { this.change((p) => ({ ...p, phase: 'plan', site: p0.site, history: p0.history, rev: p.rev + 1 })); return void this.redraw(true) }
    this.change((p) => ({ ...p, phase: 'studio', history: emptyHistory(), effort: 'bud' })); this.keepVersion('First build', true); void this.log('build', `${this.p.name} was built`)
    await this.redraw(true); await this.inspect(effort); this.next()
  }

  /** The second pair of eyes. How hard it looks depends on the effort you chose. */
  private async inspect(effort: EffortId) {
    const how = EFFORTS[effort].review; if (how === 'none' || !this.probe) return
    this.set({ busy: { id: uid('g'), label: 'Checking the design', stop: false } }); const group = uid('g'); let found = 0, fixed = 0; const left: string[] = []
    try {
      for (const pg of how === 'fix-all' ? this.p.site.pages.map((x) => x.id) : ['home']) for (const w of how === 'report' ? (['laptop'] as const) : (['laptop', 'phone'] as const)) {
        const s = await this.measure(this.p.site, pg, w); if (!s) continue; const issues = review(this.p.site, s); found += issues.length
        for (const i of issues) { if (how !== 'report' && i.fix && this.p.site.nodes[i.id]) { try { this.apply(i.fix, 'Design check', { by: 'ai', scope: 'design' }, group); fixed++; continue } catch { /* left for you */ } } left.push(pg === 'home' ? i.say : `${this.p.site.pages.find((x) => x.id === pg)!.title}: ${lc(i.say)}`) }
      }
    } finally { this.set({ busy: null }) }
    const list = [...new Set(left)].slice(0, 3)
    this.post({ who: 'ai', text: `I checked ${how === 'fix-all' ? 'every page, on a laptop and a phone' : how === 'fix' ? 'the first page, on a laptop and a phone' : 'the first page'}. ${!found ? 'All good.' : `${fixed ? `Fixed ${fixed} ${fixed === 1 ? 'thing' : 'things'}. ` : ''}${list.length ? `Worth a look:\n${list.map((l) => `- ${l}`).join('\n')}` : ''}`}`, ...(fixed ? { group } : {}) })
    if (fixed) void this.redraw()
  }

  // ---------- changing the site ----------
  private apply(ops: unknown[], label: string, ctx: OpContext, group?: string) {
    const r = applyOps(this.p.site, ops, ctx); const rec = record(this.p.history, { label, by: ctx.by, ops: r.ops, inverse: r.inverse, group })
    this.change((p) => ({ ...p, site: r.site, history: rec.history, rev: p.rev + 1 }))
    const selected = this.state.selected && r.site.nodes[this.state.selected] ? this.state.selected : null; const page = r.site.pages.some((x) => x.id === this.state.page) ? this.state.page : 'home'
    if (selected !== this.state.selected || page !== this.state.page) this.set({ selected, page }); void this.redraw(); return { ...r, group: rec.commit.group, commit: rec.commit }
  }
  /** Something you did by hand. You get an opinion, never a refusal. */
  commit(ops: Op[], label: string): boolean {
    if (this.state.readOnly) { this.notice('This project is open in another tab.'); return false } if (this.state.busy) { this.notice("One second, I'm still working on the last thing."); return false }
    if (this.p.phase !== 'studio') return false
    const before = this.p.site; const was = this.fresh()
    try { const r = this.apply(ops, label, { by: 'you', scope: 'build' }); const same = this.judged?.group === r.group ? this.judged : null; if (same) this.judgeSoon({ ...same, ops: r.ops }); else if (was) this.judgeSoon({ group: r.group, before, was, ops: r.ops }); return true } catch (e) { this.notice((e as Error).message); void this.redraw(); return false }
  }
  undo(): boolean { return this.step(undo) }
  redo(): boolean { return this.step(redo) }
  private step(fn: typeof undo): boolean {
    if (this.state.busy || this.state.readOnly || this.p.phase !== 'studio') return false
    const r = fn(this.p.site, this.p.history); if (!r) { this.notice(fn === undo ? "There's nothing left to undo." : 'Nothing to redo.'); return false }
    this.judged = null; clearTimeout(this.judgeTimer); this.change((p) => ({ ...p, site: r.site, history: r.history, rev: p.rev + 1 })); this.set({ verdict: null, judging: false, selected: this.state.selected && r.site.nodes[this.state.selected] ? this.state.selected : null, page: r.site.pages.some((x) => x.id === this.state.page) ? this.state.page : 'home' }); void this.redraw(); return true
  }
  canUndoTurn(group: string) { return this.p.history.done.at(-1)?.group === group }
  accept(messageId: string) { const m = this.p.chat.find((x) => x.id === messageId); if (m?.proposal && this.commit(m.proposal, 'Planned change')) this.patch(messageId, (x) => ({ ...x, proposal: undefined, text: `${x.text}\n\nDone.` })) }
  fix(ops: Op[]) { this.commit(ops, 'Fix it') }

  setMode(mode: Mode) { this.set({ mode }); void this.redraw() }
  setWidth(width: Width) { this.set({ width, verdict: null }); this.snap = null; this.judged = null; window.setTimeout(() => void this.redraw(), 60) }
  setPage(page: string) { if (!this.p.site.pages.some((x) => x.id === page)) return; this.set({ page, selected: null, verdict: null }); this.judged = null; void this.redraw() }
  select(id: string | null, reveal = false) {
    const n = id ? this.p.site.nodes[id] : null; const home = n && pageOf(this.p.site, n.id); if (home && home !== this.state.page) { this.set({ page: home, verdict: null }); this.snap = null; void this.redraw() }
    this.set({ selected: n ? n.id : null }); this.preview?.select(n?.id ?? null, n?.name ?? '', reveal)
  }
  act(cmd: string) {
    if (cmd === 'undo') return void this.undo(); if (cmd === 'redo') return void this.redo()
    const n = this.state.selected && this.p.site.nodes[this.state.selected]; if (!n || !n.parent) return
    const kids = this.p.site.nodes[n.parent].children; const i = kids.indexOf(n.id)
    if (cmd === 'delete') this.commit([{ op: 'remove', id: n.id }], `Delete ${n.name}`)
    if (cmd === 'copy') this.commit([{ op: 'insert', parent: n.parent, index: i + 1, nodes: copyNodes(this.p.site, n.id) }], `Copy ${n.name}`)
    if (cmd === 'earlier' && i > 0) this.commit([{ op: 'move', id: n.id, parent: n.parent, index: i - 1 }], `Move ${n.name}`)
    if (cmd === 'later' && i < kids.length - 1) this.commit([{ op: 'move', id: n.id, parent: n.parent, index: i + 1 }], `Move ${n.name}`)
    if (cmd === 'up') { const up = ancestors(this.p.site, n.id)[0]; this.select(up && up.type !== 'page' ? up.id : null) }
  }

  // ---------- pictures ----------
  async picture(file: File, node: string | null) {
    try {
      const pic = await readPicture(file); const id = uid('a'); const name = file.name.slice(0, 120) || 'Picture'; const keep = (p: Project): Project => ({ ...p, assets: { ...p.assets, [id]: { name, type: pic.type, data: pic.data } } })
      if (node) { this.change(keep); this.commit([{ op: 'props', id: node, set: { src: `asset:${id}` } }], 'New picture') }
      else this.change((p) => ({ ...keep(p), inspo: [...p.inspo, { id: uid('i'), kind: 'image' as const, value: name, asset: id, colors: pic.colors }].slice(-40) }))
    } catch (e) { this.notice((e as Error).message) }
  }
  wearInspo() { const colors = this.p.inspo.flatMap((i) => i.colors ?? []).slice(0, 8); if (!colors.length) return; const t = lookFrom(colors).theme; this.commit([{ op: 'theme', theme: { ...this.p.site.theme, colors: t.colors } }], 'Use my inspo colours') }

  // ---------- drawing and judging ----------
  private previewRows(): Rows { return rowsFor(this.p.site, this.state.rows, 'test', 'owner') }
  attach(f: Frame) { this.preview = f; this.snap = null; void this.redraw(true) }
  detach(f: Frame) { if (this.preview === f) { this.preview = null; this.snap = null } }
  attachProbe(f: Frame) { this.probe = f }
  /** Before there is a site, the preview shows the top of your homepage in the direction you point at. */
  private shown(): Site | null {
    const p = this.state.project; if (!p) return null; if (p.phase === 'studio' || p.phase === 'building') return p.site
    const look = this.looks().find((l) => l.id === (this.state.trying ?? p.look)); if (!look) return null
    if (this.sketched?.look === look && this.sketched.name === p.name) return this.sketched.site
    const k = brain.sketch(p, look.id); const ops = k.ops.map((o) => (o.op === 'theme' ? { ...o, theme: look.theme } : o)); const site = applyOps(emptySite(p.name), ops, { by: 'system', scope: 'build' }).site
    this.sketched = { look, name: p.name, site, assets: k.assets }; return site
  }
  private sketched: { look: ReturnType<Session['looks']>[number]; name: string; site: Site; assets: Project['assets'] } | null = null
  hasPreview() { return !!this.shown() }
  private async redraw(fresh = false) {
    const site = this.shown(); const f = this.preview; if (!f || !site) return; const studio = site === this.p.site
    const s = await f.draw({ site, assets: studio ? this.p.assets : { ...this.sketched?.assets, ...this.p.assets }, mode: studio && this.state.mode === 'edit' && this.p.phase === 'studio' ? 'edit' : 'preview', page: studio ? this.state.page : 'home', data: studio ? this.previewRows() : {}, fresh })
    if (s && this.preview === f && this.shown() && (!studio || this.p.site === site) && s.page === (studio ? this.state.page : 'home')) { this.snap = s; this.snapOf = site; const n = this.state.selected && site.nodes[this.state.selected]; f.select(n ? n.id : null, n ? n.name : ''); if (this.subs.size) this.set({}) }
  }
  private fresh() { return this.snap && this.snapOf === this.state.project?.site ? this.snap : null }
  issues() { const s = this.fresh(); return s ? review(this.p.site, s) : [] }
  score() { return this.fresh() }
  private measure(site: Site, page: string, w: 'laptop' | 'phone'): Promise<Snapshot | null> {
    const run = async () => { const f = this.probe; if (!f || this.closed) return null; f.el.style.width = `${PROBE[w]}px`; return f.draw({ site, assets: this.p.assets, quiet: true, mode: 'preview', page, data: rowsFor(site, this.state.rows, 'test', 'owner'), fresh: true }) }
    const r = this.probing.then(run, run); this.probing = r.catch(() => {}); return r
  }
  private async phone(site: Site, page: string) { const m = this.phones.get(site) ?? new Map<string, Snapshot>(); this.phones.set(site, m); if (!m.has(page)) { const s = await this.measure(site, page, 'phone'); if (s) m.set(page, s) } return m.get(page) ?? null }
  private judgeSoon(j: NonNullable<Session['judged']>, message?: string) { this.judged = j; this.set({ judging: true }); clearTimeout(this.judgeTimer); this.judgeTimer = window.setTimeout(() => void this.judgeNow(j, message), 220) }
  private async judgeNow(j: NonNullable<Session['judged']>, message?: string) {
    const site = this.p.site; const page = this.state.page; for (let i = 0; i < 20 && !this.fresh(); i++) await new Promise((r) => setTimeout(r, 50))
    const now = this.fresh(); const still = () => this.judged === j && this.state.project?.site === site && this.state.page === page
    if (!still()) return; if (!now || now.page !== j.was.page || Math.abs(now.width - j.was.width) > 20) { this.set({ judging: false }); return }
    let v = judge({ before: j.before, after: site, was: j.was, now, ops: j.ops }); this.set({ verdict: { v, group: j.group } })
    // It can look right here and still break on a phone.
    if (this.state.width !== 'phone' && v.mood !== 'bad') {
      const [a, b] = [await this.phone(j.before, page), await this.phone(site, page)]; if (!still()) return
      if (a && b) { const ph = judge({ before: j.before, after: site, was: a, now: b, ops: j.ops }); if (ph.mood === 'bad') v = { ...ph, mood: 'careful', say: `Fine on a laptop. On a phone: ${lc(ph.say)}` } }
    }
    if (still()) { this.set({ verdict: { v, group: j.group }, judging: false }); if (message) this.patch(message, (m) => ({ ...m, verdict: { mood: v.mood, say: v.say, ...(v.fix ? { fix: v.fix } : {}) } })) }
  }
  hideVerdict() { this.set({ verdict: null }) }

  onFrame = (e: FrameEvent) => {
    if (!this.state.project) return; const has = (id: string) => Object.hasOwn(this.p.site.nodes, id)
    if (e.t === 'select') this.set({ selected: e.id && has(e.id) ? e.id : null }), e.id && has(e.id) && this.preview?.select(e.id, this.p.site.nodes[e.id].name)
    else if (e.t === 'text' && has(e.id)) this.commit([{ op: 'props', id: e.id, set: { text: e.text } }], 'Change words')
    else if (e.t === 'move' && has(e.id) && has(e.parent)) { const n = this.p.site.nodes[e.id]; if (n.parent !== e.parent || this.p.site.nodes[e.parent].children.filter((c) => c !== e.id).length !== 0 && this.p.site.nodes[e.parent].children.indexOf(e.id) !== e.index) this.commit([{ op: 'move', id: e.id, parent: e.parent, index: e.index }], `Move ${n.name}`) }
    else if (e.t === 'place' && has(e.id)) this.commit([{ op: 'style', id: e.id, on: this.state.width === 'phone' ? 'phone' : 'base', set: { x: e.x, y: e.y } }], `Move ${this.p.site.nodes[e.id].name}`)
    else if (e.t === 'measured') { if (this.snap && this.fresh()) { this.snap = e.snap; this.set({}) } }
    else if (e.t === 'key') this.act(e.cmd)
    else if (e.t === 'page' && this.p.phase === 'studio') { if (this.p.site.pages.some((x) => x.id === e.page) && e.page !== this.state.page) { this.set({ page: e.page, selected: null, verdict: null }); void this.redraw() } }
    else if (e.t === 'open') { if (safeHref(e.url)) { this.notice(`On your live site this opens ${e.url}`) } }
    else if (e.t === 'submit') void this.submit(e)
    else if (e.t === 'calculated') { this.select(e.id); this.notice('Those words are calculated. You can change the rule in the panel.') }
    else if (e.t === 'error') void this.log('test', `Error: ${e.say}`)
  }
  private async submit(e: Extract<FrameEvent, { t: 'submit' }>) {
    if (this.p.phase !== 'studio') return; const r = accept(this.p.site, e.table, e.values); if (!r.ok) return this.preview?.saved(e.req, { ok: false, say: r.say })
    try { await store.addRow({ project: this.id, env: 'test', table: e.table, visitor: 'owner', values: r.values }); await store.logEvent(this.id, 'test', `New answer in ${this.p.site.collections.find((c) => c.id === e.table)!.name}`); await this.refreshRows(); this.preview?.saved(e.req, { ok: true, data: this.previewRows() }) } catch { this.preview?.saved(e.req, { ok: false, say: 'That did not save. Try again.' }) }
  }

  // ---------- testing, versions, going live ----------
  /** Runs only when you press Test. It uses the site like a person would, on made-up answers that are thrown away. */
  async test() {
    if (this.state.busy || this.state.readOnly || this.p.phase !== 'studio' || !this.probe) return; let ticket = ''
    try { await this.wallet((w) => { const r = hold(w, TEST_CREDITS, 'Test'); ticket = r.id; return r.wallet }) } catch (e) { this.notice((e as Error).message); return }
    this.set({ busy: { id: uid('g'), label: 'Testing everything', stop: false } }); const site = this.p.site; const rev = this.p.rev; const all: { ok: boolean; say: string; id: string | null }[] = []
    try {
      for (const w of ['laptop', 'phone'] as const) {
        this.sandbox = { site, rows: [] }; const s = await this.measureFor(site, w); if (!s) throw new Error('The test could not start.')
        all.push(...(await this.probe.test()).map((r) => ({ ...r, say: `${w === 'phone' ? 'Phone' : 'Laptop'}: ${r.say}` })))
      }
      const fails = all.filter((r) => !r.ok); this.change((p) => ({ ...p, tested: { at: Date.now(), rev, results: all }, roadmap: fails.length ? p.roadmap : tick(p.roadmap, 'test') })); await this.wallet((w) => settle(w, ticket, TEST_CREDITS))
      this.post({ who: 'ai', credits: TEST_CREDITS, text: fails.length ? `I went through the whole site on a laptop and a phone. ${fails.length} ${fails.length === 1 ? 'thing needs' : 'things need'} fixing:\n${fails.slice(0, 5).map((f) => `- ${f.say}`).join('\n')}` : `I pressed every button and filled in every form, on a laptop and a phone. All ${all.length} checks passed.` }); void this.log('test', `Test: ${all.length - fails.length} of ${all.length} passed`)
    } catch (e) { await this.wallet((w) => settle(w, ticket, 0)).catch(() => {}); this.notice((e as Error).message) } finally { this.sandbox = null; this.set({ busy: null }); this.next() }
  }
  private sandbox: { site: Site; rows: Row[] } | null = null
  private measureFor(site: Site, w: 'laptop' | 'phone') { return this.measure(site, site.pages[0].id, w) }
  onProbe = (e: FrameEvent) => {
    const b = this.sandbox; if (e.t !== 'submit' || !b) { if (e.t === 'submit') this.probe?.saved(e.req, { ok: false, say: 'Not now.' }); return }
    const r = accept(b.site, e.table, e.values); if (!r.ok) return this.probe?.saved(e.req, { ok: false, say: r.say })
    b.rows.push({ id: uid('r'), project: this.id, env: 'test', table: e.table, at: Date.now(), visitor: 'owner', values: r.values }); this.probe?.saved(e.req, { ok: true, data: rowsFor(b.site, b.rows, 'test', 'owner') })
  }

  keepVersion(name: string, auto = false): string { const id = uid('v'); this.change((p) => { const all = [...p.versions, { id, at: Date.now(), name: name.slice(0, 120) || 'Untitled', auto, site: p.site }]; while (all.length > 30) { const i = all.findIndex((v) => v.auto && v.id !== p.live?.version); all.splice(i < 0 ? 0 : i, 1) } return { ...p, versions: all } }); return id }
  restore(id: string) { const v = this.p.versions.find((x) => x.id === id); if (!v || this.state.busy || this.state.readOnly) return; if (this.p.phase === 'plan') this.change((p) => ({ ...p, phase: 'studio' })); if (this.p.phase !== 'studio') return; this.apply([{ op: 'replace', site: v.site }], `Go back to ${v.name}`, { by: 'you', scope: 'build' }); this.set({ verdict: null }); this.notice(`Back to "${v.name}". Undo works on this too.`) }
  dropVersion(id: string) { if (this.p.live?.version !== id) this.change((p) => ({ ...p, versions: p.versions.filter((v) => v.id !== id) })) }

  findings() { return safetyCheck(this.p.site) }
  samplesAreTrue() { this.commit(Object.values(this.p.site.nodes).filter((n) => n.sample).slice(0, 500).map((n) => ({ op: 'props' as const, id: n.id, set: { sample: null } })), 'Keep the sample content') }
  publish(): boolean {
    if (this.state.busy || this.state.readOnly || this.p.phase !== 'studio' || this.findings().some((f) => f.level === 'stop')) return false
    const first = !this.p.live; const version = this.keepVersion(`Live ${new Date().toLocaleDateString()}`, true); this.change((p) => ({ ...p, live: { at: Date.now(), version, site: p.site }, roadmap: tick(p.roadmap, 'publish') })); void this.save(); void this.log('live', first ? 'Went live' : 'Live site updated')
    if (first) this.post({ who: 'ai', text: `It's live. Send the link to someone who'd really use it, and see what they do first.\n\nYour Roadmap has the next steps.` }); return true
  }
  unpublish() { if (this.state.readOnly) return; this.change((p) => ({ ...p, live: null })); void this.save(); void this.log('live', 'Taken offline') }
  liveIsBehind() { return !!this.p.live && this.p.live.site !== this.p.site && JSON.stringify(this.p.live.site) !== JSON.stringify(this.p.site) }
}

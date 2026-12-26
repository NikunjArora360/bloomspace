import { describe, expect, it } from 'vitest'
import { applyOps, copyNodes, readSite } from '../src/core/ops'
import { brokenLogic, emptySite } from '../src/core/site'
import { emptyHistory, record, redo, undo } from '../src/core/history'
import { hold, left, newWallet, openWallet, settle } from '../src/core/credits'
import { readValues, toCsv, visibleRows, type Row } from '../src/core/data'
import { findSecret, safetyCheck } from '../src/core/safety'
import { render, shell, exportSite } from '../src/core/render'
import { judge, type Seen, type Snapshot } from '../src/core/critic'
import { evalExpr, parseExpr, parseTemplate, runTemplate } from '../src/runtime/expr.js'
import { btn, h, put, section, t } from '../src/brain/kit'
import { newProject, readProject, remix, go } from '../src/core/project'
import type { Collection, Op, Site } from '../src/core/schema'
import { zip } from '../src/core/zip'

const you = { by: 'you', scope: 'build' } as const, ai = { by: 'ai', scope: 'build' } as const, look = { by: 'ai', scope: 'design' } as const
const base = () => applyOps(emptySite('T'), [put('root-home', section('hero', 'Hero', {}, h(1, 'title', 'Hello'), t('sub', 'Some words'), btn('go', 'Go', { action: [{ do: 'scroll', node: 'title' }] })))], you).site

describe('changes', () => {
  const cases: [string, unknown[]][] = [
    ['style', [{ op: 'style', id: 'title', on: 'base', set: { fontSize: '40px' } }]], ['words', [{ op: 'props', id: 'title', set: { text: 'Hi' } }]], ['move', [{ op: 'move', id: 'go', parent: 'hero', index: 0 }]],
    ['remove', [{ op: 'remove', id: 'hero' }]], ['page', [{ op: 'page.add', index: 1, page: { id: 'a', title: 'A', path: '/a', description: '', root: 'root-a' } }]], ['var', [{ op: 'var', name: 'x', value: 1 }]],
    ['many', [{ op: 'props', id: 'title', set: { text: 'A' } }, { op: 'move', id: 'title', parent: 'hero', index: 2 }, { op: 'remove', id: 'sub' }]],
  ]
  for (const [n, ops] of cases) it(`${n} can always be undone exactly`, () => { const s = base(); const r = applyOps(s, ops, you); expect(r.site).not.toEqual(s); expect(applyOps(r.site, r.inverse, you).site).toEqual(s) })
  it('lands completely or not at all', () => { const s = base(); const copy = structuredClone(s); expect(() => applyOps(s, [{ op: 'props', id: 'title', set: { text: 'X' } }, { op: 'remove', id: 'nope' }], you)).toThrow(); expect(s).toEqual(copy) })
  it('locks hold against you and the AI, and the AI cannot unlock', () => {
    const s = applyOps(base(), [{ op: 'props', id: 'hero', set: { locked: true } }], you).site
    for (const c of [you, ai]) { expect(() => applyOps(s, [{ op: 'props', id: 'title', set: { text: 'X' } }], c)).toThrow(/locked/); expect(() => applyOps(s, [{ op: 'remove', id: 'hero' }], c)).toThrow(/locked/) }
    expect(() => applyOps(s, [{ op: 'props', id: 'hero', set: { locked: null } }], ai)).toThrow()
  })
  it('Edit mode cannot touch logic', () => { for (const op of [{ op: 'logic', id: 'go', set: { action: null } }, { op: 'remove', id: 'go' }, { op: 'var', name: 'x', value: 1 }]) expect(() => applyOps(base(), [op], look)).toThrow(/Build/) })
  it('refuses scripts, odd styles and odd ids', () => {
    for (const op of [{ op: 'logic', id: 'go', set: { href: 'javascript:alert(1)' } }, { op: 'style', id: 'title', on: 'base', set: { color: 'red;}body{display:none' } }, { op: 'style', id: 'title', on: 'base', set: { position: 'fixed' } }, { op: 'props', id: 'title', set: { onclick: 'x' } }, { op: 'props', id: 'constructor', set: { text: 'x' } }, { op: 'props', id: 'title', set: { text: '{{ window.x( }}' } }]) expect(() => applyOps(base(), [op], ai)).toThrow()
  })
  it('cannot put a thing inside itself', () => expect(() => applyOps(base(), [{ op: 'move', id: 'hero', parent: 'hero', index: 0 }], you)).toThrow())
  it('copies get new ids and keep inner links', () => { const c = copyNodes(base(), 'hero'); expect(c.find((n) => n.type === 'button')!.action).toEqual([{ do: 'scroll', node: c.find((n) => n.type === 'heading')!.id }]) })
  it('refuses damaged site files', () => { const s = base(); s.nodes.hero.children.push('ghost'); expect(() => readSite(s)).toThrow(/damaged/) })
})

describe('undo', () => {
  it('undoes a whole AI turn at once, then redoes it', () => {
    let s = base(); const s0 = s; let hs = emptyHistory(); for (const text of ['A', 'B', 'C']) { const r = applyOps(s, [{ op: 'props', id: 'title', set: { text } }], ai); s = r.site; hs = record(hs, { label: 'x', by: 'ai', ops: r.ops, inverse: r.inverse, group: 'g1' }).history }
    const u = undo(s, hs)!; expect(u.site).toEqual(s0); expect(redo(u.site, u.history)!.site).toEqual(s)
  })
  it('makes one step from a dragged slider', () => { let s = base(), hs = emptyHistory(); for (let i = 20; i < 40; i++) { const r = applyOps(s, [{ op: 'style', id: 'title', on: 'base', set: { fontSize: `${i}px` } }], you); s = r.site; hs = record(hs, { label: 's', by: 'you', ops: r.ops, inverse: r.inverse, at: 1000 + i * 20 }).history } expect(hs.done.length).toBe(1); expect(undo(s, hs)!.site).toEqual(base()) })
})

describe('credits', () => {
  it('never charges twice or more than agreed', () => { const a = hold(newWallet(), 30, 'x'); expect(left(a.wallet)).toBe(570); const b = settle(a.wallet, a.id, 99); expect(left(b)).toBe(570); expect(left(settle(b, a.id, 30))).toBe(570) })
  it('gives everything back on failure', () => { const a = hold(newWallet(), 30, 'x'); expect(left(settle(a.wallet, a.id, 0))).toBe(600) })
  it('blocks jobs over the limit or the balance', () => { expect(() => hold(newWallet(), 401, 'x')).toThrow(/limit/); expect(() => hold({ ...newWallet(), allowance: 10 }, 11, 'x')).toThrow(/have 10/) })
  it('starts fresh each month', () => { const jan = Date.UTC(2027, 0, 5); const w = settle(hold(newWallet(jan), 30, 'x', jan).wallet, hold(newWallet(jan), 30, 'x', jan).id, 30, jan); expect(left(openWallet(w, Date.UTC(2027, 1, 1)))).toBe(600) })
})

const people: Collection = { id: 'people', name: 'People', access: 'private', seed: [], fields: [{ key: 'name', label: 'Name', kind: 'text', required: true }, { key: 'email', label: 'Email', kind: 'email', required: false }, { key: 'age', label: 'Age', kind: 'number', required: false }] }
describe('data', () => {
  it('checks answers and drops extras', () => { expect(readValues(people, { name: 'A', age: '3', admin: 'yes' })).toEqual({ ok: true, values: { name: 'A', age: 3 } }); for (const bad of [{}, { name: 'A', email: 'nope' }, { name: 'A', age: 'x' }, null, 'x']) expect(readValues(people, bad).ok).toBe(false) })
  it('keeps private tables private and visitors apart', () => { const rows = ['a', 'b'].map((visitor, i): Row => ({ id: visitor, project: 'p', env: 'live', table: 'people', at: i, visitor, values: { name: visitor } })); expect(visibleRows(people, rows, 'a')).toEqual([]); expect(visibleRows({ ...people, access: 'visitor' }, rows, 'a')).toEqual([{ name: 'a' }]); expect(visibleRows({ ...people, access: 'public' }, rows, 'a').length).toBe(2) })
  it('defuses spreadsheet formulas', () => expect(toCsv(people, [{ id: 'x', project: 'p', env: 'live', table: 'people', at: 0, visitor: 'v', values: { name: '=HYPERLINK("x")' } }])).toContain(`"'=HYPERLINK(""x"")"`))
})

describe('rules', () => {
  const run = (s: string, vars = {}) => evalExpr(parseExpr(s), { vars, item: null, rows: () => [{ n: 2 }, { n: 4 }] })
  it('writes prices like prices', () => { expect(run('money(3.5)')).toBe('3.50') })
  it('does maths in the right order', () => { expect(run('2 + 3 * 4')).toBe(14); expect(run('10 - 3 - 2')).toBe(5); expect(run("avg('x', 'n')")).toBe(3); expect(run("clock(time('07:30') + 40 + 60)")).toBe('9:10 am') })
  it('cannot reach anything outside', () => { for (const s of ['constructor(1)', 'toString()', 'window[0]', 'a = 1', '`x`', 'x => 1', '('.repeat(60) + '1']) expect(() => run(s)).toThrow(); expect(run('constructor')).toBe(''); expect(run('item.constructor')).toBe('') })
  it('fills templates', () => expect(runTemplate(parseTemplate('Hi {{name}}!'), { vars: { name: 'Jo' }, item: null, rows: () => [] })).toBe('Hi Jo!'))
})

describe('drawing', () => {
  it('escapes everything a person can type', () => { const s = applyOps(base(), [{ op: 'props', id: 'title', set: { text: '<img src=x onerror=alert(1)>"\'' } }], you).site; const p = render(s); expect(p.html).not.toContain('<img src=x'); expect(p.html).toContain('&lt;img') })
  it('exports files that cannot break out of their script', () => { const s = applyOps(base(), [{ op: 'props', id: 'title', set: { text: '{{name}}</script><script>x' } }], you).site; const f = exportSite(s, {}); expect(f['data.js']).not.toContain('</script'); expect(f['index.html']).toContain("default-src 'none'") })
  it('seals the preview', () => { const x = shell('abc'); expect(x).toContain("script-src 'nonce-abc'"); expect(x.match(/<\/script>/g)!.length).toBe(1); expect(x).not.toMatch(/^export /m) })
})

describe('safety check', () => {
  it('finds keys', () => { expect(findSecret('sk-ant-api03-abcdefghijklmnop')).toBeTruthy(); expect(findSecret('hello')).toBeUndefined() })
  it('stops a leaked key, a dead button and sample text', () => { const s = applyOps(base(), [{ op: 'props', id: 'sub', set: { text: 'AKIAABCDEFGHIJKLMNOP' } }, { op: 'logic', id: 'go', set: { action: null } }, { op: 'props', id: 'title', set: { sample: true } }], ai).site; const f = safetyCheck(s).filter((x) => x.level === 'stop').map((x) => x.say).join(); expect(f).toMatch(/AWS/); expect(f).toMatch(/does nothing/); expect(f).toMatch(/sample/) })
  it('your own words stop being sample', () => { const s = applyOps(base(), [{ op: 'props', id: 'title', set: { sample: true } }], ai).site; expect(applyOps(s, [{ op: 'props', id: 'title', set: { text: 'Mine' } }], you).site.nodes.title.sample).toBeUndefined() })
  it('notices links broken by a delete', () => { const s = applyOps(base(), [{ op: 'remove', id: 'title' }], you).site; expect(brokenLogic(s).map((b) => b.id)).toEqual(['go']) })
})

const seen = (id: string, o: Partial<Seen> = {}): Seen => ({ id, x: 20, y: { title: 0, sub: 100, go: 200 }[id] ?? 0, w: 300, h: 48, fs: 16, lh: 24, fw: 400, ls: 0, align: 'left', font: 'a', color: [17, 17, 17, 1], bg: [255, 255, 255], chars: 10, lines: 1, tap: id === 'go', cut: false, opacity: 1, ...o })
const snap = (o: Record<string, Partial<Seen>> = {}, extra: Partial<Snapshot> = {}): Snapshot => ({ rev: 1, page: 'home', width: 1200, height: 800, docWidth: 1200, nodes: ['title', 'sub', 'go'].map((id) => seen(id, { ...(id === 'title' ? { fs: 48, lh: 54 } : {}), ...o[id] })), ...extra })
describe('design critic', () => {
  const after = (op: Op): { before: Site; after: Site; ops: Op[] } => { const b = base(); const r = applyOps(b, [op], you); return { before: b, after: r.site, ops: r.ops } }
  it('says bad, and its fix is a real change', () => { const a = after({ op: 'style', id: 'title', on: 'base', set: { color: '#f5f5f5' } }); const v = judge({ ...a, was: snap(), now: snap({ title: { color: [245, 245, 245, 1] } }) }); expect(v.mood).toBe('bad'); expect(v.score).toBeLessThan(v.was); expect(() => applyOps(a.after, v.fix!, you)).not.toThrow() })
  it('fixes a colour everywhere, but a size only where it breaks', () => { const a = after({ op: 'style', id: 'title', on: 'base', set: { color: '#f5f5f5' } }); const on = (o: Record<string, Partial<Seen>>) => (judge({ ...a, was: snap({}, { width: 390, docWidth: 390 }), now: snap(o, { width: 390, docWidth: 390 }) }).fix![0] as { on: string }).on; expect(on({ title: { color: [245, 245, 245, 1] } })).toBe('base'); expect(on({ sub: { fs: 9 } })).toBe('phone') })
  it('says good when it got better', () => { const a = after({ op: 'style', id: 'sub', on: 'base', set: { fontSize: '16px' } }); expect(judge({ ...a, was: snap({ sub: { fs: 9 } }), now: snap() }).mood).toBe('good') })
  it('notices the only button going', () => expect(judge({ ...after({ op: 'remove', id: 'go' }), was: snap(), now: snap() }).say).toMatch(/main button/))
  it('notices sideways scrolling', () => expect(judge({ ...after({ op: 'style', id: 'sub', on: 'base', set: { width: '2000px' } }), was: snap(), now: snap({ sub: { w: 2000 } }, { docWidth: 2020 }) }).say).toMatch(/sideways/))
  it('stays calm when nothing broke', () => expect(judge({ ...after({ op: 'props', id: 'sub', set: { text: 'New words' } }), was: snap(), now: snap() }).mood).toBe('fine'))
})

describe('projects', () => {
  it('survives saving and loading', () => { const p = newProject('hello', 'rose', 'bud', 'custom'); expect(readProject(JSON.parse(JSON.stringify(p)))).toEqual(p) })
  it('comes back safely from a tab closed mid-build', () => expect(readProject({ ...newProject('x', 'rose', 'bud', 'custom'), phase: 'building' }).phase).toBe('plan'))
  it('refuses bad files and impossible jumps', () => { for (const x of [null, 3, {}, { schema: 9 }]) expect(() => readProject(x)).toThrow(); expect(() => go('talk', 'studio')).toThrow() })
  it('remixes without the private parts', () => { const r = remix({ ...newProject('x', 'rose', 'bud', 'custom'), live: { at: 1, version: 'v', site: emptySite('x') } }); expect(r.live).toBeNull(); expect(() => readProject(r)).not.toThrow() })
  it('writes a real zip', async () => { const b = new Uint8Array(await zip({ 'a.txt': 'hi' }).arrayBuffer()); expect([...b.slice(0, 4)]).toEqual([0x50, 0x4b, 3, 4]) })
})

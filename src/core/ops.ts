import { LIMITS, LOGIC_KEYS, nodeSchema, opSchema, PROP_KEYS, siteSchema, uid, type Op, type Site, type SiteNode } from './schema'
import { styleOk, type Style } from './style'
import { ancestors, blankNode, canHold, structureErrors, subtree } from './site'

/**
 * The one door every change goes through, whoever makes it.
 * A batch lands completely or not at all, and always comes with its own undo.
 */
export interface OpContext { by: 'you' | 'ai' | 'system'; /** design: looks and words only. build: anything. */ scope: 'design' | 'build' }
export class OpError extends Error { constructor(public code: 'locked' | 'logic' | 'missing' | 'invalid', message: string, public node?: string) { super(message) } }

const hasLogic = (n: SiteNode) => LOGIC_KEYS.some((k) => n[k] !== undefined)

export function applyOps(site: Site, raw: unknown[], ctx: OpContext): { site: Site; ops: Op[]; inverse: Op[] } {
  if (raw.length > LIMITS.ops) throw new OpError('invalid', 'That is too many changes at once.')
  const ops = raw.map((r) => {
    const p = opSchema.safeParse(r)
    if (!p.success) throw new OpError('invalid', p.error.issues[0]?.message ?? 'That change is not valid.')
    return p.data
  })
  let s: Site = { ...site, nodes: { ...site.nodes }, pages: [...site.pages], collections: [...site.collections], vars: { ...site.vars } }
  const inverse: Op[] = []
  const get = (id: string) => { const n = s.nodes[id]; if (!n) throw new OpError('missing', "That part isn't there any more.", id); return n }
  const put = (n: SiteNode) => { s.nodes[n.id] = n }
  const logicStop = () => { if (ctx.scope === 'design' && ctx.by !== 'system') throw new OpError('logic', 'That changes how it works, not how it looks. Switch to Build.') }
  const free = (id: string, deep = false) => {
    if (ctx.by === 'system') return
    const hit = [get(id), ...ancestors(s, id), ...(deep ? subtree(s, id) : [])].find((n) => n.locked)
    if (hit) throw new OpError('locked', `${hit.name} is locked. Unlock it first.`, hit.id)
  }
  const attach = (id: string, parent: string, index: number) => {
    const p = get(parent); const kids = [...p.children]; const at = Math.min(index, kids.length)
    kids.splice(at, 0, id); put({ ...p, children: kids }); return at
  }
  const detach = (id: string) => { const n = get(id); const p = get(n.parent!); const i = p.children.indexOf(id); put({ ...p, children: p.children.filter((c) => c !== id) }); return { parent: p.id, index: i } }
  const addNodes = (nodes: SiteNode[]) => { for (const n of nodes) { if (s.nodes[n.id]) throw new OpError('invalid', `There is already a part called ${n.id}.`, n.id); if (ctx.by === 'ai' && n.locked) throw new OpError('locked', 'Only you can lock things.'); put(n) } }

  for (const op of ops) switch (op.op) {
    case 'insert': {
      if (op.nodes.some(hasLogic)) logicStop()
      const p = get(op.parent); if (p.locked || ancestors(s, p.id).some((a) => a.locked)) free(p.id)
      const [root, ...rest] = op.nodes; const why = canHold(p, root); if (why) throw new OpError('invalid', why)
      addNodes([{ ...root, parent: op.parent }, ...rest]); attach(root.id, op.parent, op.index)
      inverse.unshift({ op: 'remove', id: root.id }); break
    }
    case 'remove': {
      const n = get(op.id); if (!n.parent) throw new OpError('invalid', "You can't delete a whole page from here.")
      free(op.id, true); const nodes = subtree(s, op.id)
      if (ctx.by === 'ai' && nodes.some(hasLogic)) logicStop()
      const { parent, index } = detach(op.id); for (const k of nodes) delete s.nodes[k.id]
      inverse.unshift({ op: 'insert', parent, index, nodes }); break
    }
    case 'move': {
      const n = get(op.id); if (!n.parent) throw new OpError('invalid', "Pages can't be moved into things.")
      free(op.id); free(op.parent)
      if (subtree(s, op.id).some((k) => k.id === op.parent)) throw new OpError('invalid', "You can't put something inside itself.")
      const why = canHold(get(op.parent), n); if (why) throw new OpError('invalid', why)
      const from = detach(op.id); attach(op.id, op.parent, op.index); put({ ...get(op.id), parent: op.parent })
      inverse.unshift({ op: 'move', id: op.id, parent: from.parent, index: from.index }); break
    }
    case 'style': {
      free(op.id); const n = get(op.id); const key = op.on === 'base' ? 'style' : 'phone'
      const next: Record<string, string> = { ...n[key] }; const back: Record<string, string | null> = {}
      for (const [k, v] of Object.entries(op.set)) {
        if (v !== null && !styleOk(k, v)) throw new OpError('invalid', `${v} isn't something I can use for ${k}.`, op.id)
        back[k] = next[k] ?? null; if (v === null) delete next[k]; else next[k] = v
      }
      put({ ...n, [key]: next as Style }); inverse.unshift({ op: 'style', id: op.id, on: op.on, set: back }); break
    }
    case 'props': case 'logic': {
      const allowed: readonly string[] = op.op === 'props' ? PROP_KEYS : LOGIC_KEYS; const keys = Object.keys(op.set)
      const wrong = keys.find((k) => !allowed.includes(k)); if (wrong) throw new OpError('invalid', `${wrong} can't be changed like that.`)
      if (op.op === 'logic') logicStop()
      if (keys.includes('locked')) { if (ctx.by === 'ai') throw new OpError('locked', 'Only you can lock and unlock things.') } else free(op.id)
      const n = get(op.id); const next: Record<string, unknown> = { ...n }; const back: Record<string, unknown> = {}
      for (const k of keys) { back[k] = (n as Record<string, unknown>)[k] ?? null; if (op.set[k] === null || op.set[k] === undefined) delete next[k]; else next[k] = op.set[k] }
      // Changed words are yours now, not a sample.
      if (op.op === 'props' && ctx.by === 'you' && n.sample && (keys.includes('text') || keys.includes('src'))) { back.sample = true; delete next.sample }
      const p = nodeSchema.safeParse(next); if (!p.success) throw new OpError('invalid', p.error.issues[0].message, op.id)
      put(p.data); inverse.unshift({ op: op.op, id: op.id, set: back }); break
    }
    case 'theme': inverse.unshift({ op: 'theme', theme: s.theme }); s = { ...s, theme: op.theme }; break
    case 'page.add': {
      logicStop(); if (s.pages.some((p) => p.id === op.page.id)) throw new OpError('invalid', 'That page already exists.')
      addNodes(op.nodes?.length ? op.nodes : [blankNode(op.page.root, 'page', op.page.title, null)])
      s.pages.splice(Math.min(op.index, s.pages.length), 0, op.page); inverse.unshift({ op: 'page.remove', id: op.page.id }); break
    }
    case 'page.remove': {
      logicStop(); const i = s.pages.findIndex((p) => p.id === op.id); if (i < 0) throw new OpError('missing', "That page isn't there.")
      if (s.pages.length === 1) throw new OpError('invalid', 'A site needs at least one page.')
      const page = s.pages[i]; free(page.root, true); const nodes = subtree(s, page.root); for (const n of nodes) delete s.nodes[n.id]
      s.pages.splice(i, 1); inverse.unshift({ op: 'page.add', page, index: i, nodes }); break
    }
    case 'page.edit': {
      const i = s.pages.findIndex((p) => p.id === op.id); if (i < 0) throw new OpError('missing', "That page isn't there.")
      const p = s.pages[i]; inverse.unshift({ op: 'page.edit', id: op.id, set: { title: p.title, description: p.description } })
      s.pages[i] = { ...p, title: op.set.title ?? p.title, description: op.set.description ?? p.description }; break
    }
    case 'collection.put': {
      logicStop(); const i = s.collections.findIndex((c) => c.id === op.collection.id)
      inverse.unshift(i < 0 ? { op: 'collection.remove', id: op.collection.id } : { op: 'collection.put', collection: s.collections[i] })
      if (i < 0) s.collections.push(op.collection); else s.collections[i] = op.collection; break
    }
    case 'collection.remove': {
      logicStop(); const c = s.collections.find((x) => x.id === op.id); if (!c) throw new OpError('missing', "That table isn't there.")
      s.collections = s.collections.filter((x) => x.id !== op.id); inverse.unshift({ op: 'collection.put', collection: c }); break
    }
    case 'var': {
      logicStop(); inverse.unshift({ op: 'var', name: op.name, value: s.vars[op.name] ?? null })
      if (op.value === null) delete s.vars[op.name]; else s.vars[op.name] = op.value; break
    }
    case 'replace': {
      if (ctx.by === 'ai') throw new OpError('invalid', 'The AI may not replace a whole site at once.')
      inverse.unshift({ op: 'replace', site: s }); s = structuredClone(op.site); break
    }
  }
  const bad = structureErrors(s); if (bad.length) throw new OpError('invalid', bad[0])
  return { site: s, ops, inverse }
}

/** Reads a site from outside (a file, an import, a model) and refuses anything unsafe. */
export function readSite(input: unknown): Site {
  const p = siteSchema.safeParse(input)
  if (!p.success) throw new OpError('invalid', `This site file is damaged: ${p.error.issues[0].message}`)
  const bad = structureErrors(p.data); if (bad.length) throw new OpError('invalid', `This site file is damaged: ${bad[0]}`)
  return p.data
}

/** A copy of a part with fresh ids. Links between its own pieces keep working. */
export function copyNodes(site: Site, id: string): SiteNode[] {
  const nodes = subtree(site, id); const map = new Map(nodes.map((n) => [n.id, uid('c')])); const to = (x: string) => map.get(x) ?? x
  return nodes.map((n) => ({
    ...n, id: to(n.id), parent: n.parent && to(n.parent), children: n.children.map(to), locked: undefined,
    ...(n.action ? { action: n.action.map((a) => ('node' in a ? { ...a, node: to(a.node) } : a)) } : {}),
  })).map((n) => { const { locked: _, ...rest } = n; return rest as SiteNode })
}

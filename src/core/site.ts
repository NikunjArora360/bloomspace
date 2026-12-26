import { parseTemplate, exprCollections, parseExpr } from '../runtime/expr.js'
import { isContainer, LIMITS, type Site, type SiteNode, type Theme } from './schema'

export const PLAIN_THEME: Theme = {
  colors: { bg: '#ffffff', surface: '#f4f4f4', text: '#111111', muted: '#555555', accent: '#111111', onAccent: '#ffffff', line: '#d0d0d0' },
  heading: 'sans', body: 'sans', radius: 6, scale: 1.3, space: 1,
}

export const blankNode = (id: string, type: SiteNode['type'], name: string, parent: string | null): SiteNode => ({ id, type, name, parent, children: [], style: {}, phone: {} })

export function emptySite(name: string): Site {
  return {
    version: 1, name, theme: PLAIN_THEME, frame: { top: 'frame-top', bottom: 'frame-bottom' },
    pages: [{ id: 'home', title: 'Home', path: '/', description: '', root: 'root-home' }],
    nodes: { 'frame-top': blankNode('frame-top', 'page', 'Top of every page', null), 'frame-bottom': blankNode('frame-bottom', 'page', 'Bottom of every page', null), 'root-home': blankNode('root-home', 'page', 'Home', null) },
    collections: [], vars: {},
  }
}

export const roots = (s: Site) => [s.frame.top, ...s.pages.map((p) => p.root), s.frame.bottom]

/** The node and everything inside it, parents first. */
export function subtree(site: Site, id: string): SiteNode[] {
  const n = site.nodes[id]; if (!n) return []
  return [n, ...n.children.flatMap((c) => subtree(site, c))]
}
export function ancestors(site: Site, id: string): SiteNode[] {
  const out: SiteNode[] = []; let p = site.nodes[id]?.parent
  while (p && site.nodes[p] && out.length <= LIMITS.depth + 2) { out.push(site.nodes[p]); p = site.nodes[p].parent }
  return out
}
/** Page id a node lives on, or null when it is on every page. */
export function pageOf(site: Site, id: string): string | null {
  const chain = ancestors(site, id); const root = chain.length ? chain[chain.length - 1].id : id
  return site.pages.find((p) => p.root === root)?.id ?? null
}
export const pageNodes = (site: Site, pageId: string) => {
  const p = site.pages.find((x) => x.id === pageId)
  return p ? [site.frame.top, p.root, site.frame.bottom].flatMap((r) => subtree(site, r)) : []
}

export function canHold(parent: SiteNode, child: SiteNode): string | null {
  if (!isContainer(parent.type)) return `${parent.name} can't hold other things.`
  if (child.type === 'page') return "A page can't go inside something else."
  if (parent.type === 'page' && child.type !== 'section') return 'Only whole sections sit directly on a page.'
  if (parent.type !== 'page' && child.type === 'section') return 'A section belongs directly on the page.'
  return null
}

/** Structure must always hold. A broken structure is never saved. */
export function structureErrors(site: Site): string[] {
  const err: string[] = []; const seen = new Set<string>()
  if (Object.keys(site.nodes).length > LIMITS.nodes) err.push('This site has too many parts.')
  const walk = (id: string, parent: string | null, depth: number, inForm: boolean) => {
    const n = site.nodes[id]
    if (!n) return void err.push(`Missing part ${id}`)
    if (seen.has(id)) return void err.push(`${id} appears twice`)
    seen.add(id)
    if (n.id !== id || n.parent !== parent) err.push(`${id} has the wrong parent`)
    if (depth > LIMITS.depth) return void err.push('Too many layers inside each other.')
    if (n.children.length && !isContainer(n.type)) err.push(`${n.name} can't hold other things.`)
    if (n.type === 'form' && inForm) err.push("A form can't go inside a form.")
    if (n.action?.some((a) => a.do === 'submit') && n.type !== 'form') err.push(`Only a form can send answers.`)
    for (const c of n.children) { const k = site.nodes[c]; if (k) { const why = canHold(n, k); if (why) err.push(why) } walk(c, id, depth + 1, inForm || n.type === 'form') }
  }
  roots(site).forEach((r) => { if (site.nodes[r]?.type !== 'page') err.push(`${r} is not a page`); walk(r, null, 0, false) })
  for (const id of Object.keys(site.nodes)) if (!seen.has(id)) err.push(`${id} is not on any page`)
  if (new Set(site.pages.map((p) => p.id)).size !== site.pages.length || new Set(site.pages.map((p) => p.path)).size !== site.pages.length) err.push('Two pages share a name.')
  if (new Set(site.collections.map((c) => c.id)).size !== site.collections.length) err.push('Two tables share a name.')
  return err
}

export interface Broken { id: string; say: string }
/** Things that are allowed to exist but don't work: dead links, missing tables. */
export function brokenLogic(site: Site): Broken[] {
  const out: Broken[] = []; const pages = new Set(site.pages.map((p) => p.id)); const tables = new Map(site.collections.map((c) => [c.id, c]))
  for (const n of Object.values(site.nodes)) {
    const bad = (say: string) => out.push({ id: n.id, say })
    if (n.href?.startsWith('page:') && !pages.has(n.href.slice(5))) bad(`"${n.text ?? n.name}" links to a page that doesn't exist.`)
    for (const a of n.action ?? []) {
      if (a.do === 'navigate' && !pages.has(a.page)) bad(`"${n.text ?? n.name}" goes to a page that doesn't exist.`)
      if ((a.do === 'scroll' || a.do === 'toggle') && !site.nodes[a.node]) bad(`"${n.text ?? n.name}" points at something that was deleted.`)
      if (a.do === 'submit') {
        const t = tables.get(a.collection)
        if (!t) bad(`${n.name} saves to a table that doesn't exist.`)
        else {
          const keys = new Set(subtree(site, n.id).filter((x) => x.type === 'input').map((x) => x.field))
          for (const f of t.fields) if (f.required && !keys.has(f.key)) bad(`${n.name} never asks for "${f.label}", so nothing can be saved.`)
        }
      }
    }
    if (n.repeat && !tables.has(n.repeat.from)) bad(`${n.name} lists a table that doesn't exist.`)
    const names: string[] = []
    try { if (n.when) exprCollections(parseExpr(n.when), names); if (n.text?.includes('{{')) for (const p of parseTemplate(n.text)) if (typeof p !== 'string') exprCollections(p, names) } catch { bad(`${n.name} has a rule that doesn't make sense.`) }
    for (const t of names) if (!tables.has(t)) bad(`${n.name} counts a table that doesn't exist.`)
    if (n.type === 'button' && !n.action?.length && !n.href && !inForm(site, n.id)) bad(`"${n.text ?? n.name}" is a button that does nothing.`)
    if (n.type === 'link' && !n.href && !n.action?.length) bad(`"${n.text ?? n.name}" is a link to nowhere.`)
  }
  return out
}
export const inForm = (site: Site, id: string) => ancestors(site, id).some((a) => a.type === 'form')

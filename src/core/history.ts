import { applyOps } from './ops'
import { uid, type Op, type Site } from './schema'

/** Undo and redo. Everything from one AI turn shares a group, so one click undoes all of it. */
export interface Commit { id: string; at: number; label: string; by: 'you' | 'ai' | 'system'; group: string; ops: Op[]; inverse: Op[] }
export interface History { done: Commit[]; undone: Commit[] }
const MAX = 300
export const emptyHistory = (): History => ({ done: [], undone: [] })

const mergeable = (a: Commit, b: Commit) => {
  const x = a.ops[0], y = b.ops[0]
  if (a.by !== 'you' || b.by !== 'you' || a.ops.length !== 1 || b.ops.length !== 1 || b.at - a.at > 900) return false
  if (x.op !== 'style' || y.op !== 'style') return false
  return x.id === y.id && x.on === y.on && Object.keys(x.set).sort().join() === Object.keys(y.set).sort().join()
}

export function record(h: History, c: Omit<Commit, 'id' | 'at' | 'group'> & { group?: string; at?: number }): { history: History; commit: Commit } {
  const commit: Commit = { ...c, id: uid('e'), at: c.at ?? Date.now(), group: c.group ?? uid('g') }
  const last = h.done.at(-1)
  // Dragging a slider makes one undo step, not fifty.
  if (last && !h.undone.length && mergeable(last, commit)) { const merged = { ...commit, inverse: last.inverse, group: last.group }; return { history: { done: [...h.done.slice(0, -1), merged], undone: [] }, commit: merged } }
  return { history: { done: [...h.done, commit].slice(-MAX), undone: [] }, commit }
}

const system = { by: 'system', scope: 'build' } as const
export function undo(site: Site, h: History): { site: Site; history: History; label: string } | null {
  const last = h.done.at(-1); if (!last) return null
  const done = [...h.done]; const undone = [...h.undone]; let s = site
  while (done.length && done.at(-1)!.group === last.group) { const c = done.pop()!; s = applyOps(s, c.inverse, system).site; undone.push(c) }
  return { site: s, history: { done, undone }, label: last.label }
}
export function redo(site: Site, h: History): { site: Site; history: History; label: string } | null {
  const next = h.undone.at(-1); if (!next) return null
  const done = [...h.done]; const undone = [...h.undone]; let s = site
  while (undone.length && undone.at(-1)!.group === next.group) { const c = undone.pop()!; s = applyOps(s, c.ops, system).site; done.push(c) }
  return { site: s, history: { done, undone }, label: next.label }
}

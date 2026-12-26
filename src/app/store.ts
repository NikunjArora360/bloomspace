import type { Row } from '../core/data'
import { newWallet, openWallet, walletSchema, type Wallet } from '../core/credits'
import { readProject, type Project } from '../core/project'
import { uid } from '../core/schema'

/** Everything is saved in this browser. Swapping this one file for a server is the whole migration. */
export interface Summary { id: string; name: string; updatedAt: number; phase: string; live: boolean; model: string }
export interface Happened { id: string; project: string; at: number; env: 'build' | 'test' | 'live'; say: string }

let opening: Promise<IDBDatabase> | null = null
const db = () => (opening ??= new Promise((ok, no) => {
  const r = indexedDB.open('bloomspace', 1)
  r.onupgradeneeded = () => {
    const d = r.result; d.createObjectStore('projects', { keyPath: 'id' }); d.createObjectStore('meta')
    d.createObjectStore('rows', { keyPath: 'id' }).createIndex('project', 'project'); d.createObjectStore('events', { keyPath: 'id' }).createIndex('project', 'project')
  }
  r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); opening = null }; ok(r.result) }
  r.onerror = () => { opening = null; no(r.error) }
}))
async function tx<T>(stores: string[], mode: IDBTransactionMode, run: (t: IDBTransaction, done: (v: T) => void) => void): Promise<T> {
  const d = await db()
  return new Promise((ok, no) => { const t = d.transaction(stores, mode); let out: T; let why: unknown; t.oncomplete = () => ok(out); t.onabort = () => no(why ?? t.error ?? new Error('Could not save.')); try { run(t, (v) => { out = v }) } catch (e) { why = e; t.abort() } })
}
const wants = <T>(r: IDBRequest<T>, then: (v: T) => void) => { r.onsuccess = () => then(r.result) }

const channel = 'BroadcastChannel' in globalThis ? new BroadcastChannel('bloomspace') : null
export type News = { type: 'rows' | 'project' | 'wallet'; id: string }
export const tell = (n: News) => channel?.postMessage(n)
export const listen = (fn: (n: News) => void) => { const h = (e: MessageEvent) => fn(e.data); channel?.addEventListener('message', h); return () => channel?.removeEventListener('message', h) }

export const saveProject = async (p: Project) => { await tx<void>(['projects'], 'readwrite', (t) => { t.objectStore('projects').put(p) }); tell({ type: 'project', id: p.id }) }
export async function loadProject(id: string): Promise<Project | null> { const raw = await tx<unknown>(['projects'], 'readonly', (t, d) => wants(t.objectStore('projects').get(id), d)); return raw ? readProject(raw) : null }
export async function listProjects(): Promise<Summary[]> {
  const all = await tx<Project[]>(['projects'], 'readonly', (t, d) => wants(t.objectStore('projects').getAll(), d))
  return all.map((p) => ({ id: p.id, name: p.name, updatedAt: p.updatedAt, phase: p.phase, live: !!p.live, model: p.model })).sort((a, b) => b.updatedAt - a.updatedAt)
}
const wipe = (t: IDBTransaction, store: string, project: string, keep: (v: { env?: string }) => boolean = () => false) => { const r = t.objectStore(store).index('project').openCursor(project); r.onsuccess = () => { const c = r.result; if (c) { if (!keep(c.value)) c.delete(); c.continue() } } }
export const deleteProject = (id: string) => tx<void>(['projects', 'rows', 'events'], 'readwrite', (t) => { t.objectStore('projects').delete(id); wipe(t, 'rows', id); wipe(t, 'events', id) })

const MAX_ROWS = 5000
export async function addRow(r: Omit<Row, 'id' | 'at'>): Promise<Row> {
  const row: Row = { ...r, id: uid('r'), at: Date.now() }
  await tx<void>(['rows'], 'readwrite', (t) => { const s = t.objectStore('rows'); wants(s.index('project').count(r.project), (n) => { if (n >= MAX_ROWS) t.abort(); else s.put(row) }) }); tell({ type: 'rows', id: r.project }); return row
}
export const rowsOf = (project: string) => tx<Row[]>(['rows'], 'readonly', (t, d) => wants(t.objectStore('rows').index('project').getAll(project), d)).then((l) => l.sort((a, b) => a.at - b.at))
export const putRow = async (r: Row) => { await tx<void>(['rows'], 'readwrite', (t) => { t.objectStore('rows').put(r) }); tell({ type: 'rows', id: r.project }) }
export const deleteRow = async (r: Row) => { await tx<void>(['rows'], 'readwrite', (t) => { t.objectStore('rows').delete(r.id) }); tell({ type: 'rows', id: r.project }) }
export const clearTest = async (project: string) => { await tx<void>(['rows'], 'readwrite', (t) => wipe(t, 'rows', project, (r) => r.env !== 'test')); tell({ type: 'rows', id: project }) }

export const logEvent = async (project: string, env: Happened['env'], say: string) => { await tx<void>(['events'], 'readwrite', (t) => { t.objectStore('events').put({ id: uid('v'), project, at: Date.now(), env, say: say.slice(0, 300) }) }); tell({ type: 'rows', id: project }) }
export const eventsOf = (project: string) => tx<Happened[]>(['events'], 'readonly', (t, d) => wants(t.objectStore('events').index('project').getAll(project), d)).then((l) => l.sort((a, b) => b.at - a.at).slice(0, 300))

/** Read, change and save in one step, so two tabs can never spend the same credits. */
export const changeWalletQuietly = async (fn: (w: Wallet) => Wallet): Promise<Wallet> => {
  let bad: unknown
  const w = await tx<Wallet>(['meta'], 'readwrite', (t, d) => { const s = t.objectStore('meta'); wants(s.get('wallet'), (raw) => { try { const p = walletSchema.safeParse(raw); const next = fn(openWallet(p.success ? p.data : newWallet())); s.put(next, 'wallet'); d(next) } catch (e) { bad = e; t.abort() } }) }).catch((e) => { throw bad ?? e })
  return w
}
export const changeWallet = async (fn: (w: Wallet) => Wallet) => { const w = await changeWalletQuietly(fn); tell({ type: 'wallet', id: '' }); return w }

/** Only one tab may change a project. The others watch. */
export function claim(id: string, steal: boolean, lost: () => void): Promise<{ ok: boolean; release: () => void }> {
  if (!navigator.locks) return Promise.resolve({ ok: true, release: () => {} })
  return new Promise((done) => {
    let release = () => {}; const kept = new Promise<void>((r) => { release = r })
    navigator.locks.request(`bloomspace:${id}`, steal ? { steal: true } : { ifAvailable: true }, (l) => { done({ ok: !!l, release }); return l ? kept : undefined }).catch(lost)
  })
}
export const visitorId = () => { try { return (localStorage.bloomVisitor ??= uid('v')) } catch { return 'v-unknown' } }

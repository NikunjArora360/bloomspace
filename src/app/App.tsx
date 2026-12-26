import { Component, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { BuildSpace } from './Build'
import First, { prefill } from './First'
import { Frame } from './frame'
import { accept, rowsFor, Session, type State } from './session'
import { DataSpace, FilesSpace, IdeaSpace, RoadmapSpace } from './Spaces'
import * as store from './store'
import { DEMOS } from '../brain/demos'
import { credits, left, used } from '../core/credits'
import { IDEA_CREDITS, MODELS, price, TEST_CREDITS } from '../core/models'
import { readProject, remix, type Project } from '../core/project'
import { safeHref, uid } from '../core/schema'

const goTo = (h: string) => { location.hash = h }
const SPACES = ['Idea', 'Build', 'Data', 'Files', 'Roadmap'] as const

class Net extends Component<{ children: ReactNode }, { bad: Error | null }> {
  state = { bad: null as Error | null }; static getDerivedStateFromError(bad: Error) { return { bad } }
  render() { return this.state.bad ? <div className="home"><h1>That broke. My fault.</h1><p>Your work is saved. {this.state.bad.message}</p><button onClick={() => location.reload()}>Reload</button></div> : this.props.children }
}

/** Everything you've made, and the four demo prompts. Reached from inside a project, or at #/projects. */
function Projects() {
  const [list, setList] = useState<store.Summary[]>([]); const [say, setSay] = useState(''); const [sure, setSure] = useState('')
  const load = () => void store.listProjects().then(setList, () => setSay("This browser won't let me save. Private windows sometimes do that.")); useEffect(() => { load(); return store.listen(load) }, [])
  const bring = async (f: File) => { try { if (f.size > 60_000_000) throw new Error('That file is too big.'); const p = readProject(JSON.parse(await f.text())); const q: Project = { ...p, id: uid('p'), live: null, updatedAt: Date.now() }; await store.saveProject(q); goTo(`#/p/${q.id}`) } catch (e) { setSay(e instanceof SyntaxError ? 'That is not a Bloomspace file.' : (e as Error).message) } }
  return <main className="home"><div className="row"><h1 className="grow">Your projects</h1><button className="main" onClick={() => goTo('')}>Start something new</button></div>{say && <p role="alert"><b>{say}</b></p>}
    <section className="col"><div className="row"><span className="grow" /><label className="in">Open a saved copy <input type="file" accept=".json,application/json" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void bring(f) }} /></label></div>{!list.length && <p className="dim">Nothing yet. It starts with one sentence.</p>}
      {list.map((p) => <div className="row box" key={p.id}><button className="link grow" onClick={() => goTo(`#/p/${p.id}`)}><b>{p.name}</b></button><span className="dim">{p.live ? 'Live. ' : ''}{p.phase === 'studio' ? 'Built' : 'Still talking'}, {new Date(p.updatedAt).toLocaleDateString()}</span><button onClick={() => void store.loadProject(p.id).then(async (x) => { if (x) { const r = remix(x); await store.saveProject(r); load() } })}>Remix</button>{sure === p.id ? <><button onClick={() => void store.deleteProject(p.id).then(() => { setSure(''); load() })}>Yes, delete it all</button><button onClick={() => setSure('')}>Keep it</button></> : <button onClick={() => setSure(p.id)}>Delete</button>}</div>)}</section>
    <section className="col"><h2>Try one of these</h2><p className="dim">Demo mode. Each model has one site it knows how to build. No API, no cost.</p>{DEMOS.map((d) => <button key={d.id} style={{ textAlign: 'left' }} onClick={() => prefill({ text: d.prompt, model: d.model, effort: d.effort })}><b>{MODELS[d.model].name}: {d.title}</b><br /><span className="dim">{d.prompt}</span></button>)}</section></main>
}

function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) { const r = useRef<HTMLDialogElement>(null); useEffect(() => { r.current?.showModal() }, []); return <dialog ref={r} onClose={close} aria-label={title}><div className="col"><div className="row"><h2 className="grow">{title}</h2><button onClick={() => r.current?.close()}>Close</button></div>{children}</div></dialog> }

function Publish({ s, st, close, show }: { s: Session; st: State; close: () => void; show: (id: string) => void }) {
  const p = st.project!; const list = s.findings(); const stops = list.filter((f) => f.level === 'stop'); const samples = Object.values(p.site.nodes).some((n) => n.sample); const url = `${location.origin}${location.pathname}#/live/${p.id}`; const behind = s.liveIsBehind(); const stale = p.tested && p.tested.rev !== p.rev
  return <Dialog title="Safety check" close={close}>{!list.length && <p>Nothing scary. It's ready for strangers.</p>}{list.map((f, i) => <div className="row" key={i}><b>{f.level === 'stop' ? 'Must fix' : 'Look at'}</b><span className="grow">{f.say}</span>{f.id && p.site.nodes[f.id] && <button onClick={() => show(f.id!)}>Show me</button>}</div>)}
    {samples && <div className="box col"><p>I wrote some of this site's words and left its pictures empty. If you're happy for strangers to read it as true, say so.</p><div><button onClick={() => s.samplesAreTrue()}>I checked it, keep it</button></div></div>}
    <p className="dim">{!p.tested ? "You haven't pressed Test yet. Up to you." : stale ? 'You changed things since the last test.' : `Tested: ${p.tested.results.filter((r) => r.ok).length} of ${p.tested.results.length} passed.`}</p>
    <div className="row"><button className="main" disabled={stops.length > 0 || !!st.busy || st.readOnly || (!!p.live && !behind)} onClick={() => s.publish()}>{p.live ? (behind ? 'Update the live site' : 'Live site is up to date') : 'Put it live'}</button>{p.live && <><a href={url} target="_blank" rel="noopener">Open the live site</a><button onClick={() => s.unpublish()}>Take it offline</button></>}</div>
    <p className="dim">In demo mode, live means this browser only. A real address needs hosting connected.</p></Dialog>
}

function Project_({ id }: { id: string }) {
  const [s, setS] = useState<Session | null>(null); useEffect(() => { const x = new Session(id); setS(x); void x.open(); return () => x.close() }, [id]); return s ? <Shell s={s} key={id} /> : null
}
function Shell({ s }: { s: Session }) {
  const st = useSyncExternalStore(s.subscribe, s.get); const [space, setSpace] = useState<(typeof SPACES)[number]>('Build'); const [dialog, setDialog] = useState<'publish' | 'credits' | 'test' | null>(null); const probe = useRef<HTMLIFrameElement>(null); const p = st.project; const ready = !!p
  useEffect(() => { if (!ready || !probe.current) return; const f = new Frame(probe.current, s.onProbe); s.attachProbe(f); return () => f.close() }, [s, ready])
  useEffect(() => { const k = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (t.closest('input,textarea,select,dialog') || !(e.ctrlKey || e.metaKey)) return; const c = e.key.toLowerCase(); if (c === 'z') { e.preventDefault(); s.act(e.shiftKey ? 'redo' : 'undo') } if (c === 'y') { e.preventDefault(); s.act('redo') } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [s])
  if (st.missing) return <main className="home"><h1>I can't find that project.</h1><p>{st.notice}</p><button onClick={() => goTo('')}>Start something new</button></main>
  if (!p) return <main className="home"><p>Opening...</p></main>
  const failed = p.tested?.results.filter((r) => !r.ok) ?? []
  return <div className="app"><header className="bar row"><button onClick={() => goTo('')}>Bloomspace</button><button onClick={() => goTo('#/projects')}>Projects</button><input aria-label="Project name" value={p.name} maxLength={80} disabled={st.readOnly} onChange={(e) => s.update((q) => ({ ...q, name: e.target.value || ' ' }))} onBlur={(e) => { if (!e.target.value.trim()) s.update((q) => ({ ...q, name: 'Untitled' })) }} style={{ width: 200, border: 0, fontWeight: 700 }} />
    <nav className="row">{SPACES.map((x) => <button key={x} aria-pressed={space === x} onClick={() => setSpace(x)}>{x}</button>)}</nav><span className="grow" /><span className="dim">{{ saved: 'Saved', saving: 'Saving...', failed: 'Not saved!' }[st.saved]}</span>{st.wallet && <button onClick={() => setDialog('credits')}>{credits(left(st.wallet))}</button>}{p.phase === 'studio' && <>{p.tested && <button onClick={() => setDialog('test')}>Last test</button>}<button onClick={() => { s.replan(); setSpace('Build') }} disabled={!!st.busy || st.readOnly}>Plan again</button><button className="main" onClick={() => setDialog('publish')}>{p.live ? 'Live' : 'Go live'}</button></>}</header>
    {st.readOnly && <div className="bar row"><span className="grow">Open in another tab. You can look, but only one tab can change it.</span><button onClick={() => void s.take(true)}>Work here instead</button></div>}
    <div className="main-area">{space === 'Build' && <BuildSpace s={s} st={st} />}{space === 'Idea' && <IdeaSpace s={s} st={st} open={() => setSpace('Build')} />}{space === 'Data' && <DataSpace s={s} st={st} />}{space === 'Files' && <FilesSpace s={s} st={st} />}{space === 'Roadmap' && <RoadmapSpace s={s} st={st} />}</div>
    {dialog === 'publish' && <Publish s={s} st={st} close={() => setDialog(null)} show={(id) => { setDialog(null); setSpace('Build'); s.setMode('edit'); s.select(id, true) }} />}
    {dialog === 'test' && p.tested && <Dialog title="Last test" close={() => setDialog(null)}><p>{p.tested.results.length - failed.length} of {p.tested.results.length} passed, {new Date(p.tested.at).toLocaleString()}.{p.tested.rev !== p.rev ? ' The site has changed since.' : ''}</p>{[...failed, ...p.tested.results.filter((r) => r.ok)].map((r, i) => <div className="row" key={i}><b>{r.ok ? 'OK' : 'Broken'}</b><span className="grow">{r.say}</span>{r.id && !r.ok && p.site.nodes[r.id] && <button onClick={() => { setDialog(null); setSpace('Build'); s.setMode('edit'); s.select(r.id, true) }}>Show me</button>}</div>)}</Dialog>}
    {dialog === 'credits' && st.wallet && <Dialog title="Credits" close={() => setDialog(null)}><p>{left(st.wallet)} left. {used(st.wallet)} used this month. These are demo credits, no money is involved.</p><p>Idea check {IDEA_CREDITS}. This build {price('build', p.model, p.effort)}. One change {price('edit', p.model, p.effort)}. Test {TEST_CREDITS}. Dragging, clicking and undo are free.</p><label className="in">Never spend more than <input type="number" min={1} max={5000} defaultValue={st.wallet.limit} style={{ width: 80 }} onBlur={(e) => s.setLimit(Number(e.target.value))} /> on one job</label><div><button onClick={() => s.refill()}>Add 600 demo credits</button></div><table><tbody>{[...st.wallet.ledger].reverse().slice(0, 30).map((l) => <tr key={l.id}><td>{new Date(l.at).toLocaleString()}</td><td>{l.label}</td><td>{l.amount}</td></tr>)}</tbody></table></Dialog>}
    {st.notice && <div className="notice" role="status">{st.notice}</div>}<iframe ref={probe} className="probe" title="Design checker" aria-hidden tabIndex={-1} sandbox="allow-scripts allow-forms" style={{ width: 1200 }} /></div>
}

/** The published copy. It only ever sees what was published, and only what a visitor may see. */
function Live({ id }: { id: string }) {
  const el = useRef<HTMLIFrameElement>(null); const [say, setSay] = useState(''); const [title, setTitle] = useState('Site')
  useEffect(() => {
    let f: Frame | null = null; let gone = false; const me = store.visitorId()
    void (async () => {
      const p = await store.loadProject(id).catch(() => null); if (gone) return; if (!p?.live) { setSay("There's nothing live here."); return }
      const { site } = p.live; setTitle(site.name); document.title = site.name; const data = async () => rowsFor(site, await store.rowsOf(id), 'live', me)
      f = new Frame(el.current!, (e) => {
        if (e.t === 'open' && safeHref(e.url)) open(e.url, '_blank', 'noopener,noreferrer')
        if (e.t === 'submit') void (async () => { const r = accept(site, e.table, e.values); if (!r.ok) return f?.saved(e.req, { ok: false, say: r.say }); try { await store.addRow({ project: id, env: 'live', table: e.table, visitor: me, values: r.values }); await store.logEvent(id, 'live', `New answer in ${site.collections.find((c) => c.id === e.table)!.name}`); f?.saved(e.req, { ok: true, data: await data() }) } catch { f?.saved(e.req, { ok: false, say: 'That did not save. Try again.' }) } })()
      }); const first = await data(); if (gone) return; void f.draw({ site, assets: p.assets, mode: 'live', page: 'home', data: first, fresh: true }); void store.logEvent(id, 'live', 'Someone visited')
    })()
    return () => { gone = true; f?.close(); document.title = 'Bloomspace' }
  }, [id])
  return say ? <main className="home"><h1>{say}</h1></main> : <iframe ref={el} title={title} sandbox="allow-scripts allow-forms" style={{ border: 0, width: '100%', height: '100%', display: 'block' }} />
}

function Routes() { const [h, setH] = useState(location.hash); useEffect(() => { const f = () => setH(location.hash); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, []); const [, kind, id] = h.split('/'); return kind === 'p' && id ? <Project_ id={id} key={id} /> : kind === 'live' && id ? <Live id={id} key={id} /> : kind === 'projects' ? <Projects /> : <First /> }
export default function App() { return <Net><Routes /></Net> }

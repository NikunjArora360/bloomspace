import { Component, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Chat, Preview, showsSite, Tools } from './Build'
import { Panel } from './Panel'
import { Icon } from './Icon'
import { Menu } from './Menu'
import { Drawer, useDrawer, type Space } from './Drawer'
import { field } from './field'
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

class Net extends Component<{ children: ReactNode }, { bad: Error | null }> {
  state = { bad: null as Error | null }; static getDerivedStateFromError(bad: Error) { return { bad } }
  render() { return this.state.bad ? <div className="home"><h1>That broke. My fault.</h1><p>Your work is saved. {this.state.bad.message}</p><button onClick={() => location.reload()}>Reload</button></div> : this.props.children }
}

/** Everything you've made, and the four demo prompts. Reached from inside a project, or at #/projects. */
function Projects() {
  const [list, setList] = useState<store.Summary[]>([]); const [say, setSay] = useState(''); const [sure, setSure] = useState(''); const drawer = useDrawer('home')
  const load = () => void store.listProjects().then(setList, () => setSay("This browser won't let me save. Private windows sometimes do that.")); useEffect(() => { load(); return store.listen(load) }, [])
  const bring = async (f: File) => { try { if (f.size > 60_000_000) throw new Error('That file is too big.'); const p = readProject(JSON.parse(await f.text())); const q: Project = { ...p, id: uid('p'), live: null, updatedAt: Date.now() }; await store.saveProject(q); goTo(`#/p/${q.id}`) } catch (e) { setSay(e instanceof SyntaxError ? 'That is not a Bloomspace file.' : (e as Error).message) } }
  return <main className="home list"><Drawer {...drawer} here="projects" /><div className="row"><h1 className="grow">Your projects</h1><label className="button">Open a saved copy<input type="file" className="hide" accept=".json,application/json" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void bring(f) }} /></label><button className="main" onClick={() => goTo('')}>New project</button></div>{say && <p role="alert"><b>{say}</b></p>}
    <section className="col tight">{!list.length && <p className="dim">Nothing yet. It starts with one sentence.</p>}
      {list.map((p) => <div className="entry" key={p.id}><button className="open" onClick={() => goTo(`#/p/${p.id}`)}><b>{p.name}</b><span className="dim small">{p.live ? 'Live. ' : ''}{p.phase === 'studio' ? 'Built' : 'Still talking'}, {new Date(p.updatedAt).toLocaleDateString()}</span></button><button className="soft" onClick={() => void store.loadProject(p.id).then(async (x) => { if (x) { const r = remix(x); await store.saveProject(r); load() } })}>Remix</button>{sure === p.id ? <><button onClick={() => void store.deleteProject(p.id).then(() => { setSure(''); load() })}>Yes, delete it all</button><button className="soft" onClick={() => setSure('')}>Keep it</button></> : <button className="soft" onClick={() => setSure(p.id)}>Delete</button>}</div>)}</section>
    <section className="col tight"><h2>Try one of these</h2><p className="dim">Demo mode. Each model has one site it knows how to build. No API, no cost.</p>{DEMOS.map((d) => <button key={d.id} className="entry open" onClick={() => prefill(d.prompt)}><b>{MODELS[d.model].name}: {d.title}</b><span className="dim small">{d.prompt}</span></button>)}</section></main>
}

function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) { const r = useRef<HTMLDialogElement>(null); useEffect(() => { r.current?.showModal() }, []); return <dialog ref={r} onClose={close} aria-label={title}><div className="col"><div className="row"><h2 className="grow">{title}</h2><button className="icon" aria-label="Close" onClick={() => r.current?.close()}><Icon name="close" size={16} /></button></div>{children}</div></dialog> }

function Publish({ s, st, close, show }: { s: Session; st: State; close: () => void; show: (id: string) => void }) {
  const p = st.project!; const list = s.findings(); const stops = list.filter((f) => f.level === 'stop'); const samples = Object.values(p.site.nodes).some((n) => n.sample); const url = `${location.origin}${location.pathname}#/live/${p.id}`; const behind = s.liveIsBehind(); const stale = p.tested && p.tested.rev !== p.rev
  return <Dialog title="Safety check" close={close}>{!list.length && <p>Nothing scary. It's ready for strangers.</p>}{list.map((f, i) => <div className="row" key={i}><b>{f.level === 'stop' ? 'Must fix' : 'Look at'}</b><span className="grow">{f.say}</span>{f.id && p.site.nodes[f.id] && <button onClick={() => show(f.id!)}>Show me</button>}</div>)}
    {samples && <div className="card col"><p>I wrote some of this site's words and left its pictures empty. If you're happy for strangers to read it as true, say so.</p><div><button onClick={() => s.samplesAreTrue()}>I checked it, keep it</button></div></div>}
    <p className="dim">{!p.tested ? "You haven't pressed Test yet. Up to you." : stale ? 'You changed things since the last test.' : `Tested: ${p.tested.results.filter((r) => r.ok).length} of ${p.tested.results.length} passed.`}</p>
    <div className="row"><button className="main" disabled={stops.length > 0 || !!st.busy || st.readOnly || (!!p.live && !behind)} onClick={() => s.publish()}>{p.live ? (behind ? 'Update the live site' : 'Live site is up to date') : 'Put it live'}</button>{p.live && <><a href={url} target="_blank" rel="noopener">Open the live site</a><button onClick={() => s.unpublish()}>Take it offline</button></>}</div>
    <p className="dim">In demo mode, live means this browser only. A real address needs hosting connected.</p></Dialog>
}

/** Drag it, or use the arrow keys. The chat and the site share the room. */
function Split({ width, set }: { width: number; set: (n: number) => void }) {
  const from = useRef<{ x: number; w: number } | null>(null); const to = (n: number) => { const v = Math.round(Math.min(680, Math.max(320, n))); set(v); try { localStorage.setItem('bloomspace:chat', String(v)) } catch { /* fine for this visit */ } }
  const end = () => { from.current = null; delete document.documentElement.dataset.drag }
  return <div className="split" role="separator" aria-orientation="vertical" aria-label="Make the chat wider or narrower" aria-valuenow={width} aria-valuemin={320} aria-valuemax={680} tabIndex={0} onDoubleClick={() => to(400)} onKeyDown={(e) => { if (e.key === 'ArrowLeft') to(width - 24); if (e.key === 'ArrowRight') to(width + 24) }}
    onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); from.current = { x: e.clientX, w: width }; document.documentElement.dataset.drag = '' }} onPointerMove={(e) => { if (from.current) to(from.current.w + e.clientX - from.current.x) }} onPointerUp={end} onPointerCancel={end} />
}

function Project_({ id }: { id: string }) {
  const [s, setS] = useState<Session | null>(null); useEffect(() => { const x = new Session(id); setS(x); void x.open(); return () => x.close() }, [id]); return s ? <Shell s={s} key={id} /> : null
}
function Shell({ s }: { s: Session }) {
  const st = useSyncExternalStore(s.subscribe, s.get); const [space, setSpace] = useState<Space>('Build'); const drawer = useDrawer('project'); const [wide, setWide] = useState(false); const [width, setWidth] = useState(() => { try { return Math.min(680, Math.max(320, Number(localStorage.getItem('bloomspace:chat')) || 400)) } catch { return 400 } }); const pane = useRef<HTMLDivElement>(null); const [dialog, setDialog] = useState<'publish' | 'credits' | 'test' | null>(null); const probe = useRef<HTMLIFrameElement>(null); const p = st.project; const ready = !!p
  useEffect(() => { if (!ready || !probe.current) return; const f = new Frame(probe.current, s.onProbe); s.attachProbe(f); return () => f.close() }, [s, ready])
  // The mesh moves into the panel, wakes up while the AI works, and rests once something solid covers it.
  const solid = !!p && (space !== 'Build' || showsSite(st)); useEffect(() => (ready && pane.current ? field.into(pane.current) : undefined), [ready]); useEffect(() => field.cover(solid), [solid, ready]); useEffect(() => field.work(!!st.busy), [st.busy])
  const steps = p?.chat.at(-1)?.steps?.filter((x) => x.state === 'done').length ?? 0; const phase = p?.phase; useEffect(() => { if (phase === 'building') field.pulse() }, [phase, steps])
  useEffect(() => { const k = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (t.closest('input,textarea,select,dialog') || !(e.ctrlKey || e.metaKey)) return; const c = e.key.toLowerCase(); if (c === 'z') { e.preventDefault(); s.act(e.shiftKey ? 'redo' : 'undo') } if (c === 'y') { e.preventDefault(); s.act('redo') } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [s])
  if (st.missing) return <main className="home"><h1>I can't find that project.</h1><p>{st.notice}</p><button onClick={() => goTo('')}>Start something new</button></main>
  if (!p) return <main className="home"><p>Opening...</p></main>
  const failed = p.tested?.results.filter((r) => !r.ok) ?? []
  const open = (x: Space) => { setSpace(x); if (innerWidth < 900) drawer.set(false) }; const done = p.phase === 'studio'
  return <div className="app"><Drawer {...drawer} here={p.id} name={p.name} space={space} pick={open} foot={st.wallet && <button className="line" onClick={() => setDialog('credits')}><Icon name="more" /><span>{credits(left(st.wallet))} left</span></button>} />
    <section className="side" style={{ width: wide ? 0 : `min(${width}px, 60vw)` }} inert={wide} data-shut={wide || undefined}><div className="side-in" style={{ width: `min(${width}px, 60vw)` }}>
      <header className="top"><input className="name" aria-label="Project name" value={p.name} maxLength={80} disabled={st.readOnly} onChange={(e) => s.update((q) => ({ ...q, name: e.target.value || ' ' }))} onBlur={(e) => { if (!e.target.value.trim()) s.update((q) => ({ ...q, name: 'Untitled' })) }} />{st.saved !== 'saved' && <span className="dim small" role="status">{st.saved === 'saving' ? 'Saving' : 'Not saved!'}</span>}</header>
      <Chat s={s} st={st} /></div></section>
    {!wide && <Split width={width} set={setWidth} />}
    <section className="work">
      <header className="top"><button className="icon" aria-label={wide ? 'Bring the chat back' : 'Hide the chat'} aria-pressed={wide} title={wide ? 'Bring the chat back' : 'More room'} onClick={() => setWide(!wide)}><Icon name={wide ? 'narrow' : 'wide'} size={16} /></button>
        {space === 'Build' ? <Tools s={s} st={st} /> : <><b className="grow">{space}</b><button onClick={() => setSpace('Build')}><Icon name="back" size={16} />Back to the build</button></>}
        {done && <><Menu label="More" icon="more">{(shut) => <><button className="line" disabled={!!st.busy || st.readOnly} onClick={() => { shut(); s.replan(); setSpace('Build') }}>Plan again</button>{p.tested && <button className="line" onClick={() => { shut(); setDialog('test') }}>Last test</button>}<button className="line" onClick={() => { shut(); setDialog('credits') }}>Credits</button></>}</Menu><button className="main" onClick={() => setDialog('publish')}>{p.live ? 'Live' : 'Go live'}</button></>}</header>
      {st.readOnly && <div className="strip"><span className="grow">Open in another tab. You can look, but only one tab can change it.</span><button onClick={() => void s.take(true)}>Work here instead</button></div>}
      <div className="stage"><div className="pane" ref={pane}>{space === 'Build' && <Preview s={s} st={st} />}{space !== 'Build' && <div className="space" key={space}>{space === 'Idea' && <IdeaSpace s={s} st={st} />}{space === 'Data' && <DataSpace s={s} st={st} />}{space === 'Files' && <FilesSpace s={s} st={st} />}{space === 'Roadmap' && <RoadmapSpace s={s} st={st} />}</div>}</div>
        {space === 'Build' && st.mode === 'edit' && done && <Panel s={s} st={st} />}</div></section>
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
function Scene() { const ref = useRef<HTMLCanvasElement>(null); useEffect(() => field.mount(ref.current!), []); return <canvas ref={ref} className="scene" aria-hidden /> }
export default function App() { return <><Scene /><Net><Routes /></Net></> }

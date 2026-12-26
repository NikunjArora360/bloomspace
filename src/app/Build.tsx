import { credits } from '../core/credits'
import { useEffect, useRef, useState } from 'react'
import { Panel } from './Panel'
import { Frame } from './frame'
import type { Mode, Session, State, Width } from './session'
import { EFFORT_IDS, EFFORTS, MODEL_IDS, MODELS, price, TEST_CREDITS, type EffortId, type ModelId } from '../core/models'
import { AXIS_NAMES, rating, type Message } from '../core/project'

const WIDTHS: Record<Width, number> = { laptop: 1200, tablet: 768, phone: 390 }
const MOOD = { good: 'Good', fine: 'Fine', careful: 'Careful', bad: 'Bad' }

export function ModelPick({ model, effort, set, kind }: { model: ModelId; effort: EffortId; set: (m: ModelId, e: EffortId) => void; kind: 'build' | 'edit' }) {
  return <div className="row"><select aria-label="Model" value={model} onChange={(e) => set(e.target.value as ModelId, effort)}>{MODEL_IDS.map((m) => <option key={m} value={m}>{MODELS[m].name}</option>)}</select><select aria-label="Effort" value={effort} onChange={(e) => set(model, e.target.value as EffortId)}>{EFFORT_IDS.map((x) => <option key={x} value={x}>{EFFORTS[x].name}</option>)}</select><span className="dim">about {credits(price(kind, model, effort))}</span></div>
}

function Bubble({ m, s, st, last, open }: { m: Message; s: Session; st: State; last: boolean; open: boolean }) {
  const free = !st.busy && !st.readOnly
  return <div className={`msg ${m.who}`}>
    {m.text && <p className="pre">{m.text}</p>}{!m.text && st.busy && last && <p className="dim">{st.busy.label}...</p>}
    {m.steps && <ul style={{ listStyle: 'none', padding: 0, marginTop: 6 }}>{m.steps.map((x) => <li key={x.id}>{{ wait: '[ ]', now: '[>]', done: '[x]', skip: '[-]' }[x.state]} {x.title}</li>)}</ul>}
    {m.verdict && <p className="box" style={{ marginTop: 6 }}><b>{MOOD[m.verdict.mood]}.</b> {m.verdict.say}</p>}
    {m.proposal && <div className="row" style={{ marginTop: 6 }}><button className="main" disabled={!free} onClick={() => s.accept(m.id)}>Do it</button></div>}
    {m.options && !m.picked && open && <div className="opts">{m.options.map((o) => <button key={o.id} disabled={!free} onClick={() => void s.pick(m.id, o.id)}>{o.label}</button>)}</div>}
    <div className="row dim" style={{ fontSize: 12 }}>{!!m.credits && <span>{credits(m.credits)}</span>}{m.group && s.canUndoTurn(m.group) && free && <button className="link" onClick={() => s.undo()}>Undo this</button>}</div>
  </div>
}

export function Chat({ s, st }: { s: Session; st: State }) {
  const p = st.project!; const [text, setText] = useState(''); const end = useRef<HTMLDivElement>(null); const area = useRef<HTMLTextAreaElement>(null)
  const tail = p.chat.at(-1); useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [p.chat.length, tail?.text.length, tail?.options?.length, tail?.verdict, p.phase, st.busy])
  const send = () => { if (text.trim()) { void s.send(text); setText(''); area.current?.focus() } }
  const hint = p.phase === 'talk' ? 'Fight back. Facts work better than feelings.' : p.phase === 'promise' ? 'Write the promise in your own words.' : p.phase === 'studio' ? { build: 'Tell me what to add or change.', edit: 'Tell me how it should look. I will not touch how it works.', plan: 'Tell me an idea. I will say what I would do, and change nothing.' }[st.mode] : 'Talk to me.'
  return <section className="chat" aria-label="Chat">
    <div className="msgs" aria-live="polite">{p.chat.map((m, i) => <Bubble key={m.id} m={m} s={s} st={st} last={i === p.chat.length - 1} open={!p.chat.slice(i + 1).some((x) => x.who === 'you')} />)}<Phase s={s} st={st} /><div ref={end} /></div>
    <div className="compose">
      {p.phase === 'studio' && <div className="row" role="group" aria-label="Mode">{(['build', 'edit', 'plan'] as Mode[]).map((m) => <button key={m} aria-pressed={st.mode === m} onClick={() => s.setMode(m)}>{{ build: 'Build', edit: 'Edit', plan: 'Plan' }[m]}</button>)}</div>}
      {st.selected && p.site.nodes[st.selected] && <div className="row dim"><span className="grow">About: {p.site.nodes[st.selected].name}</span><button onClick={() => s.select(null)} aria-label="Clear">x</button></div>}
      {st.queue.map((q, i) => <div className="row dim" key={i}><span className="grow">Next: {q.slice(0, 60)}</span><button onClick={() => s.unqueue(i)} aria-label="Remove from queue">x</button></div>)}
      <textarea ref={area} aria-label="Message" placeholder={hint} value={text} disabled={st.readOnly} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send() } }} />
      {p.phase === 'studio' && <ModelPick kind="edit" model={p.model} effort={p.effort} set={(m, e) => s.setModel(m, e)} />}
      <div className="row"><button className="main" onClick={send} disabled={!text.trim() || st.readOnly}>{st.busy ? 'Send next' : 'Send'}</button>{st.busy && ['Testing everything', 'Checking the design'].includes(st.busy.label) === false && <button onClick={() => s.stop()} disabled={st.busy.stop}>Stop</button>}{st.busy && <span className="dim">{st.busy.label}...</span>}</div>
    </div>
  </section>
}

/** The part of the story you are in, shown right under the conversation. */
function Phase({ s, st }: { s: Session; st: State }) {
  const p = st.project!; const [promise, setPromise] = useState(p.promise); useEffect(() => setPromise(p.promise), [p.promise]); if (st.busy || st.readOnly) return null
  const back = <button onClick={() => s.back()}>Back</button>
  if (p.phase === 'promise') return <div className="box col"><label>Our promise<textarea rows={3} maxLength={200} value={promise} onChange={(e) => setPromise(e.target.value)} /></label><div className="row"><button className="main" disabled={!promise.trim()} onClick={() => s.keepPromise(promise)}>I promise</button>{back}</div></div>
  if (p.phase === 'look') return <div className="box col">{s.looks().map((l) => <div key={l.id} className="col" style={{ gap: 4 }}><div className="row"><b className="grow">{l.name}</b><button aria-pressed={st.trying === l.id} onClick={() => s.tryLook(l.id)}>See it</button><button className="main" onClick={() => void s.pickLook(l.id)}>Pick</button></div><span className="dim">{l.why}</span></div>)}{!p.looks.length && <button onClick={() => s.keepPromise(p.promise)}>Show me looks</button>}<p className="dim">Got colours you love? Drop a picture in Files, under Inspo, and I'll make a fourth.</p>{back}</div>
  if (p.phase === 'plan' && p.plan) return <div className="box col"><b>{p.plan.steps.filter((x) => x.on).length} steps</b>{p.plan.steps.map((x) => <label className="in" key={x.id} style={{ alignItems: 'start' }}><input type="checkbox" checked={x.on} disabled={!x.optional} onChange={() => s.toggleStep(x.id)} /><span><b>{x.title}</b><br /><span className="dim">{x.detail}</span></span></label>)}<p><b>Pages:</b> {p.plan.pages.join(', ')}</p><p><b>Tables:</b> {p.plan.tables.join(', ')}</p><p><b>Not doing:</b> {p.plan.wont.join('. ')}.</p><ModelPick kind="build" model={p.model} effort={p.effort} set={(m, e) => s.setModel(m, e)} /><p className="dim">{MODELS[p.model].hint} {EFFORTS[p.effort].hint}</p><div className="row"><button className="main" onClick={() => void s.build()}>Build it</button>{p.versions.length ? <button onClick={() => s.backToStudio()}>Never mind</button> : back}</div></div>
  if (p.phase === 'plan') return <button onClick={() => s.back()}>Back to looks</button>
  return null
}

export function Preview({ s, st }: { s: Session; st: State }) {
  const ref = useRef<HTMLIFrameElement>(null); const p = st.project!; const studio = p.phase === 'studio'; const shown = s.hasPreview()
  // A laptop is always a real laptop width, scaled down to fit, so what you see is what they get.
  const area = useRef<HTMLDivElement>(null); const [room, setRoom] = useState({ w: 1200, h: 700 }); useEffect(() => { const o = new ResizeObserver(([e]) => setRoom({ w: e.contentRect.width, h: e.contentRect.height })); o.observe(area.current!); return () => o.disconnect() }, []); const wide = st.width === 'laptop' ? Math.max(WIDTHS.laptop, room.w) : WIDTHS[st.width]; const k = Math.min(1, room.w / wide)
  useEffect(() => { if (!shown || !ref.current) return; const f = new Frame(ref.current, s.onFrame); s.attach(f); return () => { s.detach(f); f.close() } }, [s, shown])
  const issues = studio ? s.issues() : []
  return <section className="stage" aria-label="Preview">
    {studio && <div className="bar row"><select aria-label="Page" value={st.page} onChange={(e) => s.setPage(e.target.value)}>{p.site.pages.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select>{(['laptop', 'tablet', 'phone'] as Width[]).map((w) => <button key={w} aria-pressed={st.width === w} onClick={() => s.setWidth(w)}>{w[0].toUpperCase() + w.slice(1)}</button>)}<span className="grow" /><button onClick={() => s.undo()} disabled={!p.history.done.length || !!st.busy} title="Ctrl+Z">Undo</button><button onClick={() => s.redo()} disabled={!p.history.undone.length || !!st.busy} title="Ctrl+Y">Redo</button><button onClick={() => void s.test()} disabled={!!st.busy || st.readOnly}>Test ({credits(TEST_CREDITS)})</button></div>}
    <div className="canvas" ref={area}>{shown ? <div style={{ width: wide * k, height: '100%', overflow: 'hidden', flex: 'none' }}><iframe ref={ref} title="Your site" sandbox="allow-scripts allow-forms" style={{ width: wide, height: room.h / k, transform: k < 1 ? `scale(${k})` : undefined, transformOrigin: '0 0' }} /></div> : <div className="pad" style={{ alignSelf: 'center', maxWidth: 420 }}>{p.report ? <Score st={st} /> : <p className="dim">Reading your idea.</p>}</div>}</div>
    {studio && <div className="verdict row" aria-live="polite">{st.verdict ? <><b>{MOOD[st.verdict.v.mood]}.</b><span className="grow">{st.verdict.v.say} <span className="dim">Design {st.verdict.v.was} → {st.verdict.v.score}{st.judging ? ', checking the phone too' : ''}</span></span>{st.verdict.v.fix && !st.busy && <button className="main" onClick={() => s.fix(st.verdict!.v.fix!)}>Fix it</button>}{s.canUndoTurn(st.verdict.group) && <button onClick={() => s.undo()}>Undo</button>}<button aria-label="Close" onClick={() => s.hideVerdict()}>x</button></> : <><span className="grow dim">{st.judging ? 'Looking at it...' : st.mode === 'edit' ? 'Click, drag or double-click anything.' : 'This is the real site. Use it.'}</span>{issues.length > 0 && <details><summary>{issues.length} design {issues.length === 1 ? 'note' : 'notes'}</summary>{issues.slice(0, 6).map((i, k) => <div className="row" key={k}><button className="link grow" onClick={() => { s.setMode('edit'); s.select(i.id, true) }}>{i.say}</button>{i.fix && <button onClick={() => s.fix(i.fix!)}>Fix</button>}</div>)}</details>}</>}</div>}
  </section>
}
export function Score({ st }: { st: State }) {
  const r = st.project!.report!
  return <div className="col"><p className="big"><b>{rating(r)}/100</b></p>{r.axes.map((a) => <div key={a.key}><div className="row"><b className="grow">{AXIS_NAMES[a.key]}</b><span>{a.score}/20</span></div><progress max={20} value={a.score} style={{ width: '100%' }} /><p className="dim">{a.why}</p></div>)}</div>
}
export const BuildSpace = ({ s, st }: { s: Session; st: State }) => <><Chat s={s} st={st} /><Preview s={s} st={st} />{st.mode === 'edit' && st.project!.phase === 'studio' && <Panel s={s} st={st} />}</>

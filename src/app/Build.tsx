import { credits, left } from '../core/credits'
import { useEffect, useRef, useState } from 'react'
import { Bloom } from './Bloom'
import { Icon } from './Icon'
import { Menu } from './Menu'
import { Frame } from './frame'
import type { Mode, Session, State, Width } from './session'
import { EFFORT_IDS, EFFORTS, MODEL_IDS, MODELS, price, TEST_CREDITS, type EffortId, type ModelId } from '../core/models'
import { AXIS_NAMES, rating, type Message } from '../core/project'

const WIDTHS: Record<Width, number> = { laptop: 1200, tablet: 768, phone: 390 }
const MOOD = { good: 'Good', fine: 'Fine', careful: 'Careful', bad: 'Bad' }

/** The site covers the mesh only when there is something real to see. */
export const showsSite = (st: State) => { const p = st.project; return !!p && (p.phase === 'studio' || (p.phase === 'look' && !!st.trying)) }

export function ModelPick({ model, effort, set, kind }: { model: ModelId; effort: EffortId; set: (m: ModelId, e: EffortId) => void; kind: 'build' | 'edit' }) {
  return <Menu label="Model and effort" text={`${MODELS[model].name}, ${EFFORTS[effort].name}`} up>{() => <div className="choose">
    {MODEL_IDS.map((m) => <button key={m} className="line two-line" aria-pressed={m === model} onClick={() => set(m, effort)}><span><b>{MODELS[m].name}</b><small>{MODELS[m].hint}</small></span>{m === model && <Icon name="check" size={16} />}</button>)}
    <div className="seg wide" role="group" aria-label="Effort">{EFFORT_IDS.map((x) => <button key={x} aria-pressed={x === effort} title={EFFORTS[x].hint} onClick={() => set(model, x)}>{x === 'midnight' ? 'Midnight' : EFFORTS[x].name}</button>)}</div>
    <p className="dim small">{EFFORTS[effort].hint} About {credits(price(kind, model, effort))}.</p></div>}</Menu>
}

const MARK = { wait: '', now: 'now', done: 'done', skip: 'skip' }
function Bubble({ m, s, st, last, open, first, alive }: { m: Message; s: Session; st: State; last: boolean; open: boolean; first: boolean; alive: boolean }) {
  const free = !st.busy && !st.readOnly
  if (m.who === 'you') return <div className="msg you"><p className="pre">{m.text}</p></div>
  const working = last && !!st.busy; const body = <div className="body">
    {m.text && <p className="pre">{m.text}</p>}{!m.text && working && <p className="dim">{st.busy!.label}</p>}
    {m.steps && <ul className="steps">{m.steps.map((x) => <li key={x.id} data-state={MARK[x.state]}><i>{x.state === 'done' && <Icon name="check" size={14} />}</i>{x.title}</li>)}</ul>}
    {m.verdict && <p className="says"><i className={`mood ${m.verdict.mood}`} /><span><b>{MOOD[m.verdict.mood]}.</b> {m.verdict.say}</span></p>}
    {m.proposal && <div><button className="main" disabled={!free} onClick={() => s.accept(m.id)}>Do it</button></div>}
    {m.who === 'note' && last && m.text.includes('demo credits') && <div><button onClick={() => s.refill()}>Add 600 demo credits</button></div>}
    {m.options && !m.picked && open && <div className="opts">{m.options.map((o) => <button key={o.id} disabled={!free} onClick={() => void s.pick(m.id, o.id)}>{o.label}</button>)}</div>}
    {(!!m.credits || (m.group && s.canUndoTurn(m.group) && free)) && <div className="row faint small">{!!m.credits && <span>{credits(m.credits)}</span>}{m.group && s.canUndoTurn(m.group) && free && <button className="link" onClick={() => s.undo()}>Undo this</button>}</div>}</div>
  return <div className={`msg ${m.who}`}><div className="face">{(first || last) && <Bloom alive={working && alive} />}</div>{body}</div>
}

export function Chat({ s, st }: { s: Session; st: State }) {
  const p = st.project!; const [text, setText] = useState(''); const end = useRef<HTMLDivElement>(null); const area = useRef<HTMLTextAreaElement>(null)
  // The flower holds still while you type. It is your turn then.
  const [typing, setTyping] = useState(false); const quiet = useRef(0); const typed = (v: string) => { setText(v); setTyping(true); clearTimeout(quiet.current); quiet.current = window.setTimeout(() => setTyping(false), 1100) }; useEffect(() => () => clearTimeout(quiet.current), [])
  const tail = p.chat.at(-1); useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [p.chat.length, tail?.text.length, tail?.options?.length, tail?.verdict, tail?.steps?.map((x) => x.state).join(), p.phase, st.busy])
  useEffect(() => { const t = area.current!; t.style.height = ''; t.style.height = `${Math.min(220, t.scrollHeight)}px` }, [text])
  const send = () => { if (text.trim()) { void s.send(text); setText(''); setTyping(false); area.current?.focus() } }
  const hint = p.phase === 'talk' ? 'Fight back. Facts work better than feelings.' : p.phase === 'promise' ? 'Write the promise in your own words.' : p.phase === 'studio' ? { build: 'Tell me what to add or change.', edit: 'Tell me how it should look.', plan: 'Tell me an idea. I will change nothing.' }[st.mode] : 'Talk to me.'
  const checking = !!st.busy && ['Testing everything', 'Checking the design'].includes(st.busy.label); const thinking = checking || (!!st.busy && tail?.who !== 'ai'); const modes = ['build', 'edit', 'plan'] as Mode[]
  return <div className="chat" role="region" aria-label="Chat">
    <div className="msgs" aria-live="polite">{p.chat.map((m, i) => <Bubble key={m.id} m={m} s={s} st={st} alive={!typing} last={i === p.chat.length - 1 && !thinking} first={p.chat[i - 1]?.who !== m.who} open={!p.chat.slice(i + 1).some((x) => x.who === 'you')} />)}{thinking && <div className="msg ai"><div className="face"><Bloom alive={!typing} /></div><div className="body"><p className="dim">{checking ? st.busy!.label : 'Thinking'}</p></div></div>}<Phase s={s} st={st} /><div ref={end} /></div>
    <div className="compose">
      {st.selected && p.site.nodes[st.selected] && <div className="tag"><span>{p.site.nodes[st.selected].name}</span><button className="icon tiny" onClick={() => s.select(null)} aria-label="Stop talking about this part"><Icon name="close" size={13} /></button></div>}
      {st.queue.map((q, i) => <div className="tag" key={i}><span>Next: {q.slice(0, 60)}</span><button className="icon tiny" onClick={() => s.unqueue(i)} aria-label="Remove from queue"><Icon name="close" size={13} /></button></div>)}
      <textarea ref={area} rows={1} aria-label="Message" placeholder={hint} value={text} disabled={st.readOnly} onChange={(e) => typed(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send() } }} />
      <div className="compose-foot">{p.phase === 'studio' && <><div className="seg" role="group" aria-label="Mode" style={{ '--at': modes.indexOf(st.mode), '--of': 3 } as React.CSSProperties}><i aria-hidden />{modes.map((m) => <button key={m} aria-pressed={st.mode === m} onClick={() => s.setMode(m)}>{{ build: 'Build', edit: 'Edit', plan: 'Plan' }[m]}</button>)}</div><ModelPick kind="edit" model={p.model} effort={p.effort} set={(m, e) => s.setModel(m, e)} /></>}<span className="grow" />
        {st.busy && !checking && !text.trim() ? <button className="send" aria-label="Stop" onClick={() => s.stop()} disabled={st.busy.stop}><span className="square" /></button> : <button className="send" aria-label={st.busy ? 'Send next' : 'Send'} onClick={send} disabled={!text.trim() || st.readOnly}><Icon name="up" size={17} /></button>}</div>
    </div>
  </div>
}

/** The part of the story you are in, shown right under the conversation. */
function Phase({ s, st }: { s: Session; st: State }) {
  const p = st.project!; const [promise, setPromise] = useState(p.promise); useEffect(() => setPromise(p.promise), [p.promise]); const short = st.wallet ? price('build', p.model, p.effort) - left(st.wallet) : 0; if (st.busy || st.readOnly) return null
  const back = <button className="soft" onClick={() => s.back()}>Back</button>
  if (p.phase === 'promise') return <div className="card col"><label>Our promise<textarea rows={3} maxLength={200} value={promise} onChange={(e) => setPromise(e.target.value)} /></label><div className="row"><button className="main" disabled={!promise.trim()} onClick={() => s.keepPromise(promise)}>I promise</button>{back}</div></div>
  if (p.phase === 'look') return <div className="card col">{s.looks().map((l) => <div key={l.id} className="col" style={{ gap: 4 }}><div className="row"><b className="grow">{l.name}</b><button aria-pressed={st.trying === l.id} onClick={() => s.tryLook(st.trying === l.id ? null : l.id)}>See it</button><button className="main" onClick={() => void s.pickLook(l.id)}>Pick</button></div><span className="dim">{l.why}</span></div>)}{!p.looks.length && <button onClick={() => s.keepPromise(p.promise)}>Show me looks</button>}<p className="dim">Got colours you love? Drop a picture in Files, under Inspo, and I'll make a fourth.</p>{back}</div>
  if (p.phase === 'plan' && p.plan) return <div className="card col"><b>{p.plan.steps.filter((x) => x.on).length} steps</b>{p.plan.steps.map((x) => <label className="in" key={x.id} style={{ alignItems: 'start' }}><input type="checkbox" checked={x.on} disabled={!x.optional} onChange={() => s.toggleStep(x.id)} /><span><b>{x.title}</b><br /><span className="dim">{x.detail}</span></span></label>)}<p><b>Pages:</b> {p.plan.pages.join(', ')}</p><p><b>Tables:</b> {p.plan.tables.join(', ')}</p><p><b>Not doing:</b> {p.plan.wont.join('. ')}.</p><ModelPick kind="build" model={p.model} effort={p.effort} set={(m, e) => s.setModel(m, e)} /><p className="dim small">About {credits(price('build', p.model, p.effort))}. {MODELS[p.model].hint}</p>{short > 0 && <p className="says"><i className="mood careful" /><span>You have {credits(left(st.wallet!))}, so this is {short} short. Pick a lighter model, or add more. They're free in the demo.</span></p>}<div className="row">{short > 0 ? <button className="main" onClick={() => s.refill()}>Add 600 demo credits</button> : <button className="main" onClick={() => void s.build()}>Build it</button>}{p.versions.length ? <button onClick={() => s.backToStudio()}>Never mind</button> : back}</div></div>
  if (p.phase === 'plan') return <button onClick={() => s.back()}>Back to looks</button>
  return null
}

/** Everything you need while looking at the site, in one quiet line above it. */
export function Tools({ s, st }: { s: Session; st: State }) {
  const p = st.project!; if (p.phase !== 'studio') return <span className="grow" />; const issues = s.issues(); const sizes = ['laptop', 'tablet', 'phone'] as Width[]
  return <><Menu label="Page" text={p.site.pages.find((x) => x.id === st.page)?.title ?? 'Page'}>{(shut) => p.site.pages.map((x) => <button key={x.id} className="line" aria-current={x.id === st.page || undefined} onClick={() => { shut(); s.setPage(x.id) }}>{x.title}</button>)}</Menu>
    <div className="seg icons" role="group" aria-label="Screen size" style={{ '--at': sizes.indexOf(st.width), '--of': 3 } as React.CSSProperties}><i aria-hidden />{sizes.map((w) => <button key={w} aria-pressed={st.width === w} aria-label={w[0].toUpperCase() + w.slice(1)} title={w[0].toUpperCase() + w.slice(1)} onClick={() => s.setWidth(w)}><Icon name={w} size={17} /></button>)}</div><span className="grow" />
    {issues.length > 0 && <Menu label="Design notes" text={`${issues.length} ${issues.length === 1 ? 'note' : 'notes'}`} right>{(shut) => <div className="notes">{issues.slice(0, 6).map((i, k) => <div className="row" key={k}><button className="line" onClick={() => { shut(); s.setMode('edit'); s.select(i.id, true) }}><span className="wrap">{i.say}</span></button>{i.fix && <button onClick={() => { shut(); s.fix(i.fix!) }}>Fix</button>}</div>)}</div>}</Menu>}
    <button className="icon" aria-label="Undo" title="Undo (Ctrl+Z)" onClick={() => s.undo()} disabled={!p.history.done.length || !!st.busy}><Icon name="undo" /></button><button className="icon" aria-label="Redo" title="Redo (Ctrl+Y)" onClick={() => s.redo()} disabled={!p.history.undone.length || !!st.busy}><Icon name="redo" /></button>
    <button className="soft" title={`Presses every button and fills every form. ${credits(TEST_CREDITS)}`} onClick={() => void s.test()} disabled={!!st.busy || st.readOnly}><Icon name="play" size={15} />Test</button></>
}

export function Preview({ s, st }: { s: Session; st: State }) {
  const ref = useRef<HTMLIFrameElement>(null); const p = st.project!; const studio = p.phase === 'studio'; const shown = showsSite(st) && s.hasPreview()
  // A laptop is always a real laptop width, scaled down to fit, so what you see is what they get.
  const area = useRef<HTMLDivElement>(null); const [room, setRoom] = useState({ w: 1200, h: 700 }); useEffect(() => { const o = new ResizeObserver(([e]) => setRoom({ w: e.contentRect.width, h: e.contentRect.height })); o.observe(area.current!); return () => o.disconnect() }, []); const small = st.width !== 'laptop'; const high = room.h - (small ? 32 : 0); const wide = small ? WIDTHS[st.width] : Math.max(WIDTHS.laptop, room.w); const k = Math.max(0.05, Math.min(1, room.w / wide))
  useEffect(() => { if (!shown || !ref.current) return; const f = new Frame(ref.current, s.onFrame); s.attach(f); return () => { s.detach(f); f.close() } }, [s, shown])
  const v = st.verdict
  return <div className={`canvas${shown ? ' solid' : ''}`} ref={area}>
    {shown ? <div className={`device ${st.width}`} style={{ width: wide * k, height: high }}><iframe ref={ref} title="Your site" sandbox="allow-scripts allow-forms" style={{ width: wide, height: high / k, transform: k < 1 ? `scale(${k})` : undefined, transformOrigin: '0 0' }} /></div> : <Over st={st} />}
    {studio && (v || st.judging) && <div className="verdict" aria-live="polite">{v ? <><i className={`mood ${v.v.mood}`} /><span className="grow"><b>{MOOD[v.v.mood]}.</b> {v.v.say} <span className="dim">Design {v.v.was} to {v.v.score}{st.judging ? ', checking the phone too' : ''}</span></span>{v.v.fix && !st.busy && <button className="main" onClick={() => s.fix(v.v.fix!)}>Fix it</button>}{s.canUndoTurn(v.group) && <button onClick={() => s.undo()}>Undo</button>}<button className="icon tiny" aria-label="Close" onClick={() => s.hideVerdict()}><Icon name="close" size={14} /></button></> : <span className="dim">Looking at it</span>}</div>}
  </div>
}

/** What floats over the mesh before there is a site: the score while we argue, the step while I build. */
function Over({ st }: { st: State }) {
  const p = st.project!; if (p.phase === 'building') { const steps = p.chat.at(-1)?.steps ?? []; const now = steps.find((x) => x.state === 'now'); return <div className="over" aria-live="polite"><p className="num">{steps.filter((x) => x.state === 'done').length}<small> of {steps.length || p.plan?.steps.filter((x) => x.on).length || 1}</small></p><p>{now?.title ?? 'Getting started'}</p></div> }
  return p.report ? <div className="over"><Score st={st} /></div> : null
}
export function Score({ st }: { st: State }) {
  const r = st.project!.report!
  return <div className="score"><p className="num">{rating(r)}<small> of 100</small></p><ul>{r.axes.map((a) => <li key={a.key} title={a.why}><span>{AXIS_NAMES[a.key]}</span><span className="meter"><i style={{ width: `${a.score * 5}%` }} /></span></li>)}</ul></div>
}

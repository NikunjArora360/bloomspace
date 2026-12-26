import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { DEMOS, recipeFor } from '../brain/demos'
import { MODEL_IDS, MODELS, type EffortId, type ModelId } from '../core/models'
import { Session } from './session'
import { sky, type Sky } from './sky'
import './first.css'

/** The first page: a sky, one box, and a light switch. No words on purpose, so every control is named for screen readers and on hover. */
type Theme = 'dark' | 'light'
const KEY = 'bloomspace:theme'
const saved = (): Theme => { try { return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark' } catch { return 'dark' } }

const ring = (r: number, turn: number) => [0, 1, 2, 3, 4].map((i) => { const a = ((i * 72 + turn) * Math.PI) / 180; return `${(12 + r * Math.sin(a)).toFixed(2)} ${(12 - r * Math.cos(a)).toFixed(2)}` })
const notch = ring(6.9, 36); const star = ring(4.1, 0)
const FLOWER: Record<ModelId, ReactNode> = {
  iris: <><path d="M12 13.2C9.4 10.4 9.4 6.200 12 3c2.600 3.200 2.600 7.400 0 10.200Z" /><path d="M12 13.200c-3.700-1.700-7.300-.6-8.700 2.800 3.700 1.400 7.300.4 8.700-2.800ZM12 13.200c3.700-1.700 7.300-.6 8.700 2.800-3.700 1.400-7.300.4-8.700-2.800ZM12 13.200V21" /></>,
  rose: <><path d="M5.800 8.400C7.200 5.500 9.400 4 12 4s4.800 1.500 6.200 4.400c-1.800 2.700-3.900 4-6.200 4s-4.400-1.300-6.200-4Z" /><path d="M5.800 8.400c-.4 5.200 2.200 8.600 6.200 8.600s6.600-3.400 6.200-8.600M12 17v4M9.300 8.400c.6-1.200 1.500-1.800 2.700-1.800 1.400 0 2.400.8 2.400 1.800s-.9 1.600-2 1.600" /></>,
  lotus: <><path d="M12 4.500c3 3.200 3.300 7.900 0 12.300-3.300-4.400-3-9.100 0-12.300Z" /><path d="M8.900 9.800C7.600 8.700 6.200 8.100 4.700 8c-.2 4.500 2.500 8.200 7.300 8.800 4.800-.6 7.500-4.300 7.300-8.800-1.500.1-2.900.7-4.200 1.800" /><path d="M4.900 12.900c-1 0-2 .3-2.900.8 1.800 3.700 5.400 5.600 10 5.600s8.200-1.900 10-5.600c-.9-.5-1.900-.8-2.900-.8" /></>,
  moonflower: <><path d={`M${notch[4]}${notch.map((p) => `A4.500 4.500 0 0 1 ${p}`).join('')}`} /><path d={star.map((p) => `M12 12L${p}`).join('')} /></>,
}

let draft: { text: string; model: ModelId; effort: EffortId } | null = null
/** Another page can leave a prompt in the box. */
export const prefill = (d: NonNullable<typeof draft>) => { draft = d; location.hash = '' }

/** Cross-fade into the next page where the browser can. */
function leave(hash: string) {
  const doc = document as Document & { startViewTransition?: (f: () => Promise<void>) => unknown }
  if (!doc.startViewTransition || document.hidden) { location.hash = hash; return }
  doc.startViewTransition(() => new Promise<void>((r) => { addEventListener('hashchange', () => setTimeout(r, 60), { once: true }); location.hash = hash }))
}

export default function First() {
  const [theme, setTheme] = useState<Theme>(saved); const [text, setText] = useState(draft?.text ?? ''); const [model, setModel] = useState<ModelId>(draft?.model ?? 'rose'); const [say, setSay] = useState('')
  const picked = useRef(!!draft); const canvas = useRef<HTMLCanvasElement>(null); const box = useRef<HTMLTextAreaElement>(null); const behind = useRef<Sky | null>(null); const busy = useRef(false)

  useLayoutEffect(() => { document.documentElement.dataset.theme = theme; try { localStorage.setItem(KEY, theme) } catch { /* it still works for this visit */ } }, [theme])
  useEffect(() => {
    draft = null; box.current!.setSelectionRange(99999, 99999); document.documentElement.dataset.first = ''; behind.current = sky(canvas.current!, theme === 'light', matchMedia('(prefers-reduced-motion: reduce)').matches); if (!behind.current) canvas.current!.style.display = 'none'
    return () => { behind.current?.stop(); delete document.documentElement.dataset.first }
  }, [])
  useLayoutEffect(() => { const t = box.current!; t.style.height = ''; if (t.scrollHeight > t.clientHeight) t.style.height = `${t.scrollHeight}px` }, [text])
  // The more of the idea there is, the higher the light climbs.
  useEffect(() => behind.current?.lift(text.trim().length / 180), [text])

  const flip = () => { const next = theme === 'dark' ? 'light' : 'dark'; setTheme(next); behind.current?.turn(next === 'light') }
  const type = (v: string) => { setText(v); setSay(''); if (!picked.current) { const r = recipeFor(v); if (DEMOS.includes(r)) setModel(r.model) } }
  const begin = async () => {
    const idea = text.trim(); if (!idea || busy.current) return
    const key = Session.hint(idea); if (key) return setSay(`That looks like ${key}. Take it out first.`)
    // Iris makes one page. If this needs more, Rose steps in. Nothing is charged for a build until the plan is approved.
    const use: ModelId = Session.needsMore(idea, model) ? 'rose' : model; setModel(use); const r = recipeFor(idea)
    busy.current = true
    try { leave(`#/p/${await Session.begin(idea, use, DEMOS.includes(r) && r.model === use ? r.effort : 'bud')}`) } catch { setSay("I couldn't save that. This browser may be out of space, or in a private window.") } finally { busy.current = false }
  }
  const step = (d: number) => { picked.current = true; setModel(MODEL_IDS[(MODEL_IDS.indexOf(model) + d + MODEL_IDS.length) % MODEL_IDS.length]) }
  const ready = !!text.trim()
  return <main className="first"><canvas ref={canvas} aria-hidden />
    <button className="light" role="switch" aria-checked={theme === 'light'} aria-label="Light mode" onClick={flip}><span /></button>
    <form className="ask" aria-label="Start something" onSubmit={(e) => { e.preventDefault(); void begin() }}>
      <textarea ref={box} autoFocus spellCheck={false} aria-label="What do you want to build?" value={text} maxLength={4000} onChange={(e) => type(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void begin() } }} />
      <div className="foot">
        <div className="kinds" role="radiogroup" aria-label="Model" style={{ '--at': MODEL_IDS.indexOf(model) } as React.CSSProperties} onKeyDown={(e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); step(d); const all = e.currentTarget.querySelectorAll('button'); all[(MODEL_IDS.indexOf(model) + d + all.length) % all.length].focus() } }}><i aria-hidden />
          {MODEL_IDS.map((m) => <button key={m} type="button" role="radio" aria-checked={m === model} tabIndex={m === model ? 0 : -1} title={`${MODELS[m].name}. ${MODELS[m].hint}`} aria-label={MODELS[m].name} onClick={() => { picked.current = true; setModel(m); box.current?.focus() }}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.500" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{FLOWER[m]}</svg></button>)}</div>
        <button className="go" disabled={!ready} aria-label="Start"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 19V5.500M6 11.200l6-6 6 6" /></svg></button>
      </div>
      {say && <p role="alert">{say}</p>}
    </form></main>
}

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { DEMOS, recipeFor } from '../brain/demos'
import { Session } from './session'
import { sky, type Sky } from './sky'
import './first.css'

/** The first page: a sky, one box, and a light switch. The only words are the ones inside the box. */
type Theme = 'dark' | 'light'
const KEY = 'bloomspace:theme'
const saved = (): Theme => { try { return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark' } catch { return 'dark' } }

/** The four chips. Every build works on all of them; the chip decides which screen you see it on first. */
const PLACES = [['Android', 'phone'], ['IOS', 'phone'], ['Mac OS', 'laptop'], ['Windows', 'laptop']] as const

const IDEAS = [
  'A portfolio for a UI/UX designer', 'A coffee shop site with table booking', 'A birthday invite with an RSVP', 'A sleep planner for night shift nurses', 'A booking page for a dog groomer', 'A wedding site for Ana and Leo',
  'A menu for a tiny ramen bar', 'A waitlist for my first product', 'A tip jar for street musicians', 'A yoga studio with a class timetable', 'A shop window for handmade ceramics', 'A home for my short films',
  'A tutor finder for exam week', 'A plant care diary for beginners', 'A tattoo artist site with a gallery', 'A neighbourhood tool library', 'A meal planner for single dads', 'A running club for slow runners',
  'A photographer site that books shoots', 'A recipe box for my grandmother', 'A packing list for messy travellers', 'A book club that picks its next read', 'A barber shop with online booking', 'A language buddy for new nurses', 'A launch page for my band',
]
const EVERY = 1100
/** One example at a time. It stops for anyone who asked their computer for less motion. */
function Ideas() {
  const [n, setN] = useState(0)
  useEffect(() => { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const t = setInterval(() => { if (!document.hidden) setN((x) => x + 1) }, EVERY); return () => clearInterval(t) }, [])
  return <div className="ideas" aria-hidden>{n > 0 && <span key={n - 1} className="gone">{IDEAS[(n - 1) % IDEAS.length]}</span>}<span key={n}>{IDEAS[n % IDEAS.length]}</span></div>
}

let draft: string | null = null
/** Another page can leave a prompt in the box. */
export const prefill = (d: string) => { draft = d; location.hash = '' }

/** Cross-fade into the next page where the browser can. */
function leave(hash: string) {
  const doc = document as Document & { startViewTransition?: (f: () => Promise<void>) => unknown }
  if (!doc.startViewTransition || document.hidden) { location.hash = hash; return }
  doc.startViewTransition(() => new Promise<void>((r) => { addEventListener('hashchange', () => setTimeout(r, 60), { once: true }); location.hash = hash }))
}

export default function First() {
  const [theme, setTheme] = useState<Theme>(saved); const [text, setText] = useState(draft ?? ''); const [place, setPlace] = useState<string | null>(null); const [say, setSay] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null); const box = useRef<HTMLTextAreaElement>(null); const behind = useRef<Sky | null>(null); const busy = useRef(false)

  useLayoutEffect(() => { document.documentElement.dataset.theme = theme; try { localStorage.setItem(KEY, theme) } catch { /* it still works for this visit */ } }, [theme])
  useEffect(() => {
    draft = null; box.current!.setSelectionRange(99999, 99999); document.documentElement.dataset.first = ''; behind.current = sky(canvas.current!, theme === 'light', matchMedia('(prefers-reduced-motion: reduce)').matches); if (!behind.current) canvas.current!.style.display = 'none'
    return () => { behind.current?.stop(); delete document.documentElement.dataset.first }
  }, [])
  useLayoutEffect(() => { const t = box.current!; t.style.height = ''; if (t.scrollHeight > t.clientHeight) t.style.height = `${t.scrollHeight}px` }, [text])
  // The more of the idea there is, the higher the light climbs.
  useEffect(() => behind.current?.lift(text.trim().length / 180), [text])

  const flip = () => { const next = theme === 'dark' ? 'light' : 'dark'; setTheme(next); behind.current?.turn(next === 'light') }
  const type = (v: string) => { setText(v); setSay(''); }
  const begin = async () => {
    const idea = text.trim(); if (busy.current) return; if (!idea) { box.current?.focus(); return }
    const key = Session.hint(idea); if (key) return setSay(`That looks like ${key}. Take it out first.`)
    // The idea picks the model, and it can be changed on the plan. Iris makes one page, so a bigger idea goes to Rose.
    const r = recipeFor(idea); const demo = DEMOS.includes(r) && !Session.needsMore(idea, r.model); const screen = PLACES.find(([n]) => n === place)?.[1]
    busy.current = true
    try { leave(`#/p/${await Session.begin(idea, demo ? r.model : 'rose', demo ? r.effort : 'bud', screen)}`) } catch { setSay("I couldn't save that. This browser may be out of space, or in a private window.") } finally { busy.current = false }
  }
  return <main className="first"><canvas ref={canvas} aria-hidden />
    <button className="light" role="switch" aria-checked={theme === 'light'} aria-label="Light mode" onClick={flip}><span /></button>
    <form className="ask" aria-label="Start something" onSubmit={(e) => { e.preventDefault(); void begin() }}>
      <div className="words">{!text && <Ideas />}<textarea ref={box} autoFocus spellCheck={false} aria-label="What do you want to build?" value={text} maxLength={4000} onChange={(e) => type(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void begin() } }} /></div>
      <div className="foot">
        <div className="chips" role="group" aria-label="Which screen to start on">{PLACES.map(([n]) => <button key={n} type="button" aria-pressed={n === place} onClick={() => { setPlace(n === place ? null : n); box.current?.focus() }}>{n}</button>)}</div>
        <button className="go">Generate</button>
      </div>
      {say && <p role="alert">{say}</p>}
    </form></main>
}

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { DEMOS, recipeFor } from '../brain/demos'
import { Drawer, useDrawer } from './Drawer'
import { field } from './field'
import { Icon } from './Icon'
import { Session } from './session'
import './first.css'

/** The first page: two hands, one box between them. */
const demo = (model: string) => DEMOS.find((d) => d.model === model)!.prompt
/** What is typed out, and the full request behind it when there is one. */
const IDEAS: Record<'laptop' | 'phone', [string, string?][]> = {
  laptop: [['A portfolio for Richard, a UI/UX designer', demo('moonflower')], ['A coffee shop site with table booking', demo('rose')], ['A birthday invite with an RSVP', demo('iris')], ['A booking page for a dog groomer'], ['A menu for a tiny ramen bar'], ['A shop window for handmade ceramics'], ['A home for my short films'], ['A wedding site for Ana and Leo'], ['A photographer site that books shoots'], ['A launch page for my band'], ['A waitlist for my first product'], ['A yoga studio with a class timetable'], ['A tattoo artist site with a gallery'], ['A neighbourhood tool library']],
  phone: [['An app that helps bad sleepers sleep better', demo('lotus')], ['A plant care diary for beginners'], ['A meal planner for single dads'], ['A running club for slow runners'], ['A tip jar for street musicians'], ['A tutor finder for exam week'], ['A recipe box for my grandmother'], ['A packing list for messy travellers'], ['A book club that picks its next read'], ['A language buddy for new nurses'], ['A quiet habit tracker for night owls'], ['A gift list my family can share']],
}
const PLACES = [['Web app', 'laptop', 'web'], ['Mobile app', 'phone', 'app']] as const

let draft: string | null = null
/** Another page can leave a prompt in the box. */
export const prefill = (d: string) => { draft = d; location.hash = '' }

/** Types an idea, lets you read it, takes it back, and types the next. */
function Typewriter({ ideas, onIdea }: { ideas: [string, string?][]; onIdea: (i: [string, string?]) => void }) {
  const [text, setText] = useState('')
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setText(ideas[0][0]); onIdea(ideas[0]); return }
    let n = 0, at = 0, back = false, timer = 0
    const tick = () => { const word = ideas[n][0]; let wait = 0
      if (!back) { if (at === 0) onIdea(ideas[n]); at++; wait = 34 + Math.random() * 46 + (word[at - 1] === ' ' ? 26 : 0); if (at >= word.length) { back = true; wait = 1100 } } else { at--; wait = 15; if (at <= 0) { back = false; at = 0; n = (n + 1) % ideas.length; wait = 260 } }
      setText(word.slice(0, at)); timer = window.setTimeout(tick, wait) }
    timer = window.setTimeout(tick, 420); return () => clearTimeout(timer)
  }, [ideas])
  return <div className="typed" aria-hidden>{text}</div>
}

export default function First() {
  const [text, setText] = useState(draft ?? ''); const [place, setPlace] = useState(0); const [say, setSay] = useState(''); const [going, setGoing] = useState<'' | 'leaving' | 'melted'>(''); const drawer = useDrawer('home')
  const box = useRef<HTMLTextAreaElement>(null); const sheet = useRef<HTMLDivElement>(null); const busy = useRef(false); const idea = useRef<[string, string?]>(IDEAS.laptop[0]); const screen = PLACES[place][1]
  useEffect(() => { draft = null; box.current!.setSelectionRange(99999, 99999); return field.home(sheet.current!) }, [])
  useLayoutEffect(() => { const t = box.current!; t.style.height = ''; if (t.scrollHeight > t.clientHeight + 2) t.style.height = `${t.scrollHeight}px` }, [text])
  useEffect(() => { if (!going) return; const k = (e: Event) => { if (e.type === 'pointerdown' || (e as KeyboardEvent).key === 'Escape') field.skip() }; addEventListener('keydown', k); addEventListener('pointerdown', k); return () => { removeEventListener('keydown', k); removeEventListener('pointerdown', k) } }, [going])

  const begin = async () => {
    if (busy.current) return; const own = text.trim(); const ask = own || idea.current[1] || idea.current[0]
    const key = Session.hint(ask); if (key) return setSay(`That looks like ${key}. Take it out first.`)
    // The idea picks the model, and it can be changed on the plan. Iris makes one page, so a bigger idea goes to Rose.
    const r = recipeFor(ask); const known = DEMOS.includes(r) && !Session.needsMore(ask, r.model); busy.current = true; let id = ''
    try { id = await Session.begin(ask, known ? r.model : 'rose', known ? r.effort : 'bud', screen) } catch { busy.current = false; return setSay("I couldn't save that. This browser may be out of space, or in a private window.") }
    box.current?.blur(); drawer.set(false); setGoing('leaving'); await new Promise((f) => setTimeout(f, 210))
    const rect = sheet.current!.getBoundingClientRect(); const radius = parseFloat(getComputedStyle(sheet.current!).borderTopLeftRadius); const landed = field.launch(rect, radius); requestAnimationFrame(() => requestAnimationFrame(() => setGoing('melted'))); await landed
    location.hash = `#/p/${id}`
  }
  return <main className={`first ${going}`}>
    <Drawer {...drawer} here="home" />
    <form className="ask" aria-label="Start something" onSubmit={(e) => { e.preventDefault(); void begin() }}>
      <div className="tabs" role="radiogroup" aria-label="What are you making?" style={{ '--at': place } as React.CSSProperties}><i aria-hidden />
        {PLACES.map(([name, , icon], i) => <button key={name} type="button" role="radio" aria-checked={i === place} onClick={() => { setPlace(i); box.current?.focus() }}><Icon name={icon} />{name}</button>)}</div>
      <div className="sheet" ref={sheet}>
        <div className="words">{!text && !going && <Typewriter ideas={IDEAS[screen]} onIdea={(i) => { idea.current = i }} />}<textarea ref={box} className={text ? '' : 'empty'} autoFocus spellCheck={false} aria-label="What do you want to build?" value={text} maxLength={4000} onChange={(e) => { setText(e.target.value); setSay('') }} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void begin() } }} /></div>
        <div className="foot"><button className="go">Generate<Icon name="up" size={17} /></button></div>
      </div>
      {say && <p role="alert">{say}</p>}
    </form></main>
}

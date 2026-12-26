import { useState } from 'react'
import type { Session, State } from './session'
import { Icon } from './Icon'
import { contrast } from '../core/critic'
import { isContainer, type Action, type Op, type SiteNode } from '../core/schema'
import { ancestors, inForm, pageOf } from '../core/site'
import type { StyleKey } from '../core/style'

/** Everything you can change by hand on the part you clicked. */
const TOKENS = [['', 'Default'], ['$bg', 'Page colour'], ['$surface', 'Soft surface'], ['$text', 'Text colour'], ['$muted', 'Quiet text'], ['$accent', 'Accent'], ['$onAccent', 'On accent']]
const words = (t: SiteNode['type']) => ['heading', 'text', 'button', 'link'].includes(t)

export function Panel({ s, st }: { s: Session; st: State }) {
  const site = st.project!.site; const n = st.selected ? site.nodes[st.selected] : null; const [phoneOnly, setPhoneOnly] = useState(false)
  if (!n) return <aside className="panel"><h2>Click anything</h2><p>Drag it, double-click its words, or change it here. I'll tell you if it got better or worse.</p><Layers s={s} st={st} /></aside>
  const on = phoneOnly && st.width === 'phone' ? 'phone' : 'base'; const val = (k: StyleKey) => (on === 'phone' ? n.phone[k] ?? n.style[k] : n.style[k]) ?? ''
  const style = (k: StyleKey, v: string) => s.commit([{ op: 'style', id: n.id, on, set: { [k]: v || null } }], `Change ${k}`)
  const props = (set: Record<string, unknown>, l: string) => s.commit([{ op: 'props', id: n.id, set }], l); const logic = (set: Record<string, unknown>, l: string) => s.commit([{ op: 'logic', id: n.id, set }], l)
  const stat = s.score()?.nodes.find((x) => x.id === n.id); const lockedBy = [n, ...ancestors(site, n.id)].find((x) => x.locked)
  const slide = (k: StyleKey, label: string, min: number, max: number, now: number) => <label>{label}: {val(k) || `auto (${Math.round(now)}px)`}<span className="row"><input className="grow" type="range" aria-label={label} min={min} max={max} value={parseFloat(val(k)) || Math.round(now)} onChange={(e) => style(k, `${e.target.value}px`)} />{val(k) && <button className="icon tiny" aria-label={`Reset ${label}`} onClick={() => style(k, '')}><Icon name="close" size={13} /></button>}</span></label>
  const pick = (k: StyleKey, label: string, opts: [string, string][]) => <label>{label}<select value={val(k)} onChange={(e) => style(k, e.target.value)}><option value="">Default</option>{opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
  const color = (k: 'color' | 'background', label: string) => { const v = val(k); return <label>{label}<span className="row"><input type="color" aria-label={`${label}, custom`} value={/^#/.test(v) ? v : '#ffffff'} onChange={(e) => style(k, e.target.value)} /><select className="grow" value={v} onChange={(e) => style(k, e.target.value)}>{TOKENS.map(([a, b]) => <option key={a} value={a}>{b}</option>)}{/^#/.test(v) && <option value={v}>{v}</option>}</select></span></label> }
  const hiddenByRule = !stat && !n.hidden && n.type !== 'page'
  return (
    <aside className="panel" key={n.id}>
      <div className="row"><h2 className="grow">{n.name}</h2><button aria-label="Select what it sits in" title="Select what it sits in (Esc)" onClick={() => s.act('up')}>Up</button><button className="icon tiny" aria-label="Stop selecting" onClick={() => s.select(null)}><Icon name="close" size={14} /></button></div>
      {!pageOf(site, n.id) && <p className="dim">This is on every page.</p>}{hiddenByRule && <p className="dim">Not showing right now, because of a rule. Switch to Build and use the site to bring it up.</p>}
      {stat && <p className="dim">{Math.round(stat.w)} x {Math.round(stat.h)}px{stat.chars > 0 && stat.bg ? `, contrast ${contrast(stat.color, stat.bg).toFixed(1)}` : ''}</p>}
      <div className="acts"><button onClick={() => s.act('earlier')}>Earlier</button><button onClick={() => s.act('later')}>Later</button><button onClick={() => s.act('copy')}>Copy</button><button onClick={() => props({ hidden: n.hidden ? null : true }, n.hidden ? 'Show' : 'Hide')}>{n.hidden ? 'Show' : 'Hide'}</button><button onClick={() => props({ locked: n.locked ? null : true }, n.locked ? 'Unlock' : 'Lock')}>{n.locked ? 'Unlock' : 'Lock'}</button><button onClick={() => s.act('delete')}>Delete</button></div>
      {lockedBy && <p className="dim">{lockedBy === n ? 'Locked. Neither of us can change it.' : `Locked with ${lockedBy.name}.`}</p>}
      {n.sample && <p className="dim">I made this up. Change it, or <button className="link" onClick={() => props({ sample: null }, 'Keep the sample')}>keep it as true</button>.</p>}
      {n.text !== undefined && <Words key={n.text} label={n.text.includes('{{') ? 'Words and rules' : 'Words'} value={n.text} save={(text) => props({ text }, 'Change words')} />}
      {n.type === 'image' && <><label>Picture<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => { const f = e.target.files?.[0]; if (f) void s.picture(f, n.id); e.target.value = '' }} /></label><Words key={`alt${n.alt}`} label="Describe it for people who can't see it" value={n.alt ?? ''} save={(alt) => props({ alt }, 'Describe picture')} /></>}
      {n.type === 'input' && <><Words key={`l${n.label}`} label="Question" value={n.label ?? ''} save={(label) => props({ label }, 'Change question')} /><label className="in"><input type="checkbox" checked={!!n.required} onChange={(e) => logic({ required: e.target.checked || null }, 'Required')} />Must be answered</label></>}
      {(n.type === 'button' || n.type === 'link') && !(n.type === 'button' && inForm(site, n.id) && !n.action) && <Goes s={s} st={st} n={n} logic={logic} />}
      {st.width === 'phone' && <label className="in"><input type="checkbox" checked={phoneOnly} onChange={(e) => setPhoneOnly(e.target.checked)} />Change it on phones only</label>}
      {words(n.type) && <>{slide('fontSize', 'Text size', 10, 120, stat?.fs ?? 16)}<div className="two">{pick('fontWeight', 'Weight', [['400', 'Normal'], ['600', 'Strong'], ['800', 'Heavy']])}{pick('font', 'Font', [['sans', 'Sans'], ['serif', 'Serif'], ['mono', 'Mono'], ['rounded', 'Rounded']])}</div>{slide('letterSpacing', 'Letter spacing', 0, 12, stat?.ls ?? 0)}</>}
      {n.type !== 'image' && n.type !== 'divider' && <>{color('color', 'Text colour')}{color('background', 'Background')}{pick('textAlign', 'Text side', [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']])}</>}
      {isContainer(n.type) && <div className="two">{pick('align', n.type === 'row' ? 'Up and down' : 'Left to right', [['start', 'Start'], ['center', 'Centre'], ['end', 'End'], ['stretch', 'Stretch']])}{n.type === 'row' && pick('justify', 'Left to right', [['start', 'Start'], ['center', 'Centre'], ['end', 'End'], ['between', 'Spread out']])}{n.type === 'grid' && pick('columns', 'Columns', ['1', '2', '3', '4', '5', '6'].map((c) => [c, c]))}</div>}
      {isContainer(n.type) && slide('gap', 'Space between', 0, 120, 16)}
      {n.type !== 'divider' && <>{slide('padY', 'Space inside, top and bottom', 0, 240, n.type === 'section' ? 64 : 0)}{slide('padX', 'Space inside, sides', 0, 160, n.type === 'section' ? 24 : 0)}</>}
      {slide('marginTop', 'Push down', 0, 200, 0)}
      <div className="two">{pick('maxWidth', 'Widest', [['420px', 'Narrow'], ['560px', 'Comfortable'], ['720px', 'Wide'], ['100%', 'Full']])}{pick('radius', 'Corners', [['0px', 'Sharp'], ['8px', 'Soft'], ['24px', 'Round'], ['100px', 'Pill']])}{pick('border', 'Border', [['none', 'None'], ['thin', 'Thin'], ['thick', 'Thick']])}{pick('shadow', 'Shadow', [['none', 'None'], ['soft', 'Soft'], ['strong', 'Strong']])}{n.type === 'image' && pick('ratio', 'Shape', [['1/1', 'Square'], ['4/3', '4:3'], ['3/2', '3:2'], ['16/9', 'Wide'], ['3/4', 'Tall']])}{pick('opacity', 'See-through', [['1', 'Solid'], ['0.7', 'A little'], ['0.4', 'A lot']])}</div>
      <Layers s={s} st={st} />
    </aside>
  )
}

function Words({ label, value, save }: { label: string; value: string; save: (v: string) => void }) {
  const [v, set] = useState(value)
  return <label>{label}<textarea rows={Math.min(6, Math.max(2, Math.ceil(v.length / 30)))} value={v} onChange={(e) => set(e.target.value)} onBlur={() => v !== value && save(v)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.blur() } if (e.key === 'Escape') { set(value) } }} /></label>
}

function Goes({ s, st, n, logic }: { s: Session; st: State; n: SiteNode; logic: (set: Record<string, unknown>, l: string) => void }) {
  const site = st.project!.site; const a = n.action?.[0]; const now = n.href?.startsWith('page:') ? `page:${n.href.slice(5)}` : n.href ? 'url' : a?.do === 'navigate' ? `page:${a.page}` : a?.do === 'scroll' ? `scroll:${a.node}` : a?.do === 'toggle' ? `toggle:${a.node}` : a ? 'custom' : ''
  const [url, setUrl] = useState(now === 'url' ? n.href! : ''); const [asking, setAsking] = useState(now === 'url'); const page = site.nodes[site.pages.find((p) => p.id === st.page)!.root]
  const go = (v: string) => { setAsking(v === 'url'); if (v === 'url' || v === 'custom') return; const [k, id] = v.split(':'); const act: Action | null = k === 'page' ? { do: 'navigate', page: id } : k === 'scroll' ? { do: 'scroll', node: id } : k === 'toggle' ? { do: 'toggle', node: id } : null; if (n.type === 'link' && k === 'page') logic({ href: v, action: null }, 'Change where it goes'); else logic({ action: act ? [act] : null, ...(n.type === 'link' ? { href: null } : {}) }, 'Change what it does') }
  return <><label>When clicked<select value={asking ? 'url' : now} onChange={(e) => go(e.target.value)}><option value="">Nothing</option><optgroup label="Open a page">{site.pages.map((p) => <option key={p.id} value={`page:${p.id}`}>{p.title}</option>)}</optgroup><optgroup label="Scroll to">{page.children.map((c) => <option key={c} value={`scroll:${c}`}>{site.nodes[c].name}</option>)}</optgroup><optgroup label="Show or hide">{page.children.map((c) => <option key={c} value={`toggle:${c}`}>{site.nodes[c].name}</option>)}</optgroup>{n.type === 'link' && <option value="url">Another website or email</option>}{now === 'custom' && <option value="custom">A rule: {a?.do === 'set' ? `${a.name} becomes ${a.value}` : a?.do}</option>}</select></label>
    {asking && <label>Address<input value={url} placeholder="https:// or mailto:" onChange={(e) => setUrl(e.target.value)} onBlur={() => { if (!url || url === n.href) return; const op: Op = { op: 'logic', id: n.id, set: { href: url.trim(), action: null } }; s.commit([op], 'Change address') }} /></label>}</>
}

function Layers({ s, st }: { s: Session; st: State }) {
  const site = st.project!.site; const roots = [site.frame.top, site.pages.find((p) => p.id === st.page)!.root, site.frame.bottom]
  const item = (id: string, d: number): React.ReactNode => { const n = site.nodes[id]; return <li key={id}>{n.type !== 'page' && <button aria-pressed={st.selected === id} style={{ paddingLeft: 4 + d * 12 }} onClick={() => s.select(id, true)}>{n.hidden ? '(hidden) ' : ''}{n.locked ? '(locked) ' : ''}{n.name}</button>}{n.children.length > 0 && <ul className="tree">{n.children.map((c) => item(c, n.type === 'page' ? 0 : d + 1))}</ul>}</li> }
  return <details open={!st.selected}><summary>All parts on this page</summary><ul className="tree">{roots.map((r) => item(r, 0))}</ul></details>
}

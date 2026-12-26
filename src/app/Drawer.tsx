import { useEffect, useState } from 'react'
import { Icon, type IconName } from './Icon'
import * as store from './store'

export const SPACES = ['Build', 'Idea', 'Data', 'Files', 'Roadmap'] as const
export type Space = (typeof SPACES)[number]
const KEY = 'bloomspace:drawer'
/** Inside a project the drawer remembers whether you like it open. On the first page it always starts closed. */
export function useDrawer(where: 'home' | 'project') {
  const [open, setOpen] = useState(() => { try { return where === 'project' && innerWidth >= 900 && localStorage.getItem(KEY) === 'open' } catch { return false } })
  const set = (v: boolean) => { setOpen(v); if (where === 'project') try { localStorage.setItem(KEY, v ? 'open' : 'shut') } catch { /* it still works for this visit */ } }
  return { open, set }
}
const goTo = (h: string) => { location.hash = h }

export function Drawer({ open, set, here, name, space, pick, foot }: { open: boolean; set: (v: boolean) => void; here: string; name?: string; space?: Space; pick?: (s: Space) => void; foot?: React.ReactNode }) {
  const [list, setList] = useState<store.Summary[]>([])
  useEffect(() => { const load = () => void store.listProjects().then(setList, () => {}); load(); return store.listen(load) }, [])
  const item = (icon: IconName, name: string, on: boolean, act: () => void) => <button key={name} className="line" aria-current={on || undefined} onClick={act}><Icon name={icon} />{name}</button>
  return <>
    <button className="icon drawer-open" aria-label={open ? 'Close the menu' : 'Open the menu'} aria-expanded={open} onClick={() => set(!open)}><Icon name="drawer" /></button>
    <nav className={`drawer${open ? ' open' : ''}`} aria-label="Menu" inert={!open}><div className="drawer-in">
      <div className="drawer-top"><b>Bloomspace</b><button className="icon" aria-label="Close the menu" onClick={() => set(false)}><Icon name="drawer" /></button></div>
      {item('plus', 'New project', false, () => goTo(''))}{item('projects', 'All projects', here === 'projects', () => goTo('#/projects'))}
      {pick && <><h3>This project</h3>{SPACES.map((x) => item(x.toLowerCase() as IconName, x, space === x, () => pick(x)))}</>}
      {list.length > 0 && <><h3>Recent</h3><div className="recent">{list.slice(0, 12).map((p) => <button key={p.id} className="line" aria-current={here === p.id || undefined} title={p.name} onClick={() => goTo(`#/p/${p.id}`)}><span>{(here === p.id && name) || p.name}</span></button>)}</div></>}
      <span className="grow" />{foot}</div></nav></>
}

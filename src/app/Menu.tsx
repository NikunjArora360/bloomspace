import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

/** A small button that opens a small panel. Closes on Escape, or when you click anywhere else. */
export function Menu({ label, text, icon, up, right, children }: { label: string; text?: string; icon?: IconName; up?: boolean; right?: boolean; children: (shut: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false); const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return; const out = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }; const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); ref.current?.querySelector('button')?.focus() } }; const blur = () => setOpen(false)
    addEventListener('pointerdown', out); addEventListener('keydown', key); addEventListener('blur', blur); return () => { removeEventListener('pointerdown', out); removeEventListener('keydown', key); removeEventListener('blur', blur) }
  }, [open])
  return <div className="menu" ref={ref}><button className={text ? 'soft' : 'icon'} aria-label={text ? `${label}: ${text}` : label} aria-haspopup="true" aria-expanded={open} onClick={() => setOpen(!open)}>{icon && <Icon name={icon} />}{text}{text && <Icon name="down" size={14} />}</button>{open && <div className={`sheet-menu${up ? ' up' : ''}${right || icon === 'more' ? ' right' : ''}`}>{children(() => setOpen(false))}</div>}</div>
}

import { uid } from './schema'
import type { Card, Project } from './project'

export interface CardSeed { phase: number; title: string; why: string; done: string; days: number; auto?: Card['auto'] }
export const CHAPTERS = ['Polish', 'Launch', 'First 10', 'Learn', 'Grow']
export const COL = 260

const COMMON: CardSeed[] = [
  { phase: 0, title: 'Press Test', why: 'Finds dead buttons before your visitors do.', done: 'Every check passes.', days: 1, auto: 'test' },
  { phase: 1, title: 'Put it live', why: 'Until then it is a drawing.', done: 'The safety check passes and it is published.', days: 2, auto: 'publish' },
  { phase: 2, title: 'Get one real answer', why: 'One stranger tells you more than ten friends.', done: 'A live form has an answer in it.', days: 7, auto: 'answer' },
]
/** The board starts with a path already drawn. After that it is yours. */
export function drawRoadmap(seeds: CardSeed[]): Project['roadmap'] {
  const rows = [0, 0, 0, 0, 0]; const all = [...COMMON, ...seeds].sort((a, b) => a.phase - b.phase || a.days - b.days)
  const cards = all.map((s): Card => ({ id: uid('k'), title: s.title, why: s.why, done: s.done, days: s.days, x: 20 + s.phase * COL, y: 60 + rows[s.phase]++ * 180, date: null, checked: false, ...(s.auto ? { auto: s.auto } : {}) }))
  return { cards, links: cards.slice(1).map((c, i) => [cards[i].id, c.id]) }
}
export const tick = (r: Project['roadmap'], auto: Card['auto']): Project['roadmap'] => ({ ...r, cards: r.cards.map((c) => (c.auto === auto ? { ...c, checked: true } : c)) })
/** Puts dates on every open card, one after another, so the board becomes a calendar. */
export function schedule(r: Project['roadmap'], start: string): Project['roadmap'] {
  let day = Date.parse(start); return { ...r, cards: r.cards.map((c) => { if (c.checked || c.note) return c; day += c.days * 86_400_000; return { ...c, date: new Date(day).toISOString().slice(0, 10) } }) }
}
export const calendarDays = (year: number, month: number) => { const first = new Date(Date.UTC(year, month, 1)); const lead = (first.getUTCDay() + 6) % 7; return Array.from({ length: 42 }, (_, i) => new Date(Date.UTC(year, month, 1 - lead + i)).toISOString().slice(0, 10)) }

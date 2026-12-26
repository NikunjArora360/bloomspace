import { inForm, pageNodes, subtree } from './site'
import type { Op, Site, SiteNode } from './schema'

/**
 * The design critic. It judges what was actually drawn: the preview measures every part,
 * and these rules compare the page before and after a change.
 */
export interface Seen { id: string; x: number; y: number; w: number; h: number; fs: number; lh: number; fw: number; ls: number; align: string; font: string; color: number[]; bg: number[] | null; chars: number; lines: number; tap: boolean; cut: boolean; opacity: number; /** Placed by hand, on purpose, so touching its neighbours is not a mistake. */ free?: boolean }
export interface Snapshot { rev: number; page: string; width: number; height: number; docWidth: number; nodes: Seen[] }
export interface Issue { rule: string; id: string; weight: 1 | 2 | 3; say: string; fix?: Op[] }
export type Mood = 'good' | 'fine' | 'careful' | 'bad'
export interface Verdict { mood: Mood; say: string; fix?: Op[]; issues: Issue[]; score: number; was: number }

const lum = (c: number[]) => { const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
export const contrast = (a: number[], b: number[]) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
export const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const blend = (c: number[], bg: number[], a: number) => [0, 1, 2].map((i) => c[i] * a + bg[i] * (1 - a))
const readable = (bg: number[]) => (contrast([17, 17, 17], bg) >= contrast([255, 255, 255], bg) ? '#111111' : '#ffffff')
const isMain = (n: SiteNode) => (n.type === 'button' || n.type === 'link') && n.role === 'primary'

export function review(site: Site, snap: Snapshot): Issue[] {
  const out: Issue[] = []; const add = (rule: string, id: string, weight: Issue['weight'], say: string, fix?: Op[]) => out.push({ rule, id, weight, say, fix })
  const node = (id: string) => site.nodes[id]; const nm = (id: string) => { const n = node(id).name; return n[0].toLowerCase() + n.slice(1) }
  // A colour is wrong on every screen. A size may only be wrong on a phone.
  const everywhere = (id: string, k: string) => ['color', 'opacity', 'lineHeight', 'letterSpacing'].includes(k) && !(k in node(id).phone)
  const style = (id: string, set: Record<string, string>): Op[] => [{ op: 'style', id, on: snap.width <= 640 && !Object.keys(set).every((k) => everywhere(id, k)) ? 'phone' : 'base', set }]
  const seen = snap.nodes.filter((s) => node(s.id) && s.w > 0 && s.h > 0 && node(s.id).role !== 'deco'); const words = seen.filter((s) => s.chars > 0)
  for (const s of words) {
    const n = node(s.id); const big = s.fs >= 24 || (s.fs >= 18.66 && s.fw >= 700)
    if (s.bg) {
      const a = (s.color[3] ?? 1) * s.opacity; const c = contrast(blend(s.color, s.bg, a), s.bg); const need = big ? 3 : 4.5
      if (c < need) add('contrast', s.id, c < need * 0.6 ? 3 : 2, c < 1.3 ? `The ${nm(s.id)} has almost disappeared into the background.` : `The ${nm(s.id)} is hard to read here. Contrast is ${c.toFixed(1)}, and it needs ${need}.`, style(s.id, { color: readable(s.bg), ...(s.opacity < 1 && n.style.opacity ? { opacity: '1' } : {}) }))
    }
    if (s.fs < 12) add('tiny', s.id, 3, `${Math.round(s.fs)}px is too small to read comfortably.`, style(s.id, { fontSize: '14px' }))
    else if (s.fs < 14 && s.chars > 60) add('small', s.id, 1, `${Math.round(s.fs)}px is small for this much text.`, style(s.id, { fontSize: '16px' }))
    if (s.lines > 1 && s.lh / s.fs < (s.fs >= 40 ? 0.76 : 1.02)) add('tight', s.id, 2, 'The lines are touching. They need a bit more room.', style(s.id, { lineHeight: s.fs > 30 ? '1.1' : '1.5' }))
    if (s.lines > 2 && s.chars / s.lines > 95) add('long-lines', s.id, 1, `About ${Math.round(s.chars / s.lines)} letters per line. Around 70 reads much easier.`, style(s.id, { maxWidth: `${Math.min(2000, Math.max(20, Math.round(s.fs * 34)))}px` }))
    if (s.align === 'center' && s.lines > 4 && s.chars > 180) add('centre-block', s.id, 1, 'Long centred text is tiring to read. Left would work better.', style(s.id, { textAlign: 'left' }))
    if (Math.abs(s.ls) > Math.max(4, s.fs * 0.09) && s.chars > 20) add('tracking', s.id, 2, 'The letters are too far apart to read as words.', style(s.id, { letterSpacing: '0px' }))
    if (s.cut) add('cut', s.id, 3, `The ${nm(s.id)} is cut off.`)
  }
  for (const s of seen) if (s.tap && (s.h < 24 || (s.h < 36 && node(s.id).type === 'button'))) add('tap', s.id, s.h < 24 ? 2 : 1, `The ${nm(s.id)} is only ${Math.round(s.h)}px tall, which is hard to tap.`, node(s.id).type === 'button' ? style(s.id, { padY: '12px' }) : undefined)
  if (snap.docWidth > snap.width + 2) {
    const wide = [...seen].filter((s) => s.x + s.w > snap.width + 2).sort((a, b) => a.w - b.w)[0]
    add('spill', wide?.id ?? site.pages[0].root, 3, `${wide ? `The ${nm(wide.id)} is` : 'Something is'} wider than the screen, so the page scrolls sideways.`, wide ? style(wide.id, { maxWidth: '100%', width: 'auto' }) : undefined)
  }
  // Hierarchy: what looks biggest should be what matters most.
  const heads = words.filter((s) => node(s.id).type === 'heading'); const h1 = heads.filter((s) => node(s.id).level === 1).sort((a, b) => b.fs - a.fs)[0]
  if (h1) {
    const rival = words.filter((s) => s.id !== h1.id && node(s.id).level !== 1 && s.fs > h1.fs && s.y < h1.y + 900).sort((a, b) => b.fs - a.fs)[0]
    if (rival) add('hierarchy', rival.id, 2, `The ${nm(rival.id)} is bigger than your main headline, so the eye goes there first.`, style(rival.id, { fontSize: `${Math.max(14, Math.round(h1.fs * 0.6))}px` }))
  }
  for (const s of words) {
    const n = node(s.id); if (n.type !== 'text' || s.chars < 40) continue
    const head = heads.find((h) => node(h.id).parent === n.parent); if (head && s.fs > head.fs && !(h1 && s.fs > h1.fs)) add('body-loud', s.id, 1, 'This text is bigger than its own heading.', style(s.id, { fontSize: '16px' }))
  }
  // Things sitting on top of each other.
  const byParent = new Map<string, Seen[]>(); for (const s of seen) { const p = node(s.id).parent; if (p) byParent.set(p, [...(byParent.get(p) ?? []), s]) }
  for (const kids of byParent.values()) for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) {
    const a = kids[i], b = kids[j]; if (a.free || b.free) continue; const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
    if (ox > 6 && oy > 6 && (ox * oy) / Math.min(a.w * a.h, b.w * b.h) > 0.14) add('overlap', b.id, 3, `The ${nm(b.id)} is sitting on top of the ${nm(a.id)}.`)
  }
  // A sticker may touch a headline. It may not hide it.
  for (const s of seen) if (s.free && node(s.id).type !== 'art' && node(s.id).style.place === 'free') for (const w of words) { if (w.id === s.id || subtree(site, s.id).some((k) => k.id === w.id) || node(w.id).style.place === 'free') continue; const ox = Math.min(s.x + s.w, w.x + w.w) - Math.max(s.x, w.x), oy = Math.min(s.y + s.h, w.y + w.h) - Math.max(s.y, w.y); if (ox > 0 && oy > 0 && (ox * oy) / (w.w * w.h) > 0.38) { add('covers', s.id, 2, `The ${nm(s.id)} is covering most of the ${nm(w.id)}.`); break } }
  const fonts = new Set(words.map((s) => s.font)); if (fonts.size > 3) add('fonts', words.find((s) => node(s.id).style.font)?.id ?? words[0].id, 1, `${fonts.size} different fonts on one page. It's starting to look busy.`)
  const sizes = new Set(words.map((s) => Math.round(s.fs))); if (sizes.size > 13) add('sizes', words[0].id, 1, `${sizes.size} different text sizes on one page. Fewer would look more deliberate.`)
  const main = seen.filter((s) => isMain(node(s.id)) && !inForm(site, s.id)).sort((a, b) => a.y - b.y)[0]
  if (main && main.y > 1600) add('buried', main.id, 1, 'Your main button is a long scroll away. Most people won\'t reach it.')
  return out
}

/** Worst first, capped per rule so one mistake repeated ten times doesn't drown everything. */
export function score(issues: Issue[]) { const by = new Map<string, number>(); for (const i of issues) by.set(i.rule, Math.min(30, (by.get(i.rule) ?? 0) + [0, 4, 10, 20][i.weight])); return Math.max(0, 100 - [...by.values()].reduce((a, b) => a + b, 0)) }

const key = (i: Issue) => `${i.rule}:${i.id}`
const PRAISE: Record<string, string> = { contrast: 'Much easier to read now.', tiny: 'Better, that was too small.', small: 'Better, easier to read.', hierarchy: 'The headline leads again.', spill: 'It fits the screen now.', 'long-lines': 'Reads much easier now.', overlap: 'Nothing is colliding any more.', covers: 'You can read the words again.', buried: 'People will see that button now.', tap: 'Easy to tap now.', cut: 'Nothing is cut off now.', tight: 'Better, it has room now.', fonts: 'Cleaner with fewer fonts.', sizes: 'Cleaner with fewer sizes.' }

/** Judges meaning, which measuring can't: did we just delete the only way to say yes? */
function meaning(before: Site, after: Site, ops: Op[], page: string): Issue | null {
  const was = pageNodes(before, page), now = pageNodes(after, page); const vis = (n: SiteNode, s: Site) => !n.hidden && !(s === after && n.parent && hiddenAbove(after, n.id))
  const forms = (l: SiteNode[], s: Site) => l.filter((n) => n.type === 'form' && vis(n, s)).length
  if (forms(was, before) && !forms(now, after)) return { rule: 'no-form', id: page, weight: 3, say: 'That was the only form on this page, so visitors can\'t reply from here now.' }
  const mains = (l: SiteNode[], s: Site) => l.filter((n) => isMain(n) && vis(n, s)).length
  if (mains(was, before) && !mains(now, after)) return { rule: 'no-button', id: page, weight: 3, say: 'That was the main button on this page. There\'s nothing left to click.' }
  const h1 = (l: SiteNode[], s: Site) => l.filter((n) => n.type === 'heading' && n.level === 1 && vis(n, s)).length
  if (h1(was, before) && !h1(now, after)) return { rule: 'no-headline', id: page, weight: 3, say: 'The page has no headline now, so it isn\'t clear what it\'s about.' }
  for (const op of ops) if (op.op === 'props' && typeof op.set.text === 'string' && after.nodes[op.id]) {
    const n = after.nodes[op.id], t = op.set.text
    if (!t.trim()) return { rule: 'empty', id: op.id, weight: 2, say: 'It\'s empty now. Add some words or delete it.' }
    if (n.type === 'button' && t.length > 32) return { rule: 'long-button', id: op.id, weight: 1, say: 'That\'s long for a button. Two or three words work better.' }
    if (n.type === 'heading' && n.level === 1 && t.length > 90) return { rule: 'long-headline', id: op.id, weight: 1, say: 'That\'s long for a headline. Half the length would hit harder.' }
    if (n.type === 'button' && /^(click here|submit|learn more)$/i.test(t.trim())) return { rule: 'vague-button', id: op.id, weight: 1, say: `"${t.trim()}" is a bit vague. Say what happens when they click.` }
  }
  return null
}
const hiddenAbove = (s: Site, id: string) => { let p = s.nodes[id]?.parent; while (p) { if (s.nodes[p].hidden) return true; p = s.nodes[p].parent } return false }

export function judge(args: { before: Site; after: Site; was: Snapshot; now: Snapshot; ops: Op[] }): Verdict {
  const { before, after, was, now, ops } = args; const a = review(before, was), b = review(after, now)
  const oldKeys = new Map(a.map((i) => [key(i), i])); const newKeys = new Set(b.map(key))
  const fresh = b.filter((i) => { const o = oldKeys.get(key(i)); return !o || i.weight > o.weight }); const solved = a.filter((i) => !newKeys.has(key(i)) && after.nodes[i.id])
  const m = meaning(before, after, ops, now.page); if (m) fresh.unshift(m)
  fresh.sort((x, y) => y.weight - x.weight); const base = { issues: b, score: score(m ? [...b, m] : b), was: score(a) }
  const worst = fresh[0]
  if (worst) return { ...base, mood: worst.weight === 1 ? 'careful' : 'bad', say: worst.say, fix: worst.fix }
  if (solved.length) { solved.sort((x, y) => y.weight - x.weight); return { ...base, mood: 'good', say: PRAISE[solved[0].rule] ?? 'Better than before.' } }
  return { ...base, ...quiet(before, after, was, now, ops) }
}

/** Nothing broke and nothing was fixed. Say something true and short. */
function quiet(before: Site, after: Site, was: Snapshot, now: Snapshot, ops: Op[]): { mood: Mood; say: string; fix?: Op[] } {
  const op = ops[0]; const id = op && 'id' in op ? op.id : ''; const n = after.nodes[id]
  const p = was.nodes.find((x) => x.id === id), q = now.nodes.find((x) => x.id === id)
  if (op?.op === 'style' && n && p && q) {
    if ('x' in op.set || 'y' in op.set) return { mood: 'good', say: 'Nice spot. Nothing important is covered.' }
    const still = review(after, now).find((i) => i.id === id); if (still) return { mood: 'careful', say: `Still not right. ${still.say}`, fix: still.fix }
    if ('fontSize' in op.set) { if (n.level === 1) return q.fs > p.fs ? { mood: 'good', say: 'Good call, the headline has more presence.' } : { mood: 'fine', say: 'Smaller, and it still leads the page.' }; return { mood: 'fine', say: q.fs > p.fs ? 'Bigger, and it still fits the page.' : 'Smaller, still easy to read.' } }
    if (('color' in op.set || 'background' in op.set) && q.bg) return { mood: 'good', say: q.chars ? ((c) => `Works. Contrast is ${c.toFixed(1)}, ${c >= 4.5 ? 'easy to read' : 'fine this big, not any smaller'}.`)(contrast(q.color, q.bg)) : 'Works. Everything on it is still readable.' }
    if ('gap' in op.set || 'padY' in op.set || 'padX' in op.set || 'marginTop' in op.set || 'marginBottom' in op.set) return now.height > was.height * 1.12 ? { mood: 'careful', say: 'More room, but the page got a lot longer.' } : { mood: 'fine', say: 'The spacing still works.' }
    if ('textAlign' in op.set) return { mood: 'fine', say: 'Works. Match the parts next to it and it\'ll look intentional.' }
  }
  if (op?.op === 'move' && p && q) { const up = q.y < p.y; const main = subtree(after, id).some(isMain); return main ? (up ? { mood: 'good', say: 'The button is easier to find there.' } : { mood: 'careful', say: 'The button is further down now, so fewer people will see it.' }) : { mood: 'fine', say: up ? 'Higher up, so it gets read sooner.' : 'Lower down, so it gets read later.' } }
  if (op?.op === 'props' && op.set.hidden === true) return { mood: 'fine', say: 'Hidden. You can bring it back any time.' }
  if (op?.op === 'remove') return Object.keys(before.nodes).length > 25 ? { mood: 'good', say: 'Removed. The page is better for it.' } : { mood: 'fine', say: 'Removed.' }
  return { mood: 'fine', say: 'Looks fine.' }
}

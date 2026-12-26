import { contrast, rgb } from '../core/critic'
import { applyOps, copyNodes } from '../core/ops'
import { uid, type Op, type Site, type SiteNode } from '../core/schema'
import { ancestors, pageNodes, subtree } from '../core/site'
import type { Asked } from './types'
import { ask, box, btn, card, form, grid, h, img, put, section, t, table } from './kit'

/** Understands plain edit requests without a model. When it doesn't understand, it says so. */
export type Read = { do: 'ops'; ops: Op[]; say: string; label: string } | { do: 'which'; say: string; options: { id: string; label: string }[] } | { do: 'say'; say: string }

const COLORS: Record<string, string> = { black: '#111111', white: '#ffffff', grey: '#6b6b6b', gray: '#6b6b6b', 'light grey': '#eeeeee', 'light gray': '#eeeeee', 'dark grey': '#333333', 'dark gray': '#333333', red: '#c62828', 'dark red': '#7f1d1d', crimson: '#a3122a', orange: '#d9480f', yellow: '#f2c200', 'light yellow': '#fff3b0', gold: '#a67c00', green: '#1b7a3d', 'dark green': '#0f4d27', 'light green': '#d3f2dc', teal: '#0b7285', blue: '#1558d6', navy: '#14213d', 'dark blue': '#14213d', 'light blue': '#d6e6ff', purple: '#6b2fa0', pink: '#d6336c', 'light pink': '#ffe0ea', brown: '#6d4c2f', beige: '#f3ead8', cream: '#fbf5e6' }
const colorIn = (x: string) => { const hex = /#[0-9a-f]{6}\b/i.exec(x)?.[0]; if (hex) return { hex, word: hex }; const word = Object.keys(COLORS).sort((a, b) => b.length - a.length).find((c) => new RegExp(`\\b${c}\\b`, 'i').test(x)); return word ? { hex: COLORS[word], word } : null }
const px = (n: number, min = 8, max = 160) => `${Math.round(Math.min(max, Math.max(min, n)))}px`
const cut = (s: string, n = 34) => (s.length > n ? `${s.slice(0, n)}...` : s)
export const label = (n: SiteNode) => (n.text && !n.text.includes('{{') ? `${n.type === 'heading' ? 'Heading' : n.type === 'button' ? 'Button' : n.type === 'link' ? 'Link' : 'Text'} "${cut(n.text)}"` : n.name)

type Found = { nodes: SiteNode[] } | { many: SiteNode[] } | null
const NOUNS: [RegExp, (n: SiteNode) => boolean, 'first' | 'any'][] = [
  [/\b(headline|main (heading|title)|title)\b/, (n) => n.type === 'heading' && n.level === 1, 'first'], [/\b(footer)\b/, (n) => n.role === 'footer', 'first'], [/\b(header|top bar)\b/, (n) => n.role === 'header', 'first'],
  [/\b(main|primary) button\b/, (n) => n.type === 'button' && n.role === 'primary', 'first'], [/\bcards?\b/, (n) => n.role === 'card', 'any'], [/\bbuttons?\b/, (n) => n.type === 'button', 'any'], [/\b(headings?|titles)\b/, (n) => n.type === 'heading', 'any'],
  [/\b(pictures?|images?|photos?)\b/, (n) => n.type === 'image', 'any'], [/\bform\b/, (n) => n.type === 'form', 'any'], [/\blinks?\b/, (n) => n.type === 'link', 'any'], [/\b(text|paragraphs?)\b/, (n) => n.type === 'text', 'any'],
]
const ALL = /\b(everything|(?:whole|entire) (?:page|site)|it all)\b/
const SKIP = new Set(['everything', 'price', 'the', 'and', 'text', 'button', 'heading', 'link', 'section', 'make', 'move', 'this', 'that', 'with', 'page', 'main', 'row', 'box', 'your', 'you', 'version'])
function find(x: string, a: { site: Site; selected: string | null; page: string }): Found {
  const all = pageNodes(a.site, a.page).filter((n) => n.type !== 'page'); const plural = /\b(all|every|each)\b/.test(x) || /\b(cards|buttons|headings|titles|pictures|images|photos|links|paragraphs)\b/.test(x)
  const sel = a.selected ? a.site.nodes[a.selected] : null
  if (sel && /\b(it|this|that|here|selected)\b/.test(x)) return { nodes: [sel] }
  if (ALL.test(x)) return { nodes: subtree(a.site, a.site.pages.find((p) => p.id === a.page)?.root ?? a.site.pages[0].root).filter((n) => ['heading', 'text', 'button', 'link'].includes(n.type) && !n.hidden) }
  // "the opening hours" finds the part actually called that.
  const said = new Set(x.match(/[a-z0-9]{3,}/g)?.filter((w) => !SKIP.has(w)) ?? [])
  const named = all.map((n) => { const w = [...new Set(`${n.name}`.toLowerCase().match(/[a-z0-9]{3,}/g)?.filter((k) => !SKIP.has(k)) ?? [])]; return { n, all: w.length > 0 && w.every((k) => said.has(k)), size: w.length } }).filter((r) => r.all).sort((p, q) => q.size - p.size)
  if (named.length) return { nodes: [named[0].n] }
  for (const [r, is, how] of NOUNS) if (r.test(x)) {
    let hits = all.filter(is); const inside = sel ? hits.filter((n) => n.id === sel.id || ancestors(a.site, n.id).some((p) => p.id === sel.id)) : []
    if (inside.length) hits = inside
    if (!hits.length) return null
    if (how === 'first' || hits.length === 1) return { nodes: [hits[0]] }
    return plural ? { nodes: hits } : { many: hits }
  }
  if (/\b(page|site|background)\b/.test(x) && !sel) return null
  return sel ? { nodes: [sel] } : null
}

const SECTIONS: [RegExp, string, (u: string, site: Site) => { ops: Op[]; tree: ReturnType<typeof section>; logic?: boolean }][] = [
  [/\b(faq|questions)\b/, 'FAQ', (u) => ({ ops: [], tree: section(u, 'FAQ', {}, h(2, `${u}-title`, 'Before you ask'), grid(`${u}-grid`, 'Questions', {}, ...['How long does it take?', 'What does it cost?', 'What if I change my mind?', 'Who do I talk to?'].map((q, i) => box(`${u}-q${i}`, `Question ${i + 1}`, {}, h(3, `${u}-q${i}-t`, q), t(`${u}-q${i}-a`, 'Write the honest answer here.', { sample: true }))))) })],
  [/\b(testimonials?|reviews?)\b/, 'Reviews', (u) => ({ ops: [], tree: section(u, 'Reviews', { style: { background: '$surface' } }, h(2, `${u}-title`, 'What people say'), grid(`${u}-grid`, 'Review list', { style: { columns: '3' } }, ...[1, 2, 3].map((i) => card(`${u}-r${i}`, `Review ${i}`, { style: { background: '$bg' } }, t(`${u}-r${i}-a`, 'Ask a real person for one sentence and put it here.', { sample: true }), t(`${u}-r${i}-b`, 'Their name', { sample: true, style: { fontWeight: '700' } }))))) })],
  [/\b(pricing|prices)\b/, 'Pricing', (u) => ({ ops: [], tree: section(u, 'Pricing', {}, h(2, `${u}-title`, 'What it costs'), grid(`${u}-grid`, 'Price list', { style: { columns: '3' } }, ...['Small', 'Usual', 'Everything'].map((k, i) => card(`${u}-p${i}`, `${k} price`, {}, h(3, `${u}-p${i}-t`, k), t(`${u}-p${i}-c`, 'Your price', { sample: true, style: { fontSize: '26px', fontWeight: '700' } }), t(`${u}-p${i}-d`, 'What they get, in one line.', { sample: true }))))) })],
  [/\b(gallery|photos|pictures)\b/, 'Gallery', (u) => ({ ops: [], tree: section(u, 'Gallery', {}, h(2, `${u}-title`, 'A closer look'), grid(`${u}-grid`, 'Gallery pictures', { style: { columns: '3' } }, ...[1, 2, 3].map((i) => img(`${u}-i${i}`, `Gallery picture ${i}`, { sample: true })))) })],
  [/\b(contact|sign ?up|newsletter|waitlist)\b/, 'Contact form', (u, site) => { const id = site.collections.some((c) => c.id === 'contacts') ? null : table('contacts', 'Contacts', 'private', [['name', 'Name', 'text'], ['email', 'Email', 'email'], ['message', 'Message', 'long', false]]); return { logic: true, ops: id ? [id] : [], tree: section(u, 'Contact form section', {}, box(`${u}-box`, 'Contact box', { style: { maxWidth: '560px' } }, h(2, `${u}-title`, 'Talk to us'), t(`${u}-note`, 'We only use your email to reply.'), form(`${u}-form`, 'Contact form', 'contacts', 'Got it. We will write back.', ask(`${u}-name`, 'Name', 'text', 'name'), ask(`${u}-email`, 'Email', 'email', 'email'), ask(`${u}-message`, 'Message', 'long', 'message', { required: undefined }), btn(`${u}-send`, 'Send it')))) } }],
]

export function interpret(raw: string, a: Asked): Read {
  const site = a.project.site; const text = raw.trim(); const ctx = { site, selected: a.selected, page: a.page }
  const quoted = /["“”](.+?)["“”]/.exec(text)?.[1]; const x = text.toLowerCase()
  const size = (n: SiteNode) => a.snap?.nodes.find((s) => s.id === n.id)?.fs ?? ((parseFloat(n.style.fontSize ?? '') || 0) * (n.style.fontSize?.endsWith('vw') ? 12 : 1) || (n.type === 'heading' ? 16 * site.theme.scale ** (5 - (n.level ?? 2)) : 16))
  const root = site.pages.find((p) => p.id === a.page)?.root ?? site.pages[0].root

  if (/\b(what'?s wrong|review|critique|how does it look|be honest)\b/.test(x) && !/\badd\b/.test(x)) {
    const top = [...a.issues].sort((p, q) => q.weight - p.weight).slice(0, 3)
    return { do: 'say', say: top.length ? `Here's what I'd look at:\n${top.map((i) => `- ${i.say}`).join('\n')}\nSay "fix it" and I'll sort them out.` : "It looks good to me. If anything, I'd spend time on the words next." }
  }
  if (/\bfix (it|this|the design|them|everything|all)\b/.test(x)) { const ops = a.issues.flatMap((i) => i.fix ?? []); return ops.length ? { do: 'ops', ops, label: 'Fix design problems', say: `Fixed ${ops.length === 1 ? 'one thing' : `${ops.length} things`}.` } : { do: 'say', say: 'Nothing on this page needs fixing.' } }
  if (/\b(un)?lock\b/.test(x)) return { do: 'say', say: 'Locking is yours to do. Click the part, then press Lock.' }

  if (/\b(add|create|insert|new)\b/.test(x)) {
    const pageName = /\b(?:add|create|new)\b.*?\bpage\b(?:\s+(?:called|named))?\s*["“]?([a-z0-9 ]{2,30})?/i.exec(text)
    if (/\bpage\b/.test(x) && !/\b(section|to (this|the) page)\b/.test(x)) {
      const before = /\b(?:add|create)\s+(?:an?\s+|new\s+)*([a-z0-9 ]{2,24}?)\s+page\b/i.exec(text)?.[1]; const n = (quoted ?? pageName?.[1] ?? before ?? '').replace(/^(new|a|an)\s+/i, '').trim()
      if (!n) return { do: 'say', say: 'What should the page be called? Try: add a page called Prices.' }
      const id = n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); if (!/^[a-z]/.test(id) || site.pages.some((p) => p.id === id)) return { do: 'say', say: `There's already a page like that, or the name won't work. Try another.` }
      const title = n[0].toUpperCase() + n.slice(1); const nav = site.nodes['site-nav']
      return { do: 'ops', label: `Add ${title} page`, say: `Added a ${title} page. What should go on it?`, ops: [{ op: 'page.add', index: 99, page: { id, title, path: `/${id}`, description: '', root: `root-${id}` } }, put(`root-${id}`, section(`${id}-top`, `${title} section`, {}, h(1, `${id}-title`, title), t(`${id}-text`, 'Write what this page is for.', { sample: true }))), ...(nav ? [put('site-nav', { node: { id: `nav-${id}`, type: 'link', name: `Link "${title}"`, text: title, href: `page:${id}`, parent: null, children: [], style: {}, phone: {} }, kids: [] })] : [])] }
    }
    const kind = SECTIONS.find(([r]) => r.test(x))
    if (kind) {
      const twin = site.nodes[root].children.map((c) => site.nodes[c]).find((n) => n.name.toLowerCase() === kind[1].toLowerCase() || n.name === `${kind[1]} section`)
      if (twin && !/\b(another|second|one more|extra)\b/.test(x)) return { do: 'say', say: `This page already has that: "${twin.name}". If you want a second one, say "add another".` }
      const made = kind[2](uid('s'), site); const r = site.nodes[root]; const sel = a.selected ? [site.nodes[a.selected], ...ancestors(site, a.selected)].find((n) => n?.type === 'section' && n.parent === root) : null
      return { do: 'ops', label: `Add ${kind[1]}`, ops: [...made.ops, put(root, made.tree, sel ? r.children.indexOf(sel.id) + 1 : r.children.length)], say: made.logic ? 'Added a contact form. Replies show up in Data, and only you can see them.' : `Added ${kind[1] === 'FAQ' ? 'an FAQ' : kind[1].toLowerCase()}. The words are placeholders, so swap in your own.` }
    }
    const holder = a.selected ? [site.nodes[a.selected], ...ancestors(site, a.selected)].find((n) => n && ['box', 'section'].includes(n.type) && !n.role) : null
    if (/\b(button|text|heading|paragraph)\b/.test(x)) {
      if (!holder) return { do: 'say', say: 'Click where it should go first, then ask me again.' }
      const id = uid('a'); const heading = /\bheading\b/.test(x), button = /\bbutton\b/.test(x)
      return { do: 'ops', label: 'Add a part', say: button ? "Added. Tell me where it should link to." : 'Added.', ops: [put(holder.id, button ? btn(id, quoted ?? 'New button', { role: 'secondary' }) : heading ? h(3, id, quoted ?? 'New heading') : t(id, quoted ?? 'New text', quoted ? {} : { sample: true }))] }
    }
    return { do: 'say', say: 'I can add a page, FAQ, reviews, pricing, gallery, contact form, button, heading or text. That\'s everything I can add in demo mode.' }
  }

  const color = colorIn(quoted ? x.replace(quoted.toLowerCase(), '') : x)
  if (color && (/\b(accent|brand|main) colou?r\b/.test(x) || /\beverything\b/.test(x) || /\b(whole|entire) (site|page)\b/.test(x) || /\bpage background\b/.test(x))) {
    const c = { ...site.theme.colors }; const ink = (bg: string) => (contrast(rgb('#111111'), rgb(bg)) >= contrast(rgb('#ffffff'), rgb(bg)) ? '#111111' : '#ffffff')
    if (/accent|brand|main|everything/.test(x)) { c.accent = color.hex; c.onAccent = ink(color.hex) } else { const on = ink(color.hex); Object.assign(c, { bg: color.hex, text: on, muted: on === '#ffffff' ? '#cccccc' : '#444444' }); const dark = on === '#ffffff'; c.surface = dark ? '#262626' : '#f0f0f0'; if (contrast(rgb(c.accent), rgb(c.bg)) < 3) { c.accent = on; c.onAccent = ink(on) } }
    return { do: 'ops', label: `Colour: ${color.word}`, say: `Done, the site is ${color.word} now, and the text is still easy to read.`, ops: [{ op: 'theme', theme: { ...site.theme, colors: c } }] }
  }

  const hit = find(quoted ? x.replace(quoted.toLowerCase(), '') : x, ctx)
  if (ALL.test(x) && /\b(delete|remove|get rid of|hide|move|duplicate|copy)\b/.test(x)) return { do: 'say', say: "That would clear the whole page, so tell me which part. To start over, go back to an earlier version in Files." }
  const VERB = /\b(bigger|larger|smaller|bold|bolder|lighter|cent(er|re)d?|left|right|delete|remove|hide|show|duplicate|copy|move|round|rounder|rounded|pill|square|sharp|space|spacing|airy|tighter|wider|narrower|columns?|shadow|border|serif|mono|pixel|poster|chunky|script|grotesk|newspaper|tilt|rotate|crooked|animate|animation|float|link|go to|goes to|open|say|says|read|text|rename|change|louder|quieter)\b/
  if (!VERB.test(x) && !color) return { do: 'say', say: "I'm in demo mode, so I only understand clear edits. Try: make the headline bigger, move this up, or make the button blue." }
  if (!hit) return { do: 'say', say: 'Which part? Click it, or name it: the headline, the main button, the footer.' }
  if ('many' in hit) return { do: 'which', say: `I see ${hit.many.length} of those. Which one?`, options: hit.many.slice(0, 7).map((n) => ({ id: `aim:${n.id}`, label: label(n) })) }
  const nodes = hit.nodes; const one = nodes[0]; const what = nodes.length > 1 ? `${nodes.length} parts` : label(one)
  const each = (fn: (n: SiteNode) => Op[], say: string): Read => { const ops = nodes.flatMap(fn); return ops.length ? { do: 'ops', ops, say, label: `${cut(text, 60)}` } : { do: 'say', say: "That part can't do that." } }
  const st = (n: SiteNode, set: Record<string, string | null>): Op => ({ op: 'style', id: n.id, on: 'base', set })

  const go = /\b(?:go(?:es)? to|links? to|open)\s+(?:the\s+)?["“]?([a-z0-9 :/._@-]+?)["”]?(?:\s+page)?[.!]?$/i.exec(text)
  if (go && (one.type === 'button' || one.type === 'link')) {
    const dest = go[1].trim(); const p = site.pages.find((q) => q.title.toLowerCase() === dest.toLowerCase() || q.id === dest.toLowerCase())
    if (p) return { do: 'ops', label: 'Change where it goes', say: `Done. It goes to ${p.title} now.`, ops: [{ op: 'logic', id: one.id, set: one.type === 'link' ? { href: `page:${p.id}` } : { action: [{ do: 'navigate', page: p.id }] } }] }
    if (/^https?:\/\/\S+$/.test(dest) && one.type === 'link') return { do: 'ops', label: 'Change where it goes', say: 'Done. That link opens another website now.', ops: [{ op: 'logic', id: one.id, set: { href: dest } }] }
    return { do: 'say', say: `I can't find a page called "${dest}". You have: ${site.pages.map((q) => q.title).join(', ')}.` }
  }
  if (quoted && ['heading', 'text', 'button', 'link'].includes(one.type)) return { do: 'ops', label: 'Change words', ops: [{ op: 'props', id: one.id, set: { text: quoted } }], say: 'Changed.' }
  if (/\b(delete|remove|get rid of)\b/.test(x)) return each((n) => [{ op: 'remove', id: n.id }], `${what} is gone. Undo brings it back.`)
  if (/\bhide\b/.test(x)) return each((n) => [{ op: 'props', id: n.id, set: { hidden: true } }], 'Hidden.')
  if (/\bshow\b/.test(x)) return each((n) => [{ op: 'props', id: n.id, set: { hidden: null } }], 'Back.')
  if (/\b(duplicate|copy)\b/.test(x)) return one.parent ? { do: 'ops', label: 'Duplicate', say: 'Made a copy.', ops: [{ op: 'insert', parent: one.parent, index: site.nodes[one.parent].children.indexOf(one.id) + 1, nodes: copyNodes(site, one.id) }] } : { do: 'say', say: "That can't be copied." }
  if (/\bmove\b/.test(x) || /\b(higher|lower)\b/.test(x)) {
    const p = one.parent && site.nodes[one.parent]; if (!p) return { do: 'say', say: "That can't move." }
    const i = p.children.indexOf(one.id); const last = p.children.length - 1; const to = /\b(top|first)\b/.test(x) ? 0 : /\b(bottom|last|end)\b/.test(x) ? last : /\b(down|lower|later|right)\b/.test(x) ? i + 1 : i - 1
    if (to < 0 || to > last || to === i) return { do: 'say', say: "It's already as far as it goes." }
    return { do: 'ops', label: 'Move', say: 'Moved.', ops: [{ op: 'move', id: one.id, parent: p.id, index: to }] }
  }
  if (color) {
    const back = /\bbackground\b/.test(x); const ink = contrast(rgb('#111111'), rgb(color.hex)) >= contrast(rgb('#ffffff'), rgb(color.hex)) ? '#111111' : '#ffffff'
    return each((n) => {
      if (n.type === 'button' && !/\btext\b/.test(x)) return [st(n, { background: color.hex, color: ink })]
      if (back || ['section', 'box', 'row', 'grid', 'form'].includes(n.type)) return [st(n, { background: color.hex, color: ink })]
      return n.type === 'image' || n.type === 'divider' ? [] : [st(n, { color: color.hex })]
    }, `Done, it's ${color.word} now.`)
  }
  const much = /\b(much|way|a lot|huge)\b/.test(x)
  if (/\b(bigger|larger|louder)\b/.test(x) || /\b(smaller|quieter)\b/.test(x)) {
    const up = /\b(bigger|larger|louder)\b/.test(x); const k = up ? (much ? 1.6 : 1.25) : much ? 0.62 : 0.8
    return each((n) => {
      if (n.type === 'button') return [st(n, { fontSize: px(size(n) * (up ? 1.12 : 0.92)), padY: px(up ? 18 : 10, 0, 400), padX: px(up ? 32 : 16, 0, 300) })]
      if (n.type === 'heading' || n.type === 'text' || n.type === 'link') return [st(n, { fontSize: px(size(n) * k) })]
      if (n.type === 'image') return [st(n, { width: up ? '100%' : '60%' })]
      if (n.type === 'section') return [st(n, { padY: px((parseFloat(n.style.padY ?? '') || 64 * site.theme.space) * k, 0, 400) })]
      return subtree(site, n.id).filter((c) => c.type === 'heading' || c.type === 'text').map((c) => st(c, { fontSize: px(size(c) * (up ? 1.12 : 0.9)) }))
    }, up ? 'Made it bigger.' : 'Made it smaller.')
  }
  if (/\b(bold|bolder)\b/.test(x)) return each((n) => (n.type === 'image' ? [] : [st(n, { fontWeight: '800' })]), 'Made it bolder.')
  if (/\blighter\b/.test(x)) return each((n) => (n.type === 'image' ? [] : [st(n, { fontWeight: '400' })]), 'Made it lighter.')
  const side = /\bcent(er|re)d?\b/.test(x) ? 'center' : /\bleft\b/.test(x) ? 'left' : /\bright\b/.test(x) ? 'right' : null
  if (side) return each((n) => { const al = side === 'center' ? 'center' : side === 'left' ? 'start' : 'end'; return n.type === 'section' ? [st(n, { textAlign: side }), ...n.children.map((c) => site.nodes[c]).filter((c) => c.type === 'box').map((c) => st(c, { textAlign: side, align: al })), ...subtree(site, n.id).filter((c) => c.type === 'row').map((c) => st(c, { justify: al }))] : ['box', 'form'].includes(n.type) ? [st(n, { textAlign: side, align: al })] : n.type === 'row' ? [st(n, { justify: al })] : [st(n, { textAlign: side })] }, 'Done.')
  if (/\b(round|rounder|rounded|pill)\b/.test(x)) return each((n) => [st(n, { radius: n.type === 'button' ? '100px' : '24px' })], 'Rounded the corners.')
  if (/\b(square|sharp)\b/.test(x)) return each((n) => [st(n, { radius: '0px' })], 'Squared the corners.')
  if (/\b(space|spacing|airy|tighter)\b/.test(x)) { const less = /\b(less|tighter|reduce)\b/.test(x); return each((n) => (n.type === 'section' ? [st(n, { padY: px((parseFloat(n.style.padY ?? '') || 64 * site.theme.space) * (less ? 0.65 : 1.4), 0, 400) })] : ['box', 'row', 'grid', 'form'].includes(n.type) ? [st(n, { gap: px((parseFloat(n.style.gap ?? '') || 16) * (less ? 0.6 : 1.6), 0, 200) })] : [st(n, { marginBottom: less ? '0px' : '24px' })]), less ? 'Tightened it up.' : 'Gave it more room.') }
  if (/\bwider\b/.test(x)) return each((n) => [st(n, { maxWidth: '100%', width: '100%' })], 'Wider.')
  if (/\bnarrower\b/.test(x)) return each((n) => [st(n, { maxWidth: '560px' })], 'Narrower.')
  const cols = /\b([1-6]|one|two|three|four)\s+columns?\b/.exec(x)?.[1]
  if (cols) return each((n) => { const g = n.type === 'grid' ? n : subtree(site, n.id).find((c) => c.type === 'grid') ?? ancestors(site, n.id).find((c) => c.type === 'grid'); return g ? [st(g, { columns: ({ one: '1', two: '2', three: '3', four: '4' } as Record<string, string>)[cols] ?? cols })] : [] }, 'Done.')
  if (/\bshadow\b/.test(x)) return each((n) => [st(n, { shadow: /\b(no|without)\b/.test(x) ? 'none' : 'soft' })], 'Done.')
  if (/\bborder\b/.test(x)) return each((n) => [st(n, { border: /\b(no|without)\b/.test(x) ? 'none' : 'thin' })], 'Done.')
  const face = /\b(pixel|poster|chunky|script|wide|tight|grotesk|newspaper)\b.*\b(font|type|letters?|typeface)\b/.exec(x)?.[1]; if (face) return each((n) => (n.type === 'image' || n.type === 'art' ? [] : [st(n, { font: face === 'newspaper' ? 'news' : face })]), 'Changed the font.')
  if (/\b(tilt|rotate|crooked)\b/.test(x)) return each((n) => [st(n, { rotate: /\b(straight|no|un)\b/.test(x) ? '0deg' : /\bright\b/.test(x) ? '5deg' : '-5deg' })], 'Tilted it a little.')
  if (/\b(animate|animation|move in|float)\b/.test(x)) return each((n) => [st(n, { motion: /\bfloat\b/.test(x) ? 'float' : ['heading'].includes(n.type) ? 'words' : 'rise' })], 'It moves now. Switch to Build to see it.')
  if (/\b(serif|mono)\b/.test(x)) return each((n) => [st(n, { font: /\bsans/.test(x) ? 'sans' : /\bmono\b/.test(x) ? 'mono' : 'serif' })], 'Changed the font.')
  return { do: 'say', say: 'Put the new words in quotes, like: change the headline to "Come hungry".' }
}

const STARTS = 'make|move|add|delete|remove|hide|show|change|duplicate|copy|center|centre|put|set|rename|give|turn'
/** "Make the headline bigger and move it up" is two jobs. Each one sees the result of the last. */
export function interpretAll(raw: string, a: Asked): Read {
  const quoted = /["“”]/.test(raw); const parts = quoted ? [raw] : raw.split(new RegExp(`\\s*(?:[;.\\n]+|,?\\s+and then|,?\\s+then|,?\\s+and|,)\\s+(?=(?:${STARTS})\\b)`, 'i')).filter((p) => p.trim())
  if (parts.length < 2) return interpret(raw, a)
  let project = a.project; let selected = a.selected; const ops: Op[] = []; const say: string[] = []
  for (const p of parts.slice(0, 6)) {
    const r = interpret(p, { ...a, project, selected })
    if (r.do === 'which') return ops.length ? { do: 'ops', ops, label: cut(raw, 60), say: `${say.join(' ')} But "${p.trim()}" could mean ${r.options.length} things. Click one and ask again.` } : r
    if (r.do === 'say') { say.push(`I didn't get "${p.trim()}".`); continue }
    try { project = { ...project, site: applyOps(project.site, r.ops, { by: 'ai', scope: a.mode === 'edit' ? 'design' : 'build' }).site } } catch (e) { say.push((e as Error).message); continue }
    ops.push(...r.ops); say.push(r.say); const first = r.ops[0]; if (first && 'id' in first && first.op !== 'remove' && project.site.nodes[first.id]) selected = first.id
  }
  return ops.length ? { do: 'ops', ops, label: cut(raw, 60), say: say.join(' ') } : { do: 'say', say: say.join(' ') }
}

import { rating, type Report } from '../core/project'
import { move, weigh } from './argue'
import { interpretAll } from './interpret'
import { recipeById, recipeFor } from './demos'
import { fetchPictures, pictures } from './pictures'
import type { Brain, BrainEvent, Turn } from './types'

/** Scripted, free and offline. It follows the same rules a real model will have to follow. */
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
async function* talk(text: string): AsyncGenerator<BrainEvent> { for (const w of text.match(/\s*\S+\s*/g) ?? []) { yield { type: 'say', text: w }; await wait(18) } }

const replies = (r: Report, i: number) => { const c = r.challenges[i]; return c ? [...c.hints.map((h, k) => ({ id: `hint:${k}`, label: h })), { id: 'skip', label: 'Skip this' }] : [] }
function* choose(r: Report): Generator<BrainEvent> {
  yield { type: 'options', options: [...(r.better ? [{ id: 'take:better', label: "Yes, let's do that" }] : []), { id: 'take:mine', label: r.better ? 'Keep my original idea' : 'Show me some directions' }] }
}
const outOfTen = (r: Report) => Math.max(1, Math.round(rating(r) / 10))
const suggest = (r: Report) => (r.better ? `Here's what I'd do: ${r.better.idea[0].toLowerCase()}${r.better.idea.slice(1)}\n\nWant to go with that?` : "That's enough for me to start. I'll sketch a few directions next.")

export const demoBrain: Brain = {
  name: 'Demo',
  read(prompt) { const r = recipeFor(prompt); return { recipe: r.id, pages: r.pages } },

  async *idea(a): Turn {
    const r = recipeById(a.project.recipe).report(a.project.prompt); await wait(500)
    yield { type: 'report', report: r, name: r.title }
    yield* talk(`${r.verdict} Right now I'd call it a ${outOfTen(r)} out of 10.${r.challenges.length ? `\n\n${r.challenges[0].say}` : ''}`)
    if (r.challenges.length) yield { type: 'options', options: replies(r, 0) }; else yield* choose(r)
  },

  async *argue(a): Turn {
    const r = a.project.report!; const i = a.project.asked; const c = r.challenges[i]; await wait(350)
    if (!c || a.text === 'skip') { yield* talk(suggest(r)); yield* choose(r); return }
    const said = a.project.chat.filter((m) => m.who === 'you').slice(1, -1).map((m) => m.text); const w = weigh(a.text, said, i); const next = move(r, c.axis, w.points, w.why)
    if (w.points) yield { type: 'report', report: next, name: a.project.name }
    const from = outOfTen(r), to = outOfTen(next); yield* talk(`${w.say}${to > from ? ` That makes it more like a ${to} out of 10.` : ''}`)
    // Two questions is plenty. After that, it is time to make something.
    const q = i < 1 ? r.challenges[i + 1] : undefined
    if (q) { yield* talk(`\n\n${q.say}`); yield { type: 'options', options: replies(r, i + 1) } } else { yield* talk(`\n\n${suggest(next)}`); yield* choose(next) }
  },

  async *looks(a): Turn {
    const r = recipeById(a.project.recipe); await wait(300); yield { type: 'looks', looks: r.looksFor?.(a.project.prompt) ?? r.looks }; yield* talk('I sketched three directions for your homepage. Open each one, then pick your favourite.')
  },
  warm: (id) => fetchPictures(recipeById(id).pictures ?? []),
  sketch(p, look) {
    const r = recipeById(p.recipe); const looks = p.looks.length ? p.looks : r.looks; const l = looks.find((x) => x.id === look) ?? looks[0]
    const parts = r.build({ better: p.choice === 'better', on: new Set(['base', 'hero']), theme: l.theme, look: l.id, prompt: p.prompt, promise: p.promise })
    return { ops: parts.flatMap((s) => s.ops), assets: Object.fromEntries(pictures(r.pictures ?? []).map((x) => [x.id, { name: x.name, type: 'image/webp' as const, data: x.data }])) }
  },

  async *plan(a): Turn {
    const p = recipeById(a.project.recipe).plan(a.project.choice === 'better', a.project.prompt); await wait(450)
    yield { type: 'plan', plan: p }; yield* talk(`${p.summary}\n\nUntick anything you don't want, then press Build.`)
  },

  async *build(a): Turn {
    const p = a.project; const r = recipeById(p.recipe); const on = new Set(p.plan!.steps.filter((s) => s.on).map((s) => s.id)); const theme = p.looks.find((l) => l.id === p.look)?.theme ?? r.looks[0].theme
    yield* talk('On it.'); await fetchPictures(r.pictures ?? []); for (const x of pictures(r.pictures ?? [])) yield { type: 'asset', ...x }
    for (const s of r.build({ better: p.choice === 'better', on, theme, look: p.look ?? '', prompt: p.prompt, promise: p.promise })) {
      yield { type: 'step', id: s.id, state: 'now' }
      for (const op of s.ops) { await wait(op.op === 'insert' ? 320 : 60); yield { type: 'ops', label: p.plan!.steps.find((x) => x.id === s.id)?.title ?? 'Build', ops: [op] } }
      yield { type: 'step', id: s.id, state: 'done' }
    }
    yield { type: 'roadmap', cards: r.roadmap }; yield* talk(`\n\n${r.done}`)
    yield { type: 'options', options: r.next.map((label, i) => ({ id: `try:${i}`, label })) }
  },

  async *edit(a): Turn {
    await wait(300); const r = interpretAll(a.text, a)
    if (r.do === 'say') { yield { type: 'free' }; yield* talk(r.say); return }
    if (r.do === 'which') { yield { type: 'free' }; yield* talk(r.say); yield { type: 'options', options: r.options }; return }
    if (a.mode === 'plan') { yield { type: 'free' }; yield* talk(`I'd do this: ${r.label.toLowerCase()}. I haven't changed anything yet.`); yield { type: 'propose', ops: r.ops }; return }
    yield { type: 'ops', label: r.label, ops: r.ops }; yield* talk(r.say)
  },
}

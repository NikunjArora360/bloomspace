import { AXIS_NAMES, rating, type Report } from '../core/project'
import { move, weigh } from './argue'
import { interpretAll } from './interpret'
import { recipeById, recipeFor } from './demos'
import type { Brain, BrainEvent, Turn } from './types'

/** Scripted, free and offline. It follows the same rules a real model will have to follow. */
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
async function* talk(text: string): AsyncGenerator<BrainEvent> { for (const w of text.match(/\s*\S+\s*/g) ?? []) { yield { type: 'say', text: w }; await wait(18) } }

const chapters = (r: Report, i: number) => { const c = r.challenges[i]; return c ? [...c.hints.map((h, k) => ({ id: `hint:${k}`, label: h })), { id: 'skip', label: 'Stop arguing, let me choose' }] : [] }
function* choose(r: Report): Generator<BrainEvent> {
  yield { type: 'options', options: [...(r.better ? [{ id: 'take:better', label: `Take the stronger one: ${r.better.name}` }] : []), { id: 'take:mine', label: r.better ? 'Keep my version' : 'Go with it' }] }
}
const closing = (r: Report) => { const n = rating(r); const weak = [...r.axes].sort((x, y) => x.score - y.score)[0]
  return `${n}/100. ${n >= 65 ? 'I believe you now.' : n >= 45 ? 'Worth building, with eyes open.' : "Shaky, but I've seen worse become real."} Weakest spot: ${AXIS_NAMES[weak.key].toLowerCase()}.${r.better ? `\n\nHere's what I'd build instead: ${r.better.idea}\n\nYour call. I'll work just as hard on either.` : "\n\nI can't research a stronger version in demo mode, and I won't pretend to."}` }

export const demoBrain: Brain = {
  name: 'Demo',
  read(prompt) { const r = recipeFor(prompt); return { recipe: r.id, pages: r.pages } },

  async *idea(a): Turn {
    const r = recipeById(a.project.recipe).report(a.project.prompt); await wait(500)
    yield { type: 'report', report: r, name: r.title }
    yield* talk(`${r.verdict}\n\nI'd give it ${rating(r)}/100 today. Change my mind.\n\n${r.challenges[0]?.say ?? ''}`)
    if (r.challenges.length) yield { type: 'options', options: chapters(r, 0) }; else yield* choose(r)
  },

  async *argue(a): Turn {
    const r = a.project.report!; const i = a.project.asked; const c = r.challenges[i]; await wait(350)
    if (!c || a.text === 'skip') { yield* talk(closing(r)); yield* choose(r); return }
    const said = a.project.chat.filter((m) => m.who === 'you').slice(1, -1).map((m) => m.text); const w = weigh(a.text, said, i); const next = move(r, c.axis, w.points, w.why)
    if (w.points) yield { type: 'report', report: next, name: a.project.name }
    const from = rating(r), to = rating(next); yield* talk(`${w.say}${to !== from ? ` ${from} → ${to}.` : ''}`)
    const q = r.challenges[i + 1]
    if (q) { yield* talk(`\n\n${q.say}`); yield { type: 'options', options: chapters(r, i + 1) } } else { yield* talk(`\n\n${closing(next)}`); yield* choose(next) }
  },

  async *looks(a): Turn {
    await wait(300); yield { type: 'looks', looks: recipeById(a.project.recipe).looks }; yield* talk('Three directions. Pick the one that feels like you, not the one that looks safe.')
  },

  async *plan(a): Turn {
    const p = recipeById(a.project.recipe).plan(a.project.choice === 'better', a.project.prompt); await wait(450)
    yield { type: 'plan', plan: p }; yield* talk(`${p.summary}\n\nNothing gets built until you say so. Untick what you don't need.`)
  },

  async *build(a): Turn {
    const p = a.project; const r = recipeById(p.recipe); const on = new Set(p.plan!.steps.filter((s) => s.on).map((s) => s.id)); const theme = p.looks.find((l) => l.id === p.look)?.theme ?? r.looks[0].theme
    yield* talk('On it. You can watch, or stop me any time.')
    for (const s of r.build({ better: p.choice === 'better', on, theme, prompt: p.prompt, promise: p.promise })) {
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
    if (a.mode === 'plan') { yield { type: 'free' }; yield* talk(`I'd do this: ${r.label.toLowerCase()}. Nothing has changed yet.`); yield { type: 'propose', ops: r.ops }; return }
    yield { type: 'ops', label: r.label, ops: r.ops }; yield* talk(r.say)
    if (/^Add /.test(r.label) && a.project.promise) yield* talk(`\n\nWe promised: "${a.project.promise}" If this doesn't help that, undo it.`)
  },
}

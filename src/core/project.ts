import { z } from 'zod'
import { emptySite } from './site'
import { idSchema, opSchema, siteSchema, themeSchema, uid } from './schema'
import { readSite } from './ops'
import { EFFORT_IDS, MODEL_IDS, type EffortId, type ModelId } from './models'

const short = z.string().max(400); const list = z.array(short).max(12)
export const AXES = ['who', 'pain', 'different', 'proof', 'reach'] as const
export type Axis = (typeof AXES)[number]
export const AXIS_NAMES: Record<Axis, string> = { who: 'Who it is for', pain: 'How much it hurts', different: 'Why you', proof: 'Proof', reach: 'Finding people' }

export const reportSchema = z.object({
  title: z.string().max(80), verdict: short, good: list, flaws: list, likes: list, dislikes: list,
  axes: z.array(z.object({ key: z.enum(AXES), score: z.number().min(0).max(20), why: short })).length(5),
  challenges: z.array(z.object({ id: idSchema, axis: z.enum(AXES), say: short, hints: z.array(short).max(3) })).max(5),
  better: z.object({ name: z.string().max(80), idea: short, why: list }).nullable(),
  promise: z.object({ mine: short, better: short }),
  /** reasoning: the AI's own argument. research: backed by sources it looked up. Always shown. */
  basis: z.enum(['reasoning', 'research']),
})
export type Report = z.infer<typeof reportSchema>
export const rating = (r: Report) => Math.round(r.axes.reduce((a, x) => a + x.score, 0))

export const planSchema = z.object({
  summary: short, pages: list, tables: list, wont: list,
  steps: z.array(z.object({ id: idSchema, title: z.string().max(80), detail: short, optional: z.boolean(), on: z.boolean() })).min(1).max(20),
})
export type Plan = z.infer<typeof planSchema>
export const lookSchema = z.object({ id: idSchema, name: z.string().max(40), why: short, theme: themeSchema })
export type Look = z.infer<typeof lookSchema>

const issue = z.object({ mood: z.enum(['good', 'fine', 'careful', 'bad']), say: z.string().max(400), fix: z.array(opSchema).optional() })
export const messageSchema = z.object({
  id: z.string(), who: z.enum(['you', 'ai', 'note']), at: z.number(), text: z.string().max(6000),
  options: z.array(z.object({ id: z.string().max(80), label: z.string().max(160) })).max(8).optional(), picked: z.string().optional(),
  steps: z.array(z.object({ id: z.string(), title: z.string(), state: z.enum(['wait', 'now', 'done', 'skip']) })).optional(),
  credits: z.number().optional(), group: z.string().optional(), verdict: issue.optional(), proposal: z.array(opSchema).max(600).optional(),
})
export type Message = z.infer<typeof messageSchema>

export const cardSchema = z.object({ id: z.string().max(80), title: z.string().max(120), why: short, done: short, days: z.number().min(0).max(365), x: z.number(), y: z.number(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(), checked: z.boolean(), auto: z.enum(['test', 'publish', 'answer']).optional(), note: z.boolean().optional() })
export type Card = z.infer<typeof cardSchema>

export const PHASES = ['talk', 'promise', 'look', 'plan', 'building', 'studio'] as const
export type Phase = (typeof PHASES)[number]
const NEXT: Record<Phase, Phase[]> = { talk: ['promise'], promise: ['look', 'talk'], look: ['plan', 'promise'], plan: ['building', 'look'], building: ['studio', 'plan'], studio: ['plan'] }
export function go(from: Phase, to: Phase): Phase { if (!NEXT[from].includes(to)) throw new Error(`Can't go from ${from} to ${to}.`); return to }

const commit = z.object({ id: z.string(), at: z.number(), label: z.string(), by: z.enum(['you', 'ai', 'system']), group: z.string(), ops: z.array(opSchema), inverse: z.array(opSchema) })
export const ASSET_MAX = 1_500_000
const asset = z.object({ name: z.string().max(120), type: z.enum(['image/png', 'image/jpeg', 'image/webp', 'image/gif']), data: z.string().max(ASSET_MAX * 1.4).regex(/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/) })

export const projectSchema = z.object({
  schema: z.literal(1), id: idSchema, name: z.string().min(1).max(80), createdAt: z.number(), updatedAt: z.number(),
  phase: z.enum(PHASES), model: z.enum(MODEL_IDS as [ModelId, ...ModelId[]]), effort: z.enum(EFFORT_IDS as [EffortId, ...EffortId[]]),
  recipe: z.string().max(40), screen: z.enum(['laptop', 'phone']).optional(), prompt: z.string().max(4000), report: reportSchema.nullable(), asked: z.number().int().min(0), choice: z.enum(['mine', 'better']).nullable(), promise: z.string().max(400),
  looks: z.array(lookSchema).max(6), look: z.string().nullable(), plan: planSchema.nullable(),
  site: siteSchema, history: z.object({ done: z.array(commit).max(300), undone: z.array(commit).max(300) }),
  versions: z.array(z.object({ id: z.string(), at: z.number(), name: z.string().max(120), auto: z.boolean(), site: siteSchema })).max(30),
  live: z.object({ at: z.number(), version: z.string(), site: siteSchema }).nullable(),
  chat: z.array(messageSchema).max(2000), assets: z.record(idSchema, asset),
  inspo: z.array(z.object({ id: z.string(), kind: z.enum(['image', 'link', 'note']), value: z.string().max(500), asset: z.string().optional(), colors: z.array(z.string().regex(/^#[0-9a-f]{6}$/)).max(6).optional() })).max(40),
  roadmap: z.object({ cards: z.array(cardSchema).max(200), links: z.array(z.tuple([z.string(), z.string()])).max(300) }),
  tested: z.object({ at: z.number(), rev: z.number(), results: z.array(z.object({ ok: z.boolean(), say: z.string(), id: z.string().nullable() })) }).nullable(),
  rev: z.number().int(),
})
export type Project = z.infer<typeof projectSchema>

export function newProject(prompt: string, model: ModelId, effort: EffortId, recipe: string): Project {
  const now = Date.now(); const name = 'Untitled'
  return {
    schema: 1, id: uid('p'), name, createdAt: now, updatedAt: now, phase: 'talk', model, effort, recipe, prompt, report: null, asked: 0, choice: null, promise: '', looks: [], look: null, plan: null,
    site: emptySite(name), history: { done: [], undone: [] }, versions: [], live: null, chat: [], assets: {}, inspo: [], roadmap: { cards: [], links: [] }, tested: null, rev: 0,
  }
}

/** Older files get upgraded here, one step per version, before they are checked. */
const UPGRADES: Record<number, (p: Record<string, unknown>) => Record<string, unknown>> = {}
export function readProject(input: unknown): Project {
  let p = input as Record<string, unknown>
  if (!p || typeof p !== 'object') throw new Error('That is not a Bloomspace file.')
  while (typeof p.schema === 'number' && UPGRADES[p.schema]) p = UPGRADES[p.schema](p)
  const r = projectSchema.safeParse(p); if (!r.success) throw new Error('That is not a Bloomspace project, or part of it is missing. Nothing was changed.')
  const q = r.data; readSite(q.site); q.versions.forEach((v) => readSite(v.site)); if (q.live) readSite(q.live.site)
  // A tab that closed mid-build comes back at the plan, never half-busy.
  return q.phase === 'building' ? { ...q, phase: 'plan' } : q
}
/** A remix is a clean copy: the work comes along, the people and the history don't. */
export const remix = (p: Project): Project => ({ ...structuredClone(p), id: uid('p'), name: `${p.name} remix`.slice(0, 80), createdAt: Date.now(), updatedAt: Date.now(), live: null, tested: null, history: { done: [], undone: [] }, versions: [], chat: p.chat.slice(-1).map((m) => ({ ...m, id: uid('m'), who: 'note' as const, text: `Remixed from ${p.name}.`, options: undefined, steps: undefined, proposal: undefined, verdict: undefined, group: undefined, credits: undefined })) })

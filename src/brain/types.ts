import { z } from 'zod'
import type { Issue, Snapshot } from '../core/critic'
import { lookSchema, planSchema, reportSchema, type Project } from '../core/project'

/**
 * The contract between Bloomspace and any model. The demo brain and, later, the real
 * Claude brain both speak it. Nothing a brain says is trusted: every event is checked,
 * and every change goes through the same door as yours.
 */
export const eventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('say'), text: z.string().max(2000) }).strict(),
  z.object({ type: z.literal('report'), report: reportSchema, name: z.string().min(1).max(80) }).strict(),
  z.object({ type: z.literal('looks'), looks: z.array(lookSchema).min(1).max(6) }).strict(),
  z.object({ type: z.literal('plan'), plan: planSchema }).strict(),
  z.object({ type: z.literal('options'), options: z.array(z.object({ id: z.string().max(80), label: z.string().max(160) })).max(8) }).strict(),
  z.object({ type: z.literal('step'), id: z.string().max(60), state: z.enum(['now', 'done']) }).strict(),
  z.object({ type: z.literal('ops'), label: z.string().min(1).max(120), ops: z.array(z.unknown()).max(600) }).strict(),
  z.object({ type: z.literal('propose'), ops: z.array(z.unknown()).max(600) }).strict(),
  z.object({ type: z.literal('roadmap'), cards: z.array(z.object({ phase: z.number().int().min(0).max(4), title: z.string().max(120), why: z.string().max(400), done: z.string().max(400), days: z.number().min(0).max(365) })).max(30) }).strict(),
  /** Nothing was changed, so nothing is charged. */
  z.object({ type: z.literal('free') }).strict(),
])
export type BrainEvent = z.infer<typeof eventSchema>
export type Turn = AsyncGenerator<BrainEvent, void, void>
export interface Asked { project: Readonly<Project>; text: string; mode: 'build' | 'edit' | 'plan'; selected: string | null; page: string; /** What the page really looks like now, measured. */ snap: Snapshot | null; issues: Issue[] }
export interface Brain {
  name: string
  /** Which recipe fits this prompt, and whether it needs more than one page. */
  read(prompt: string): { recipe: string; pages: 'one' | 'many' }
  idea(a: Asked): Turn
  argue(a: Asked): Turn
  looks(a: Asked): Turn
  plan(a: Asked): Turn
  build(a: Asked): Turn
  edit(a: Asked): Turn
}

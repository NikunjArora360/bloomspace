import { z } from 'zod'
import { parseExpr, parseTemplate } from '../runtime/expr.js'
import { cleanStyle, type Style } from './style'

/**
 * A site is data, never code. There is no field anywhere that can hold a script,
 * so neither a person, an import nor a model can put one into a site.
 */

export const LIMITS = { nodes: 1500, depth: 16, pages: 25, collections: 20, text: 4000, ops: 600 }

// Names like "constructor" exist on every object, so they can never be ids.
const notBuiltIn = (v: string) => !(v in Object.prototype)
export const idSchema = z.string().regex(/^[a-z][a-z0-9-]{0,59}$/, 'Bad id').refine(notBuiltIn, 'Bad id')
const keySchema = z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/, 'Bad key').refine(notBuiltIn, 'Bad key')
const exprSchema = z.string().max(300).refine((v) => { try { parseExpr(v); return true } catch { return false } }, 'That rule does not make sense')
const textSchema = z.string().max(LIMITS.text).refine((v) => { try { parseTemplate(v); return true } catch { return false } }, 'The part in {{ }} does not make sense')

export const NODE_TYPES = ['page', 'section', 'box', 'row', 'grid', 'form', 'heading', 'text', 'button', 'link', 'image', 'input', 'divider', 'art'] as const
export type NodeType = (typeof NODE_TYPES)[number]
/** Living artwork our own code draws. A site only picks one and tunes it, so it still can't carry a script. */
export const ART = ['sky', 'pixels', 'shift', 'seats', 'balloons', 'lights', 'skyline', 'fern', 'confetti', 'grain', 'story', 'star'] as const
const CONTAINERS = new Set<NodeType>(['page', 'section', 'box', 'row', 'grid', 'form'])
export const isContainer = (t: NodeType) => CONTAINERS.has(t)

/** Only addresses that cannot run code. `page:x` is a page in this site. */
export function safeHref(v: string): boolean {
  if (/[\u0000-\u0020]/.test(v)) return false
  if (/^page:[a-z][a-z0-9-]{0,59}$/.test(v)) return true
  if (/^(mailto:[^\s@]+@[^\s@]+|tel:\+?[0-9() -]{3,20})$/i.test(v)) return true
  try { const u = new URL(v); return u.protocol === 'https:' || u.protocol === 'http:' } catch { return false }
}

const styleSchema = z.record(z.string(), z.string()).transform((v, ctx) => {
  const { style, rejected } = cleanStyle(v)
  if (rejected.length) { ctx.addIssue({ code: 'custom', message: `Style not allowed: ${rejected.join(', ')}` }); return z.NEVER }
  return style as Style
})

export const actionSchema = z.discriminatedUnion('do', [
  z.object({ do: z.literal('navigate'), page: idSchema }).strict(),
  z.object({ do: z.literal('scroll'), node: idSchema }).strict(),
  z.object({ do: z.literal('toggle'), node: idSchema }).strict(),
  z.object({ do: z.literal('set'), name: keySchema, value: exprSchema }).strict(),
  z.object({ do: z.literal('submit'), collection: idSchema, message: z.string().max(300) }).strict(),
])
export type Action = z.infer<typeof actionSchema>

export const FIELD_KINDS = ['text', 'email', 'number', 'date', 'time', 'long', 'choice'] as const

const nodeShape = {
  id: idSchema,
  type: z.enum(NODE_TYPES),
  name: z.string().min(1).max(60),
  parent: idSchema.nullable(),
  children: z.array(idSchema).max(200),
  style: styleSchema,
  phone: styleSchema,
  text: textSchema.optional(),
  level: z.number().int().min(1).max(4).optional(),
  href: z.string().max(500).refine(safeHref, 'That link is not safe').optional(),
  src: z.string().regex(/^asset:[a-z][a-z0-9-]{0,59}$/, 'Images must be uploaded first').optional(),
  alt: z.string().max(300).optional(),
  label: z.string().max(120).optional(),
  placeholder: z.string().max(120).optional(),
  kind: z.enum(FIELD_KINDS).optional(),
  options: z.array(z.string().max(80)).max(30).optional(),
  required: z.boolean().optional(),
  field: keySchema.optional(),
  bind: keySchema.optional(),
  when: exprSchema.optional(),
  repeat: z.object({ from: idSchema, where: exprSchema.optional(), limit: z.number().int().min(1).max(100).optional(), newest: z.boolean().optional() }).strict().optional(),
  action: z.array(actionSchema).max(5).optional(),
  role: z.enum(['primary', 'secondary', 'header', 'footer', 'card', 'deco']).optional(),
  art: z.enum(ART).optional(),
  tune: z.record(keySchema, z.union([z.string().max(300), z.number()])).optional(),
  /** Live values handed to the artwork, each worked out by a rule. */
  watch: z.record(keySchema, exprSchema).optional(),
  locked: z.boolean().optional(),
  hidden: z.boolean().optional(),
  /** Placeholder content the AI wrote. The safety check will not let it go live quietly. */
  sample: z.boolean().optional(),
}
export const nodeSchema = z.object(nodeShape).strict()
export type SiteNode = z.infer<typeof nodeSchema>

export const LOGIC_KEYS = ['action', 'when', 'repeat', 'bind', 'field', 'kind', 'options', 'required', 'href', 'watch'] as const
export const PROP_KEYS = ['name', 'text', 'level', 'src', 'alt', 'label', 'placeholder', 'role', 'locked', 'hidden', 'sample', 'art', 'tune'] as const

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/)
export const COLOR_TOKENS = ['bg', 'surface', 'text', 'muted', 'accent', 'onAccent', 'line'] as const
export const FONTS = ['sans', 'serif', 'mono', 'rounded', 'tight', 'grotesk', 'news', 'wide', 'poster', 'chunky', 'pixel', 'script'] as const
export const themeSchema = z.object({
  colors: z.object({ bg: hex, surface: hex, text: hex, muted: hex, accent: hex, onAccent: hex, line: hex }).strict(),
  heading: z.enum(FONTS), body: z.enum(FONTS),
  radius: z.number().min(0).max(40), scale: z.number().min(1.1).max(1.6), space: z.number().min(0.5).max(2), fields: z.enum(['box', 'line', 'soft']).optional(),
}).strict()
export type Theme = z.infer<typeof themeSchema>

export const collectionSchema = z.object({
  id: idSchema, name: z.string().min(1).max(60),
  /** private: only the owner. public: anyone. visitor: only the browser that wrote it. */
  access: z.enum(['private', 'public', 'visitor']),
  fields: z.array(z.object({ key: keySchema, label: z.string().max(80), kind: z.enum(FIELD_KINDS), required: z.boolean(), options: z.array(z.string().max(80)).max(30).optional() }).strict()).min(1).max(30),
  seed: z.array(z.record(keySchema, z.union([z.string().max(2000), z.number()]))).max(100),
}).strict()
export type Collection = z.infer<typeof collectionSchema>

export const pageSchema = z.object({
  id: idSchema, title: z.string().min(1).max(80), path: z.string().regex(/^\/[a-z0-9-]*$/), description: z.string().max(200), root: idSchema,
}).strict()
export type Page = z.infer<typeof pageSchema>

const varValue = z.union([z.string().max(300), z.number(), z.boolean()])
export const siteSchema = z.object({
  version: z.literal(1), name: z.string().min(1).max(80), theme: themeSchema,
  frame: z.object({ top: idSchema, bottom: idSchema }).strict(),
  pages: z.array(pageSchema).min(1).max(LIMITS.pages),
  nodes: z.record(idSchema, nodeSchema), collections: z.array(collectionSchema).max(LIMITS.collections),
  vars: z.record(keySchema, varValue),
}).strict()
export type Site = z.infer<typeof siteSchema>

export const opSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('insert'), parent: idSchema, index: z.number().int().min(0), nodes: z.array(nodeSchema).min(1).max(LIMITS.nodes) }).strict(),
  z.object({ op: z.literal('remove'), id: idSchema }).strict(),
  z.object({ op: z.literal('move'), id: idSchema, parent: idSchema, index: z.number().int().min(0) }).strict(),
  z.object({ op: z.literal('style'), id: idSchema, on: z.enum(['base', 'phone']), set: z.record(z.string(), z.string().nullable()) }).strict(),
  z.object({ op: z.literal('props'), id: idSchema, set: z.record(z.string(), z.unknown()) }).strict(),
  z.object({ op: z.literal('logic'), id: idSchema, set: z.record(z.string(), z.unknown()) }).strict(),
  z.object({ op: z.literal('theme'), theme: themeSchema }).strict(),
  z.object({ op: z.literal('page.add'), page: pageSchema, index: z.number().int().min(0), nodes: z.array(nodeSchema).max(LIMITS.nodes).optional() }).strict(),
  z.object({ op: z.literal('page.remove'), id: idSchema }).strict(),
  z.object({ op: z.literal('page.edit'), id: idSchema, set: z.object({ title: z.string().min(1).max(80).optional(), description: z.string().max(200).optional() }).strict() }).strict(),
  z.object({ op: z.literal('collection.put'), collection: collectionSchema }).strict(),
  z.object({ op: z.literal('collection.remove'), id: idSchema }).strict(),
  z.object({ op: z.literal('var'), name: keySchema, value: varValue.nullable() }).strict(),
  z.object({ op: z.literal('replace'), site: siteSchema }).strict(),
])
export type Op = z.infer<typeof opSchema>

export const uid = (prefix = 'n') => `${prefix}-${Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(36).padStart(2, '0')).join('')}`

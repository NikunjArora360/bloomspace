import type { Collection, Op, SiteNode, Theme } from '../core/schema'
import type { Look, Plan, Report } from '../core/project'
import type { CardSeed } from '../core/roadmap'
import type { ModelId, EffortId } from '../core/models'
import { PLAIN_THEME } from '../core/site'

/** Short words for writing a site by hand. A recipe is a demo the demo brain can build. */
export interface Recipe {
  id: string; model: ModelId; effort: EffortId; title: string; prompt: string; pages: 'one' | 'many'
  fits(text: string): boolean
  report(prompt: string): Report; name(better: boolean): string
  looks: Look[]; plan(better: boolean, prompt: string): Plan
  build(a: { better: boolean; on: Set<string>; theme: Theme; prompt: string; promise: string }): { id: string; ops: Op[] }[]
  done: string; next: string[]; roadmap: CardSeed[]
}
export interface Tree { node: SiteNode; kids: Tree[] }
type Props = Partial<Omit<SiteNode, 'id' | 'type' | 'parent' | 'children'>>
const el = (type: SiteNode['type'], id: string, name: string, p: Props, kids: (Tree | false)[] = []): Tree => ({ node: { style: {}, phone: {}, ...p, id, type, name, parent: null, children: [] }, kids: kids.filter((k): k is Tree => !!k) })
type K = (Tree | false)[]
export const section = (id: string, name: string, p: Props, ...k: K) => el('section', id, name, p, k)
export const box = (id: string, name: string, p: Props, ...k: K) => el('box', id, name, p, k)
export const row = (id: string, name: string, p: Props, ...k: K) => el('row', id, name, p, k)
export const grid = (id: string, name: string, p: Props, ...k: K) => el('grid', id, name, p, k)
export const card = (id: string, name: string, p: Props, ...k: K) => el('box', id, name, { role: 'card', ...p }, k)
export const h = (level: 1 | 2 | 3 | 4, id: string, text: string, p: Props = {}) => el('heading', id, level === 1 ? 'Main headline' : `Heading "${text.slice(0, 24)}"`, { text, level, ...p })
export const t = (id: string, text: string, p: Props = {}) => el('text', id, 'Text', { text, ...p })
export const btn = (id: string, text: string, p: Props = {}) => el('button', id, `Button "${text.slice(0, 24)}"`, { text, role: 'primary', ...p })
export const link = (id: string, text: string, href: string, p: Props = {}) => el('link', id, `Link "${text.slice(0, 24)}"`, { text, href, ...p })
export const img = (id: string, alt: string, p: Props = {}) => el('image', id, `Picture: ${alt.slice(0, 30)}`, { alt, ...p })
export const ask = (id: string, label: string, kind: NonNullable<SiteNode['kind']>, field: string, p: Props = {}) => el('input', id, `Question: ${label}`.slice(0, 60), { label, kind, field, required: true, ...p })
export const dial = (id: string, label: string, kind: NonNullable<SiteNode['kind']>, bind: string, p: Props = {}) => el('input', id, `Control: ${label}`.slice(0, 60), { label, kind, bind, ...p })
export const form = (id: string, name: string, table: string, message: string, ...k: K) => el('form', id, name, { action: [{ do: 'submit', collection: table, message }] }, k)

export function flat(tree: Tree, parent: string | null = null): SiteNode[] {
  return [{ ...tree.node, parent, children: tree.kids.map((k) => k.node.id) }, ...tree.kids.flatMap((k) => flat(k, tree.node.id))]
}
export const put = (parent: string, tree: Tree, index = 999): Op => ({ op: 'insert', parent, index, nodes: flat(tree, parent) })
export const page = (id: string, title: string, description: string): Op => ({ op: 'page.add', index: 99, page: { id, title, path: `/${id}`, description, root: `root-${id}` } })
export const table = (id: string, name: string, access: Collection['access'], fields: [string, string, Collection['fields'][number]['kind'], boolean?, string[]?][], seed: Collection['seed'] = []): Op =>
  ({ op: 'collection.put', collection: { id, name, access, seed, fields: fields.map(([key, label, kind, required = true, options]) => ({ key, label, kind, required, ...(options ? { options } : {}) })) } })

export const top = (name: string, links: [string, string][]): Op => put('frame-top', section('site-header', 'Header', { role: 'header' },
  row('header-row', 'Header row', { style: { justify: 'between' } }, link('site-name', name, 'page:home', { style: { fontWeight: '700' } }), links.length > 0 && row('site-nav', 'Menu', {}, ...links.map(([text, to]) => link(`nav-${to}`, text, `page:${to}`))))))
export const bottom = (text: string): Op => put('frame-bottom', section('site-footer', 'Footer', { role: 'footer' }, t('footer-text', text)))

const theme = (p: Partial<Omit<Theme, 'colors'>> & { colors?: Partial<Theme['colors']> }): Theme => ({ ...PLAIN_THEME, ...p, colors: { ...PLAIN_THEME.colors, ...p.colors } })
/** Three plain starting looks. Better ones replace these when the design work arrives. */
export const LOOKS: Look[] = [
  { id: 'quiet', name: 'Quiet', why: 'Small type, lots of room. Lets the words do it.', theme: theme({ scale: 1.25, space: 1.2, radius: 2 }) },
  { id: 'loud', name: 'Loud', why: 'Huge headlines on black. Says one thing and means it.', theme: theme({ scale: 1.45, radius: 0, colors: { bg: '#0d0d0d', surface: '#1b1b1b', text: '#ffffff', muted: '#b5b5b5', accent: '#ffffff', onAccent: '#0d0d0d', line: '#3a3a3a' } }) },
  { id: 'story', name: 'Story', why: 'Serif headlines, like a good magazine. Feels written, not generated.', theme: theme({ heading: 'serif', scale: 1.35, radius: 8, colors: { bg: '#fbfaf7', surface: '#f1efe9' } }) },
]
export const start = (th: Theme, description: string): Op[] => [{ op: 'theme', theme: th }, { op: 'page.edit', id: 'home', set: { description } }]
export const setVar = (name: string, value: string | number | boolean): Op => ({ op: 'var', name, value })

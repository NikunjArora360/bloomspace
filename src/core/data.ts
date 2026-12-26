import type { Collection } from './schema'

export type Env = 'test' | 'live'
export interface Row { id: string; project: string; env: Env; table: string; at: number; visitor: string; values: Record<string, string | number> }

/** Checks an answer against its table. Extra fields are dropped, wrong ones are explained. */
export function readValues(c: Collection, input: unknown): { ok: true; values: Row['values'] } | { ok: false; field: string; say: string } {
  const src = input && typeof input === 'object' ? (input as Record<string, unknown>) : {}; const values: Row['values'] = {}
  for (const f of c.fields) {
    const no = (say: string) => ({ ok: false as const, field: f.key, say })
    const raw = Object.hasOwn(src, f.key) ? src[f.key] : ''; const v = typeof raw === 'number' ? String(raw) : typeof raw === 'string' ? raw.trim() : ''
    if (!v) { if (f.required) return no(`${f.label} is missing.`); continue }
    if (v.length > (f.kind === 'long' ? 2000 : 300)) return no(`${f.label} is too long.`)
    if (f.kind === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return no(`${f.label} doesn't look right.`)
    if (f.kind === 'date' && (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v)))) return no(`${f.label} isn't a real date.`)
    if (f.kind === 'time' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) return no(`${f.label} isn't a real time.`)
    if (f.kind === 'choice' && !f.options?.includes(v)) return no(`Pick one of the options for ${f.label}.`)
    if (f.kind === 'number') { const n = Number(v); if (!Number.isFinite(n)) return no(`${f.label} should be a number.`); values[f.key] = n } else values[f.key] = v
  }
  return Object.keys(values).length ? { ok: true, values } : { ok: false, field: c.fields[0].key, say: 'Nothing was filled in.' }
}

/** What a visitor's browser may see. Private tables never leave the builder. */
export const visibleRows = (c: Collection, rows: Row[], visitor: string) =>
  c.access === 'private' ? [] : rows.filter((r) => c.access === 'public' || r.visitor === visitor).sort((a, b) => a.at - b.at).map((r) => r.values)

/** Spreadsheets run cells that start with = + - @, so those are made harmless. */
export function toCsv(c: Collection, rows: Row[]): string {
  const cell = (v: unknown) => { let s = String(v ?? ''); if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"` }
  return [['When', ...c.fields.map((f) => f.label)], ...rows.map((r) => [new Date(r.at).toISOString(), ...c.fields.map((f) => r.values[f.key])])].map((r) => r.map(cell).join(',')).join('\r\n')
}

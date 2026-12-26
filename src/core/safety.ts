import { brokenLogic, pageOf } from './site'
import type { Site } from './schema'

/** Runs before anything goes live. Stops block publishing, warnings ask you to look. */
export interface Finding { level: 'stop' | 'warn'; say: string; id?: string }

const SECRETS: [RegExp, string][] = [
  [/\bsk-ant-[\w-]{12,}/, 'an Anthropic key'], [/\bsk-[A-Za-z0-9_-]{20,}/, 'an API key'], [/\b(sk|rk)_live_[A-Za-z0-9]{10,}/, 'a Stripe secret key'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'an AWS key'], [/\bgh[pousr]_[A-Za-z0-9]{30,}/, 'a GitHub token'], [/\bAIza[0-9A-Za-z_-]{30,}/, 'a Google key'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key'], [/\beyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,}/, 'a login token'], [/\bpostgres(ql)?:\/\/\S+:\S+@/, 'a database password'],
]
export const findSecret = (t: string) => SECRETS.find(([r]) => r.test(t))?.[1]
const SENSITIVE = /\b(password|passcode|pin code|card number|cvv|cvc|security number|ssn|passport|aadhaar|bank account|iban)\b/i

export function safetyCheck(site: Site): Finding[] {
  const out: Finding[] = []; const add = (level: Finding['level'], say: string, id?: string) => out.push({ level, say, id })
  for (const n of Object.values(site.nodes)) {
    for (const t of [n.text, n.alt, n.label, n.placeholder, n.name]) { const k = t && findSecret(t); if (k) add('stop', `"${n.name}" shows ${k}. Anyone could use it.`, n.id) }
    if (n.type === 'input' && SENSITIVE.test(`${n.label} ${n.field} ${n.placeholder}`)) add('stop', `"${n.label ?? n.name}" asks for something too sensitive for a simple form.`, n.id)
    if (n.href?.startsWith('http:')) add('warn', `"${n.text ?? n.name}" uses an unsafe http link.`, n.id)
    if (n.type === 'image' && !n.alt) add('warn', `${n.name} has no description for people who can't see it.`, n.id)
    if (n.type === 'image' && !n.src && !n.hidden) add('warn', `${n.name} is still an empty picture.`, n.id)
  }
  for (const c of site.collections) {
    for (const row of c.seed) for (const v of Object.values(row)) { const k = findSecret(String(v)); if (k) add('stop', `The ${c.name} table contains ${k}.`) }
    if (c.access === 'public' && c.fields.some((f) => f.kind === 'email' || SENSITIVE.test(f.label))) add('stop', `${c.name} is open to everyone, and it holds personal details.`)
    const form = Object.values(site.nodes).find((n) => n.action?.some((a) => a.do === 'submit' && a.collection === c.id))
    if (form && c.fields.some((f) => f.kind === 'email') && !Object.values(site.nodes).some((n) => pageOf(site, n.id) === pageOf(site, form.id) && /\b(only use|privacy|never share|won't share)\b/i.test(n.text ?? ''))) add('warn', `${form.name} collects emails but never says what happens to them.`, form.id)
  }
  for (const b of brokenLogic(site)) add('stop', b.say, b.id)
  for (const p of site.pages) if (!p.description) add('warn', `${p.title} has no description, so search results will look empty.`)
  const sample = Object.values(site.nodes).filter((n) => n.sample)
  if (sample.length) add('stop', `${sample.length} ${sample.length === 1 ? 'thing is' : 'things are'} still sample content I made up. Replace ${sample.length === 1 ? 'it' : 'them'}, or say they're true.`, sample[0].id)
  return out.sort((a, b) => (a.level === b.level ? 0 : a.level === 'stop' ? -1 : 1))
}

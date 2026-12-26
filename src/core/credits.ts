import { z } from 'zod'
import { uid } from './schema'

/** Hold first, then charge what was really used. A hold can never be charged twice or for more than was agreed. */
export const walletSchema = z.object({
  allowance: z.number().int().min(0), limit: z.number().int().min(1), month: z.string(),
  holds: z.array(z.object({ id: z.string(), amount: z.number(), label: z.string(), at: z.number() })),
  ledger: z.array(z.object({ id: z.string(), at: z.number(), label: z.string(), amount: z.number() })),
})
export type Wallet = z.infer<typeof walletSchema>
export class CreditError extends Error { constructor(public code: 'empty' | 'limit', message: string) { super(message) } }

export const credits = (n: number) => `${n} credit${n === 1 ? '' : 's'}`
const monthOf = (now: number) => new Date(now).toISOString().slice(0, 7)
export const newWallet = (now = Date.now()): Wallet => ({ allowance: 600, limit: 400, month: monthOf(now), holds: [], ledger: [] })
/** A new month starts fresh. Holds left behind by a closed tab are let go after ten minutes. */
export const openWallet = (w: Wallet, now = Date.now()): Wallet => ({ ...w, month: monthOf(now), holds: w.holds.filter((h) => now - h.at < 600_000) })
export const used = (w: Wallet) => w.ledger.filter((l) => monthOf(l.at) === w.month).reduce((a, l) => a + l.amount, 0)
export const left = (w: Wallet) => Math.max(0, w.allowance - used(w) - w.holds.reduce((a, h) => a + h.amount, 0))

export function hold(w: Wallet, amount: number, label: string, now = Date.now()): { wallet: Wallet; id: string } {
  if (!Number.isInteger(amount) || amount < 0) throw new CreditError('limit', 'That is not a real amount.')
  if (amount > w.limit) throw new CreditError('limit', `That needs ${credits(amount)}. Your limit for one job is ${w.limit}.`)
  if (amount > left(w)) throw new CreditError('empty', `That needs ${credits(amount)} and you have ${left(w)}.`)
  const id = uid('h'); return { wallet: { ...w, holds: [...w.holds, { id, amount, label, at: now }] }, id }
}
export function settle(w: Wallet, id: string, actual: number, now = Date.now()): Wallet {
  const h = w.holds.find((x) => x.id === id); if (!h) return w
  const amount = Math.min(h.amount, Math.max(0, Math.ceil(actual)))
  return { ...w, holds: w.holds.filter((x) => x.id !== id), ledger: amount ? [...w.ledger, { id, at: now, label: h.label, amount }].slice(-500) : w.ledger }
}

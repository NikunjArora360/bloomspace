import type { Axis, Report } from '../core/project'

/** Reads a defence and decides if it moved anything. Evidence counts, enthusiasm doesn't. */
export function weigh(reply: string, earlier: string[], round = 0): { points: number; say: string; why: string } {
  const t = reply.toLowerCase().trim(); if (earlier.some((e) => e.toLowerCase().trim() === t)) return { points: 0, say: "You mentioned that one already, so I've counted it.", why: 'Repeated' }
  let points = 0; const got: string[] = []; const hit = (r: RegExp, n: number, w: string) => { if (r.test(t)) { points += n; got.push(w) } }
  hit(/\b(paid|pays?|paying|asked|waitlist|waiting list|signed up|customers?|clients?|bought|booked|interviewed|spoke|talked)\b/, 4, 'people already want it')
  hit(/\b(my|mine|i|i'm|i've|we|our)\b.*\b(work|worked|job|run|own|years?|know|friends?|sister|brother|mother|mum|mom|dad|wife|husband|team|live|lived|use)\b/, 2, 'you know this first-hand')
  hit(/\d/, 2, 'you have a real number'); if (t.split(/\s+/).length >= 14) { points += 1; got.push('you gave me detail') }
  const dodge = /\b(everyone|everybody|anyone|all people)\b/.test(t); const shrug = /\b(idk|don'?t know|no idea|not sure|whatever|just build|because i want)\b/.test(t) || t.length < 4
  if (dodge) return { points: -2, say: "That's pretty wide, so I'll pick a focus for now and we can change it.", why: 'Very wide' }
  if (shrug) return { points: 0, say: "No problem, we don't need that yet.", why: 'Still open' }
  points = Math.min(8, points)
  if (points >= 6) return { points, say: [`That's really useful, because ${got[0]}.`, `Perfect, that changes how I'd build it.`, `Great, ${got[0]}. That's rare at this stage.`][round % 3], why: got.join(', ') }
  if (points >= 2) return { points, say: [`Good to know. It helps that ${got[0]}.`, `Nice, I can use that.`, `That helps, since ${got[0]}.`][round % 3], why: got.join(', ') }
  return { points: 0, say: ["Okay, that's a start.", 'Got it.', 'Okay, noted.'][round % 3], why: 'No evidence' }
}
export function move(r: Report, axis: Axis, points: number, why: string): Report {
  return { ...r, axes: r.axes.map((a) => (a.key === axis ? { ...a, score: Math.max(0, Math.min(20, a.score + points)), why: points ? `${a.why} ${points > 0 ? '+' : ''}${points}: ${why.toLowerCase()}.`.slice(0, 400) : a.why } : a)) }
}

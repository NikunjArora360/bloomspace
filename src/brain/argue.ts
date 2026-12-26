import type { Axis, Report } from '../core/project'

/** Reads a defence and decides if it moved anything. Evidence counts, enthusiasm doesn't. */
export function weigh(reply: string, earlier: string[], round = 0): { points: number; say: string; why: string } {
  const t = reply.toLowerCase().trim(); if (earlier.some((e) => e.toLowerCase().trim() === t)) return { points: 0, say: 'You said that already. Louder is not stronger.', why: 'Repeated' }
  let points = 0; const got: string[] = []; const hit = (r: RegExp, n: number, w: string) => { if (r.test(t)) { points += n; got.push(w) } }
  hit(/\b(paid|pays?|paying|asked|waitlist|waiting list|signed up|customers?|clients?|bought|booked|interviewed|spoke|talked)\b/, 4, 'real demand')
  hit(/\b(my|mine|i|i'm|i've|we|our)\b.*\b(work|worked|job|run|own|years?|know|friends?|sister|brother|mother|mum|mom|dad|wife|husband|team|live|lived|use)\b/, 2, 'first-hand experience')
  hit(/\d/, 2, 'a real number'); if (t.split(/\s+/).length >= 14) { points += 1; got.push('detail') }
  const dodge = /\b(everyone|everybody|anyone|all people)\b/.test(t); const shrug = /\b(idk|don'?t know|no idea|not sure|whatever|just build|because i want)\b/.test(t) || t.length < 4
  if (dodge) return { points: -2, say: '"Everyone" is nobody. You just got harder to find.', why: 'Too broad' }
  if (shrug) return { points: 0, say: "Honest. I'll take honest over a made-up answer. The hole stays, though.", why: 'Still open' }
  points = Math.min(8, points)
  if (points >= 6) return { points, say: [`Okay. That changes things. You brought ${got.slice(0, 2).join(' and ')}.`, `Now that I didn't expect. ${got[0][0].toUpperCase()}${got[0].slice(1)} beats opinion.`, `Fine, you win this one. That's ${got[0]}, not a wish.`][round % 3], why: got.join(', ') }
  if (points >= 2) return { points, say: [`Better. ${got[0][0].toUpperCase()}${got[0].slice(1)} counts. I'd still want proof.`, `Half a point made. It counts because of ${got[0]}.`, `I'll take it, for ${got[0]}. Not all the way there.`][round % 3], why: got.join(', ') }
  return { points: 0, say: ["That's a hope, not a reason. Not moving on this one.", 'Everyone says that. Show me something only you know.', "I want to believe you. Give me one fact and I will."][round % 3], why: 'No evidence' }
}
export function move(r: Report, axis: Axis, points: number, why: string): Report {
  return { ...r, axes: r.axes.map((a) => (a.key === axis ? { ...a, score: Math.max(0, Math.min(20, a.score + points)), why: points ? `${a.why} ${points > 0 ? '+' : ''}${points}: ${why.toLowerCase()}.`.slice(0, 400) : a.why } : a)) }
}

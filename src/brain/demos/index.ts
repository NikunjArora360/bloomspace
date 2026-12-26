import { custom } from './custom'
import { iris } from './iris'
import { lotus } from './lotus'
import { moonflower } from './moonflower'
import { rose } from './rose'

export const DEMOS = [iris, rose, lotus, moonflower]
/** An exact demo prompt wins, then a close match, then your own idea. */
export const recipeFor = (text: string) => DEMOS.find((d) => d.prompt.trim().toLowerCase() === text.trim().toLowerCase()) ?? DEMOS.find((d) => close(d.prompt, text) && d.fits(text)) ?? custom
export const recipeById = (id: string) => DEMOS.find((d) => d.id === id) ?? custom

// "A portfolio for Anna" must not come back as Richard. Most of the prompt has to match.
const words = (s: string) => new Set(s.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [])
function close(a: string, b: string) { const x = words(a), y = words(b); let same = 0; for (const w of y) if (x.has(w)) same++; return y.size > 3 && same / Math.max(x.size, 1) > 0.45 && same / y.size > 0.5 }

import type { Axis, Report } from '../../core/project'
import { ask, bottom, box, btn, form, h, LOOKS, page, put, section, start, t, table, top, type Recipe } from '../kit'

/** For any other idea. No market claims here, because without a real model I'd be making them up. */
const has = (r: RegExp, x: string) => r.test(x)
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n).replace(/\s+\S*$/, '')}...` : s)
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const DOES = 'get|find|make|do|keep|save|learn|sell|book|track|build|earn|remember|manage|stop|start|share|plan|buy|choose|see|meet|stay|feel|grow|run|write|read|sleep|eat|cook|pay|split|send|reach|turn|become|move|take|use|know|practice|practise|lose|avoid|fix|teach|hire|rent|swap|order|play|create|compare|understand'
const KIN = 'mom|mum|mother|dad|father|parents|wife|husband|partner|son|daughter|kids?|children|brother|sister|grandma|grandpa|grandmother|grandfather|friends?|family'
/** Said back to them, "my shop" is "your shop". */
export const back = (s: string) => s.replace(/^(my|our)\b/i, 'your')
const bare = (s: string) => s.replace(/^(my|our)\s+/i, '')
/** Who it is for and what they get, from the ways people really say it. */
export function people(x: string): { who: string; gets: string } | null {
  const clean = (w: string) => w.trim().replace(/^(?:a|an|the|all|other|more|busy)\s+/i, '').replace(/\s+(?:to|can|and)$/i, '')
  const done = (w: string, g = '') => { const who = clean(w); return who.length > 2 && who.length < 70 && !/^(me|my|you|us|it|them|this|that|our|your)\b/i.test(who) ? { who, gets: g.trim().replace(/[.!?,;\s]+$/, '') } : null }
  const helps = new RegExp(`\\b(?:help(?:s|ing)?|let(?:s|ting)?|allow(?:s|ing)?|teach(?:es|ing)?)\\s+([a-z][\\w' -]{2,60}?)\\s+(?:to\\s+)?((?:${DOES})\\b[^.;!?\\n]*)`, 'i').exec(x)
  const where = /\b(?:where|so(?: that)?)\s+([a-z][\w' -]{2,60}?)\s+can\s+([^.;!?\n]+)/i.exec(x)
  const kin = new RegExp(`\\bfor\\s+my\\s+(${KIN})\\s+to\\s+([^.;!?\\n]+)`, 'i').exec(x); if (kin) return { who: `your ${kin[1].toLowerCase()}`, gets: `can ${kin[2].trim()}` }
  const plain = /\b(?:marketplace|shop|store|market)\s+for\b/i.test(x) ? null : /\bfor\s+(?!my\b|me\b|our\b|a living\b|free\b|now\b|the\b)([a-z][\w' -]{2,60}?)(?=[.,;!?\n]|\s(?:to|and|with|so|because|where|that)\s|$)/i.exec(x)
  return (helps && done(helps[1], helps[2])) || (where && done(where[1], `can ${where[2]}`)) || (plain && done(plain[1])) || null
}
const title = (x: string) => /\b(?:called|named)\s+["“']?([A-Z][\w&' -]{1,30}?)["”']?(?=[.,;!?]|\s(?:that|which|for|where|and|with|to)\b|$)/.exec(x)?.[1]?.trim() ?? ''

/** A site for something that already exists: my bakery, our band, Anna. It needs different questions from a new product. */
export function owned(x: string): string | null {
  if (new RegExp(`\\bfor\\s+my\\s+(?:${KIN})\\s+to\\b`, 'i').test(x)) return null
  const mine = /\b((?:my|our) [a-z][\w'-]*(?: (?!(?:that|who|which|where|when|with|and|or|but|to|so|in|on|at|by|for|from|of|near|because|called|named|is|are|has|have|needs?|can|it|website|site|page|app)\b)[a-z][\w'-]*){0,3})/i.exec(x)?.[1]; if (mine && /\b(for|of|about|website|site|portfolio|page|invite)\b/i.test(x)) return mine
  return /\b(?:for|of|about) ([A-Z][\w'-]+(?: [A-Z][\w'-]+)?)(?=[.,;!?]|\s|$)/.exec(x)?.[1] ?? null
}
export function read(x: string): Report {
  const own = owned(x)
  const found = own ? null : people(x); const everyone = has(/\b(everyone|everybody|anyone|all people)\b/i, x); const vague = !!found && /^(people|users|humans|customers|folks)$/i.test(found.who); const who = found && !vague && !everyone ? found.who : null; const narrow = !!who && who.split(/\s+/).length > 1; const hurts = has(/\b(because|can't|cannot|don't have|no \w+ to|hard|slow|waste|expensive|annoying|tired|forget|lose|losing|struggle|problem|stop|hate|hates|never|lonely|alone|stress(ed)?|miss(ing)?|bored|scared|broke)\b/i, x); const them = who ? clip(who.split(/\s(?:who|that)\s/i)[0], 50) : ''; const words = x.trim().split(/\s+/).length
  const axes: Report['axes'] = [
    { key: 'who', score: everyone ? 3 : vague ? 5 : narrow ? 15 : who ? 12 : 6, why: everyone ? 'You said everyone. That is nobody.' : vague ? `"${cap(found!.who)}" is not a group. Which ones?` : narrow ? `You know exactly who: ${clip(who!, 60)}.` : who ? `You named them: ${clip(who, 60)}. Narrower is stronger.` : "You didn't say who it is for." },
    { key: 'pain', score: hurts ? 12 : found?.gets ? 9 : 6, why: hurts ? 'You named something that hurts.' : found?.gets ? "I see what they get. I don't see what it costs them today." : 'I see a thing. I do not see the problem yet.' },
    { key: 'different', score: has(/\b(unlike|instead of|only|without|first|except)\b/i, x) ? 11 : 5, why: has(/\b(unlike|instead of|only|without|first|except)\b/i, x) ? 'There is a hint of what is yours.' : 'Nothing here says why you.' },
    { key: 'proof', score: has(/\b(my (shop|business|clients|customers|studio|team)|customers|clients|waitlist|already|\d+ (people|users))\b/i, x) ? 12 : 4, why: has(/\b(my (shop|business|clients|customers|studio|team)|customers|clients|waitlist|already|\d+ (people|users))\b/i, x) ? 'It sounds like something already exists.' : 'No sign yet that anyone wants it.' },
    { key: 'reach', score: narrow ? 11 : who ? 9 : 4, why: narrow ? 'People this specific can be found.' : who ? 'A named group can be found.' : "I can't tell where these people are." },
  ]
  if (own) { axes[0] = { key: 'who', score: 7, why: `I know it's for ${back(own)}. I don't know who visits.` }; axes[4] = { key: 'reach', score: 7, why: 'You have not said how people find it.' }; if (axes[3].score < 9) axes[3] = { key: 'proof', score: 9, why: 'It already exists, which beats a daydream.' } }
  const Q: Record<Axis, Report['challenges'][number]> = {
    who: { id: 'who', axis: 'who', say: 'Picture one person using this. Who are they, and what were they doing a minute before?', hints: [] },
    pain: { id: 'pain', axis: 'pain', say: `What happens to ${who ? them : 'them'} if this never exists?`, hints: [] },
    different: { id: 'different', axis: 'different', say: `What do ${who ? them : 'they'} use today, and why would they stop?`, hints: [] },
    proof: { id: 'proof', axis: 'proof', say: who ? `Have any ${them} asked for this, or paid for something like it? Tell me about one.` : 'Has anyone asked for this, or paid for something like it? Tell me about them.', hints: [] },
    reach: { id: 'reach', axis: 'reach', say: `Where do I find ten ${who ? them : 'of these people'} by Friday?`, hints: [] },
  }
  if (own) Object.assign(Q, Object.fromEntries((([['who', 'Someone lands on this page. Who are they, and what should they do next?'], ['pain', 'What do people always ask before they say yes?'], ['different', `There are others. Why ${back(own)}?`], ['proof', 'Tell me about the last happy person. What did they say?'], ['reach', 'How does someone hear about it today?']]) as [Axis, string][]).map(([k, say]) => [k, { id: k, axis: k, say, hints: [] }])))
  const weak = [...axes].sort((a, b) => a.score - b.score); const strong = axes.filter((a) => a.score >= 11)
  return {
    title: title(x) || (own ? cap(bare(own)) : who ? cap(clip(who, 40)) : clip(cap(x.trim().replace(/^(?:i (?:want|need|would like)(?: to (?:build|make|create))?|build me|make me|create)?\s*(?:an?|the)?\s*(?:app|website|site|tool|platform)?\s*(?:that|which|for|about|to)?\s*/i, '') || x.trim()), 40)), basis: 'reasoning', verdict: own ? `I get what it is. I don't get why someone should care yet. ${weak[0].why}` : words < 6 ? "That's a category, not an idea yet. Good. We can shape it." : weak[0].score <= 4 ? `There's something here, but I can see a hole. ${weak[0].why}` : 'Better than most first drafts. Let me push on it.',
    good: strong.length ? strong.map((a) => a.why) : ['You started. Most people keep it in their notes.'], flaws: weak.slice(0, 3).filter((a) => a.score < 11).map((a) => a.why),
    likes: [], dislikes: [], axes, challenges: weak.slice(0, 3).map((a) => Q[a.key]), better: null, promise: { mine: who ? clip(found!.gets ? `${cap(who)} ${found!.gets.replace(/\s+(?:because|instead of|so that)\b.*$/i, '')}.` : `${cap(who)} finally have ${title(x) || 'something made for them'}.`, 160) : own ? `One look, and you know why it has to be ${/^(my|our)\b/i.test(own) ? 'us' : own}.` : clip(cap(x), 160), better: '' },
  }
}

export const custom: Recipe = {
  id: 'custom', model: 'rose', effort: 'bud', title: 'Your own idea', prompt: '', pages: 'many', fits: () => true, name: () => 'Untitled', report: read, looks: LOOKS,
  plan: (_b, prompt) => ({
    summary: 'I run in demo mode, so I build a clean starter from your own words. You shape it from there.', pages: ['Home', 'Contact'], tables: ['Interested people (only you can see them)'], wont: ['The full product. That needs a real model connected', 'Made-up reviews or numbers'],
    steps: [
      { id: 'base', title: 'Set it up', detail: 'Two pages and a private list', optional: false, on: true }, { id: 'hero', title: 'Home', detail: 'Your promise as the headline', optional: false, on: true },
      { id: 'about', title: 'What it is', detail: clip(prompt, 100), optional: true, on: true }, { id: 'contact', title: 'I want this', detail: 'Collect people who say yes', optional: false, on: true },
    ],
  }),
  build: ({ on, theme, prompt, promise }) => {
    const own = owned(prompt); const name = title(prompt) || (own ? cap(bare(own)) : 'My idea')
    return [
      { id: 'base', ops: [...start(theme, clip(promise, 180)), table('people', 'Interested people', 'private', [['name', 'Name', 'text'], ['email', 'Email', 'email'], ['why', 'Why do you want it?', 'long', false]]), page('contact', 'I want this', 'Say yes to this idea.'), top(name, [['I want this', 'contact']]), bottom(name)] },
      { id: 'hero', ops: [put('root-home', section('hero', 'Welcome', { style: { padY: '110px' } }, box('hero-box', 'Welcome text', {}, h(1, 'hero-title', clip(promise, 85)), t('hero-sub', 'Say in one line what people get here.', { sample: true, style: { fontSize: '19px', maxWidth: '560px' } }), btn('hero-button', 'I want this', { action: [{ do: 'navigate', page: 'contact' }] }))))] },
      { id: 'about', ops: [put('root-home', section('about', 'What it is', { style: { background: '$surface' } }, box('about-box', 'What it is text', { style: { maxWidth: '640px' } }, h(2, 'about-title', 'What it is'), t('about-text', clip(prompt.replace(/[{}]/g, ''), 600)))))] },
      { id: 'contact', ops: [put('root-contact', section('contact-top', 'I want this', {}, box('contact-box', 'Contact box', { style: { maxWidth: '560px' } }, h(1, 'contact-title', 'Want this?'), t('contact-sub', 'We only use your email to tell you when it is ready.'), form('contact-form', 'Interest form', 'people', 'You are on the list. Thank you.', ask('contact-name', 'Name', 'text', 'name'), ask('contact-email', 'Email', 'email', 'email'), ask('contact-why', 'Why do you want it?', 'long', 'why', { required: undefined }), btn('contact-send', 'Count me in')))))] },
    ].filter((s) => s.id === 'base' || on.has(s.id))
  },
  done: 'A starter, in your words. It already collects people who want it, which is the part that matters.',
  next: ['Make the headline bigger', 'Add an FAQ', 'Add a pricing section'],
  roadmap: [{ phase: 0, title: 'Write the one line', why: 'If you can not say it, nobody can repeat it.', done: 'The line under the headline is yours.', days: 1 }, { phase: 2, title: 'Show ten people', why: 'Not friends who are nice to you.', done: 'Ten people saw it.', days: 7 }, { phase: 3, title: 'Call three who said yes', why: 'They will tell you what to build.', done: 'Three calls done.', days: 14 }],
}

import type { Axis, Report } from '../../core/project'
import { art, ask, box, btn, form, grid, h, link, look, page, put, row, section, setVar, start, t, table, type Recipe } from '../kit'

/** For any other idea. No market claims here, because without a real model I'd be making them up. */
const has = (r: RegExp, x: string) => r.test(x)
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n).replace(/\s+\S*$/, '')}...` : s)
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const DOES = 'get|find|make|do|keep|save|learn|sell|book|track|build|earn|remember|manage|stop|start|share|plan|buy|choose|see|meet|stay|feel|grow|run|write|read|sleep|eat|cook|pay|split|send|reach|turn|become|move|take|use|know|practice|practise|lose|avoid|fix|teach|hire|rent|swap|order|play|create|compare|understand'
const KIN = 'mom|mum|mother|dad|father|parents|wife|husband|partner|son|daughter|kids?|children|brother|sister|grandma|grandpa|grandmother|grandfather|friends?|family'
/** Said back to them, "my shop" is "your shop". */
export const back = (s: string) => s.replace(/^(my|our)\b/i, 'your')
const lower = (s: string) => s[0].toLowerCase() + s.slice(1)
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
    { key: 'who', score: everyone ? 3 : vague ? 5 : narrow ? 15 : who ? 12 : 6, why: everyone ? '"Everyone" is hard to design for.' : vague ? `"${cap(found!.who)}" is pretty wide. Which ones?` : narrow ? `It's clearly for ${clip(who!, 60)}.` : who ? `It's for ${clip(who, 60)}. Narrower would be stronger.` : "You haven't said who it's for yet." },
    { key: 'pain', score: hurts ? 12 : found?.gets ? 9 : 6, why: hurts ? 'It solves something people really feel.' : found?.gets ? "It's clear what they get, but not what they do without it." : "It's clear what it is, but not which problem it solves." },
    { key: 'different', score: has(/\b(unlike|instead of|only|without|first|except)\b/i, x) ? 11 : 5, why: has(/\b(unlike|instead of|only|without|first|except)\b/i, x) ? "There's a hint of what makes it different." : "It isn't clear yet what makes it different." },
    { key: 'proof', score: has(/\b(my (shop|business|clients|customers|studio|team)|customers|clients|waitlist|already|\d+ (people|users))\b/i, x) ? 12 : 4, why: has(/\b(my (shop|business|clients|customers|studio|team)|customers|clients|waitlist|already|\d+ (people|users))\b/i, x) ? 'It sounds like you already have something going.' : "There's no sign yet that people want it." },
    { key: 'reach', score: narrow ? 11 : who ? 9 : 4, why: narrow ? 'People this specific are easy to find.' : who ? 'A named group can be found.' : "It isn't clear where to find these people." },
  ]
  if (own) { axes[0] = { key: 'who', score: 7, why: `It's for ${back(own)}, but it isn't clear who visits.` }; axes[4] = { key: 'reach', score: 7, why: 'It isn\'t clear yet how people find it.' }; if (axes[3].score < 9) axes[3] = { key: 'proof', score: 9, why: 'It already exists, which helps a lot.' } }
  const Q: Record<Axis, Report['challenges'][number]> = {
    who: { id: 'who', axis: 'who', say: 'Picture one person using this. Who are they?', hints: [] },
    pain: { id: 'pain', axis: 'pain', say: `What do ${who ? them : 'people'} do about this today?`, hints: [] },
    different: { id: 'different', axis: 'different', say: `What do ${who ? them : 'they'} use now, and what's annoying about it?`, hints: [] },
    proof: { id: 'proof', axis: 'proof', say: who ? `Have any ${them} asked for this, or paid for something like it?` : 'Has anyone asked for this, or paid for something like it?', hints: [] },
    reach: { id: 'reach', axis: 'reach', say: `Where could you find ten ${who ? them : 'of these people'} this week?`, hints: [] },
  }
  if (own) Object.assign(Q, Object.fromEntries((([['who', 'Who usually visits, and what should they do first?'], ['pain', 'What do people always ask before they say yes?'], ['different', `What makes people pick ${back(own)} over the others?`], ['proof', 'What did your last happy customer say?'], ['reach', 'How does someone hear about it today?']]) as [Axis, string][]).map(([k, say]) => [k, { id: k, axis: k, say, hints: [] }])))
  const weak = [...axes].sort((a, b) => a.score - b.score); const strong = axes.filter((a) => a.score >= 11)
  return {
    title: title(x) || (own ? cap(bare(own)) : who ? cap(clip(who, 40)) : clip(cap(x.trim().replace(/^(?:i (?:want|need|would like)(?: to (?:build|make|create))?|build me|make me|create)?\s*(?:an?|the)?\s*(?:app|website|site|tool|platform)?\s*(?:that|which|for|about|to)?\s*/i, '') || x.trim()), 40)), basis: 'reasoning', verdict: own ? `Got it. I know what it is, and I'd like to make it stand out. ${weak[0].why}` : words < 6 ? "That's a good starting point. Let's give it a bit more shape." : weak[0].score <= 4 ? `I like where this is going. One gap: ${lower(weak[0].why)}` : 'This is a solid idea. One question so I get it right.',
    good: strong.length ? strong.map((a) => a.why) : ["It's a real starting point."], flaws: weak.slice(0, 3).filter((a) => a.score < 11).map((a) => a.why),
    likes: [], dislikes: [], axes, challenges: weak.slice(0, 3).map((a) => Q[a.key]), better: null, promise: { mine: who ? clip(found!.gets ? `${cap(who)} ${found!.gets.replace(/\s+(?:because|instead of|so that)\b.*$/i, '')}.` : `${title(x) || 'Something good'} for ${who}.`, 160) : own ? `${cap(bare(own))}, done properly.` : clip(cap(x), 160), better: '' },
  }
}

/** Big words fill the screen whatever they say: longer lines get smaller letters. */
const fit = (words: string, wide: number, most: number) => `${Math.min(most, Math.max(5, Math.sqrt(3300 / (wide * Math.max(8, words.length))))).toFixed(1)}vw`
const LOUD = [
  { bg: '#ff4a1c', surface: '#ff7a55', text: '#1d0600', muted: '#5a1a08', accent: '#ffd9f0', onAccent: '#1d0600', line: '#d93808' }, { bg: '#ffd400', surface: '#ffe45c', text: '#15130a', muted: '#544a12', accent: '#1f33ff', onAccent: '#ffffff', line: '#dcb700' },
  { bg: '#1f33ff', surface: '#4b5bff', text: '#f3f1ff', muted: '#d5d9ff', accent: '#ff7bd1', onAccent: '#160a3a', line: '#4353ff' }, { bg: '#0a5c36', surface: '#137a4a', text: '#f0ffe0', muted: '#bfe6b5', accent: '#ffb1e0', onAccent: '#08331f', line: '#1f7d50' },
]
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
const looksFor = (prompt: string) => [
  look('billboard', 'Billboard', 'One loud colour and letters as tall as the screen.', LOUD[hash(prompt) % LOUD.length], { heading: 'poster', body: 'grotesk', radius: 32, fields: 'line', space: 1.1 }),
  look('open-sky', 'Open sky', 'Drifting clouds, frosted glass, calm type.', { bg: '#edf4fb', surface: '#d9e7f6', text: '#0b1526', muted: '#49586d', accent: '#0b1526', onAccent: '#ffffff', line: '#c3d4e7' }, { heading: 'tight', body: 'tight', radius: 26, fields: 'soft', space: 1.2 }),
  look('pixel-field', 'Pixel field', 'Black and white pixels that move under your cursor.', { bg: '#e8e8e5', surface: '#f8f8f6', text: '#18181b', muted: '#5c5c62', accent: '#ff4d00', onAccent: '#180500', line: '#cfcfca' }, { heading: 'pixel', body: 'tight', radius: 0, fields: 'line', space: 1.1 }),
]
/** The words worth shouting, taken from what you wrote. */
const loudest = (x: string) => { const skip = new Set('about after again also because before being between could every from have into just like make maybe more much need other over people should some something stuff than that their them then there these they thing things this want website what when where which while will with without would your page site shows show helps help'.split(' ')); const out = [...new Set((x.match(/[A-Za-z][a-z']{3,}/g) ?? []).map((w) => w.toLowerCase()).filter((w) => !skip.has(w)))].slice(0, 6); return out.length > 2 ? out : ['hello', 'come in', 'say hi'] }

export const custom: Recipe = {
  id: 'custom', model: 'rose', effort: 'bud', title: 'Your own idea', prompt: '', pages: 'many', pictures: ['cloud1', 'cloud2', 'cloud3'], fits: () => true, name: () => 'Untitled', report: read, looks: looksFor(''), looksFor,
  plan: (_b, prompt) => ({
    summary: "Here's the plan: a strong first version from your own words, with a form that collects people who are interested.", pages: ['Home', 'Contact'], tables: ['Interested people (only you see them)'], wont: ['The full product. I run in demo mode, and that needs the real AI connected', 'Made-up reviews or numbers'],
    steps: [
      { id: 'base', title: 'Set up', detail: 'Two pages and a private list', optional: false, on: true }, { id: 'hero', title: 'Home', detail: 'Your idea, as big as it deserves', optional: false, on: true },
      { id: 'about', title: 'What it is', detail: clip(prompt, 100), optional: true, on: true }, { id: 'contact', title: 'Get in touch', detail: 'Collect people who are interested', optional: false, on: true },
    ],
  }),
  build: ({ on, prompt, promise, theme, look: which }) => {
    const r = read(prompt); const name = clip(title(prompt) || r.title.replace(/\.\.\.$/, '') || 'Hello', 30); const line = clip(promise.replace(/[{}]/g, ''), 90); const sky = which === 'open-sky', dots = which === 'pixel-field', bill = !sky && !dots
    const H = bill ? { case: 'upper', lineHeight: '1', letterSpacing: '-.015em', fontWeight: '400' } : dots ? { lineHeight: '0.95', letterSpacing: '-.05em', fontWeight: '400' } : { lineHeight: '0.92', letterSpacing: '-.05em', fontWeight: '700' }; const round = { radius: dots ? '0px' : '999px', padX: '34px', padY: '19px', fontSize: '18px' }; const size = (w: string, most = 14) => fit(w, bill ? 0.56 : dots ? 0.72 : 0.66, most)
    return [
      { id: 'base', ops: [...start(theme, clip(promise, 180)), setVar('sent', ''), table('people', 'Interested people', 'private', [['name', 'Name', 'text'], ['email', 'Email', 'email'], ['why', 'What would you use it for?', 'long', false]]), page('contact', 'Get in touch', 'Tell us you are interested.'),
        put('frame-top', section('site-header', 'Header', { role: 'header', style: sky ? { place: 'dock', glass: 'dark', color: '#ffffff', radius: '999px', padX: '22px', padY: '10px' } : { padY: '22px' } }, row('header-row', 'Header row', { style: { justify: 'between', maxWidth: '100%', gap: '28px' } }, link('site-name', name, 'page:home', { style: { fontWeight: '700', fontSize: sky ? '16px' : '20px' } }), row('site-nav', 'Menu', {}, link('nav-contact', 'Get in touch', 'page:contact', { style: { fontWeight: '600' } }))))),
        put('frame-bottom', section('site-footer', 'Footer', { role: 'footer', style: { background: '$text', color: '$bg', padY: '54px', ...(sky ? { marginBottom: '0px' } : {}) } }, t('footer-text', name, { style: { fontSize: '19px', fontWeight: '600' } })))] },
      { id: 'hero', ops: [
        put('root-home', section('hero', 'Welcome', { style: { minHeight: sky ? '100vh' : '90vh', padY: sky ? '96px' : '38px', justify: sky ? 'center' : 'between', align: sky ? 'center' : 'start', clip: 'hidden', ...(sky ? { color: '#ffffff' } : {}) } },
          sky && art('hero-sky', 'Sky', 'sky', { style: { place: 'fill' }, tune: { time: 'day', picClouds: 'cloud1,cloud2,cloud3', tone: '#2f6fc0' } }), dots && art('hero-pixels', 'Moving pixels', 'pixels', { style: { place: 'fill' }, tune: { cell: 28, shape: 'corner', dark: 'text', glow: 'accent', tone: 'bg', seed: (hash(prompt) % 40) + 3 } }),
          h(1, 'hero-title', line, { style: { fontSize: size(line), ...H, maxWidth: dots ? '78%' : '100%', textAlign: sky ? 'center' : 'left', motion: 'words' }, phone: { fontSize: line.length > 45 ? '13vw' : '16vw', maxWidth: '100%' } }),
          row('hero-row', 'Welcome text', { style: { justify: sky ? 'center' : 'between', align: 'end', maxWidth: '100%' } }, box('hero-box', 'Words', { style: { width: '380px', gap: '20px', ...(sky ? { glass: 'dark', radius: '28px', padX: '26px', padY: '26px' } : dots ? { background: '$bg', padX: '26px', padY: '26px' } : {}) } }, t('hero-sub', 'Say in one line what people get here.', { sample: true, style: { fontSize: '20px', lineHeight: '1.35' } }), btn('hero-button', 'Get in touch', { style: { ...round, ...(sky ? { background: '#ffffff', color: '#0b1526' } : {}) }, action: [{ do: 'navigate', page: 'contact' }] })), bill && art('hero-badge', 'Badge', 'star', { style: { width: '190px', ratio: '1/1', hover: 'grow' }, tune: { words: `${name.toLowerCase()} `, times: name.length < 14 ? 3 : 2, middle: 'new', color: 'accent', ink: 'onAccent' } })))),
        put('root-home', section('ticker', 'Rolling words', { style: { background: '$accent', color: '$onAccent', padX: '0px', padY: '24px', clip: 'hidden' } }, row('ticker-row', 'Words', { role: 'deco', style: { motion: 'marquee', gap: '56px', maxWidth: '100%' } }, ...loudest(prompt).map((w, i) => t(`tick-${i}`, w, { role: 'deco', style: { font: theme.heading, fontSize: '46px', lineHeight: '1.05', ...(bill ? { case: 'upper' } : { letterSpacing: '-.04em' }) } })))))] },
      { id: 'about', ops: [put('root-home', section('about', 'What it is', { style: { background: '$text', color: '$bg', padY: '140px', gap: '40px' }, phone: { padY: '80px' } }, grid('about-grid', 'What it is', { style: { gap: '50px' } }, h(2, 'about-title', 'What it is', { style: { fontSize: '7vw', ...H, motion: 'words' }, phone: { fontSize: '12vw' } }), t('about-text', clip(prompt.replace(/[{}]/g, ''), 600), { style: { fontSize: '27px', lineHeight: '1.34', motion: 'rise' }, phone: { fontSize: '21px' } }))))] },
      { id: 'contact', ops: [put('root-contact', section('contact-top', 'Get in touch', { style: { padY: '90px', minHeight: '86vh', justify: 'center', clip: 'hidden' } }, art('contact-confetti', 'Confetti', 'confetti', { style: { place: 'fill' }, watch: { go: "sent == 'people'" }, tune: { tone: 'bg' } }), grid('contact-grid', 'Get in touch', { style: { gap: '64px', align: 'center' } }, h(1, 'contact-title', 'Interested?', { style: { fontSize: bill ? '12vw' : '8.4vw', ...H, motion: 'words' }, phone: { fontSize: '19vw' } }), box('contact-box', 'Contact box', { style: { gap: '22px' } }, t('contact-sub', 'Leave your email. We only use it to tell you when this is ready.', { style: { fontSize: '19px' } }), form('contact-form', 'Interest form', 'people', "You're on the list. Thank you.", ask('contact-name', 'Name', 'text', 'name'), ask('contact-email', 'Email', 'email', 'email'), ask('contact-why', 'What would you use it for?', 'long', 'why', { required: undefined }), btn('contact-send', 'Count me in', { style: round }))))))] },
    ].filter((s) => s.id === 'base' || on.has(s.id))
  },
  done: "Here's your first version. It already collects people who are interested, and everything on it can be moved, restyled or rewritten. Tell me what to change, or switch to Edit and grab things.",
  next: ['Make the headline smaller', 'Add an FAQ', 'Add a pricing section'],
  roadmap: [{ phase: 0, title: 'Write the one line', why: "It's the first thing people read.", done: 'The line under the headline is yours.', days: 1 }, { phase: 2, title: 'Show ten people', why: 'Pick people who would really use it.', done: 'Ten people saw it.', days: 7 }, { phase: 3, title: 'Call three who signed up', why: "They'll tell you what to build next.", done: 'Three calls done.', days: 14 }],
}

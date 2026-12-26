import { art, ask, box, btn, form, grid, h, look, put, row, section, setVar, start, t, table, type Recipe } from '../kit'

/** Maya's birthday. The balloons are the number, and every yes switches on a window. */
export const iris: Recipe = {
  id: 'birthday', model: 'iris', effort: 'sprout', title: "Maya's birthday invite", pages: 'one', pictures: ['three', 'zero'],
  prompt: "One-page invite for Maya's 30th birthday. Rooftop dinner, Saturday 13 March 2027, 7pm. Guests need to RSVP.",
  fits: (x) => /\b(birthday|invite|invitation|rsvp)\b/i.test(x),
  name: (b) => (b ? 'Maya turns 30' : "Maya's 30th birthday"),
  report: () => ({
    title: "Maya's 30th birthday", verdict: "Fun one. It only has two jobs: get people excited, and get them to actually reply.", basis: 'reasoning',
    good: ['One evening, one page, one question.', 'A real date gets real answers.'], flaws: ['An RSVP with no deadline means chasing people.', "It's a dinner, and nobody has been asked what they eat."],
    likes: ['Seeing when, where and what to wear in five seconds', 'Replying with one thumb'], dislikes: ['Making an account to say yes', 'Long poems before the address'],
    axes: [{ key: 'who', score: 18, why: "Maya's friends. Very clear." }, { key: 'pain', score: 9, why: 'A group chat almost does this.' }, { key: 'different', score: 8, why: 'Lots of invites look alike.' }, { key: 'proof', score: 15, why: 'People do come to birthdays.' }, { key: 'reach', score: 17, why: 'You have all their numbers.' }],
    challenges: [{ id: 'chase', axis: 'pain', say: 'How do people usually reply to you, and what goes wrong?', hints: ['My 24 friends never answer in the chat and I need a headcount', 'The chat works fine'] }],
    better: { name: 'Maya turns 30', idea: "Replies close on 1 March, and the form asks what everyone eats. Each person who says yes switches on a window in the skyline.", why: ['A deadline gets answers', "The kitchen won't be guessing"] },
    promise: { mine: "Dinner on a rooftop for Maya's 30th.", better: 'Maya turns 30. Come hungry.' },
  }),
  looks: [
    look('last-light', 'Last light', 'Coral sky, plum city, foil balloons.', { bg: '#ff8b5e', surface: '#ffb08c', text: '#2b0a2e', muted: '#6d2a45', accent: '#ffd45c', onAccent: '#2b0a2e', line: '#e0724a' }, { heading: 'poster', body: 'grotesk', radius: 22, fields: 'soft' }),
    look('blue-hour', 'Blue hour', 'Just after sunset, all blue and gold.', { bg: '#4b7bff', surface: '#86a6ff', text: '#0a0f3d', muted: '#1f2a6e', accent: '#ffce4a', onAccent: '#0a0f3d', line: '#3b64d6' }, { heading: 'chunky', body: 'grotesk', radius: 30, fields: 'soft' }),
    look('pink-party', 'Pink party', 'Loud pink, tomato red, wide letters.', { bg: '#ffa3cf', surface: '#ffc4e0', text: '#5a0826', muted: '#8a1f49', accent: '#ff4a26', onAccent: '#2b0410', line: '#f07fb5' }, { heading: 'wide', body: 'grotesk', radius: 40, fields: 'soft' }),
  ],
  plan: (b) => ({
    summary: b ? "Here's the plan: one page with balloons, string lights and a skyline, and a reply form that closes on 1 March." : "Here's the plan: one page with balloons, string lights and a skyline, plus a short reply form.", pages: ['Home'], tables: ['Replies (only you see them)'], wont: ['Accounts', 'Automatic reminders. Those need email connected'],
    steps: [
      { id: 'base', title: 'Set up', detail: 'The page and a private table for replies', optional: false, on: true },
      { id: 'hero', title: 'The invite', detail: 'Name, balloons, date and one button', optional: false, on: true },
      { id: 'facts', title: 'The details', detail: 'When, where and what to wear', optional: true, on: true },
      { id: 'reply', title: 'The reply', detail: b ? 'Yes or no, and what they eat' : 'Yes or no', optional: false, on: true },
    ],
  }),
  build: ({ better, on, theme }) => {
    const wide = theme.heading === 'wide', tall = theme.heading === 'poster'; const loud = { font: theme.heading, fontWeight: wide ? '800' : '400', lineHeight: tall ? '0.96' : '0.86', letterSpacing: wide ? '-.06em' : tall ? '-.015em' : '-.03em', ...(tall ? { case: 'upper' } : {}) }
    const fact = (id: string, name: string, big: string, small: string, background: string, rotate: string, sample = false) => box(`fact-${id}`, name, { style: { background, color: '$text', radius: '30px', padX: '30px', padY: '30px', rotate, minHeight: '330px', justify: 'between', hover: 'lift', motion: 'rise' }, phone: { minHeight: '230px' } }, h(3, `fact-${id}-title`, name, { style: { font: 'grotesk', fontSize: '19px', letterSpacing: '0px' } }), box(`fact-${id}-box`, `${name}, details`, { style: { gap: '10px' } }, t(`fact-${id}-text`, big, { sample: sample || undefined, style: { fontSize: wide ? '46px' : '72px', ...loud, lineHeight: tall ? '1.02' : '0.92' }, phone: { fontSize: wide ? '38px' : '56px' } }), t(`fact-${id}-more`, small, { sample: sample || undefined, style: { fontSize: '18px' } })))
    return [
      { id: 'base', ops: [...start(theme, "Maya's 30th birthday dinner, Saturday 13 March 2027."), setVar('sent', ''), table('replies', 'Replies', 'private', [['name', 'Your name', 'text'], ['coming', 'Are you coming?', 'choice', true, ['Yes', 'Sadly not']], ...(better ? [['food', "Anything you don't eat?", 'text', false] as [string, string, 'text', boolean]] : [])]), put('frame-bottom', section('site-footer', 'Footer', { role: 'footer', style: { background: '$text', color: '$surface', padY: '30px', textAlign: 'center' } }, t('footer-text', 'Made with love for Maya.')))] },
      { id: 'hero', ops: [put('root-home', section('hero', 'Invite', { style: { minHeight: '100vh', padY: '0px', padX: '0px', justify: 'end', clip: 'hidden', background: '$bg', backgroundTo: '$surface' } },
        art('hero-city', 'City skyline at dusk', 'skyline', { style: { place: 'free', x: '0%', y: '58%', width: '100%', height: '42%', layer: '1' }, tune: { front: 'text', back: 'rgb(90 20 80/.28)' }, watch: { mine: "sent == 'replies'" } }),
        h(1, 'hero-title', 'Maya turns', { style: { place: 'free', x: '0%', y: tall ? '12%' : '10%', width: '100%', textAlign: 'center', fontSize: wide ? '11.4vw' : tall ? '20.6vw' : '16.4vw', ...loud, layer: '2' }, phone: { y: '15%', fontSize: wide ? '15vw' : tall ? '34vw' : '25vw' } }),
        art('hero-balloons', 'Foil balloons', 'balloons', { alt: 'Two foil balloons, a three and a zero', style: { place: 'free', x: '18%', y: tall ? '32%' : '33%', width: '64%', height: '66%', layer: '4' }, phone: { x: '0%', y: '37%', width: '100%', height: '46%' }, tune: { pics: 'three,zero' } }),
        art('hero-lights', 'String lights', 'lights', { style: { place: 'free', x: '0%', y: '0%', width: '100%', height: '26%', layer: '3' }, tune: { count: 17 } }),
        t('hero-hungry', 'come hungry', { role: 'deco', style: { place: 'free', x: '74%', y: '45%', font: 'script', fontSize: '7.8vw', lineHeight: '0.9', rotate: '-9deg', color: '#ffffff', layer: '5', width: '22%' }, phone: { x: '34%', y: '33%', fontSize: '14.5vw', width: '64%', lineHeight: '1' } }),
        row('hero-row', 'Date and button', { style: { justify: 'between', align: 'center', maxWidth: '100%', padX: '34px', padY: '20px', layer: '6', background: '$text', color: '$surface' }, phone: { padX: '20px' } }, t('hero-date', 'Saturday 13 March 2027, 7pm', { style: { fontSize: '27px', fontWeight: '650', lineHeight: '1.15' }, phone: { fontSize: '19px' } }), btn('hero-button', "I'll be there", { style: { radius: '999px', padX: '36px', padY: '20px', fontSize: '20px' }, action: [{ do: 'scroll', node: 'reply' }] }))))] },
      { id: 'facts', ops: [put('root-home', section('facts', 'Details', { style: { background: '$text', padY: '130px', clip: 'hidden' }, phone: { padY: '80px' } }, grid('facts-grid', 'Three details', { style: { columns: '3', gap: '18px' } }, fact('when', 'When', '7pm', 'Saturday 13 March, until late. Try to be there for the sunset.', '$accent', '-3deg'), fact('where', 'Where', 'The roof', 'Add the address here, and which bell to ring.', '$bg', '2deg', true), fact('wear', 'Wear', 'Layers', "It's a rooftop in March. Look good, bring a coat.", '$surface', '-1deg'))))] },
      { id: 'reply', ops: [put('root-home', section('reply', 'Reply', { style: { background: '$surface', padY: '130px', clip: 'hidden' }, phone: { padY: '80px' } }, art('reply-confetti', 'Confetti', 'confetti', { style: { place: 'fill', layer: '8' }, watch: { go: "sent == 'replies'" }, tune: { tone: 'surface' } }), grid('reply-grid', 'Reply', { style: { gap: '60px', align: 'center' } }, h(2, 'reply-title', better ? 'Tell us by 1 March' : 'Are you in?', { style: { fontSize: wide ? '6.4vw' : tall ? '12vw' : '9.4vw', ...loud, motion: 'words' }, phone: { fontSize: wide ? '12vw' : '20vw' } }),
        box('reply-box', 'Reply box', { style: { background: '#ffffff', color: '#24121f', radius: '34px', padX: '34px', padY: '36px', gap: '18px', shadow: 'soft' }, phone: { padX: '22px' } }, form('reply-form', 'Reply form', 'replies', 'Got it. We left a light on for you.', ask('reply-name', 'Your name', 'text', 'name'), ask('reply-coming', 'Are you coming?', 'choice', 'coming', { options: ['Yes', 'Sadly not'] }), better && ask('reply-food', "Anything you don't eat?", 'text', 'food', { required: undefined }), btn('reply-send', 'Send my reply', { style: { radius: '999px', padX: '34px', padY: '19px', fontSize: '18px' } }))))))] },
    ].filter((s) => s.id === 'base' || on.has(s.id))
  },
  done: "The invite is up. Push the balloons around, then send a test reply and watch the skyline. I don't know where the roof is, so the address is a placeholder.",
  next: ['Make the headline smaller', 'Make the main button bigger', 'Add an FAQ'],
  roadmap: [{ phase: 0, title: 'Add the real address', why: "It's a placeholder right now.", done: 'The address is right.', days: 1 }, { phase: 2, title: 'Send it to five friends first', why: "If something is unclear, you'll hear it from them.", done: 'Five replies in the table.', days: 3 }, { phase: 3, title: 'Give the kitchen a number', why: 'They need to know how much to cook.', done: 'Headcount sent.', days: 14 }],
}

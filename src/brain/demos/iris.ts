import { ask, bottom, box, btn, form, grid, h, LOOKS, put, section, start, t, table, type Recipe } from '../kit'

export const iris: Recipe = {
  id: 'birthday', model: 'iris', effort: 'sprout', title: "Maya's birthday invite", pages: 'one',
  prompt: "One-page invite for Maya's 30th birthday. Rooftop dinner, Saturday 13 March 2027, 7pm. Guests need to RSVP.",
  fits: (x) => /\b(birthday|invite|invitation|rsvp)\b/i.test(x),
  name: (b) => (b ? 'Maya turns 30' : "Maya's 30th birthday"),
  report: () => ({
    title: "Maya's 30th birthday", verdict: "It's a party, not a startup. So I only care about one thing: do people actually reply?", basis: 'reasoning',
    good: ['One evening, one page, one question. Lovely.', 'A real date. Real dates get real answers.'],
    flaws: ['"RSVP" with no deadline means chasing people on WhatsApp.', "You didn't ask about food. It's a dinner."],
    likes: ['Knowing when, where and what to wear in five seconds', 'Replying with one thumb'], dislikes: ['Making an account to say yes', 'Long poems before the address'],
    axes: [{ key: 'who', score: 18, why: "Maya's friends. Couldn't be clearer." }, { key: 'pain', score: 9, why: 'A group chat almost does this.' }, { key: 'different', score: 8, why: 'Every invite looks like this.' }, { key: 'proof', score: 15, why: 'People do come to birthdays.' }, { key: 'reach', score: 17, why: 'You have all their numbers.' }],
    challenges: [{ id: 'chase', axis: 'pain', say: "Why not just ask in the group chat? What does this page do that the chat can't?", hints: ['My 24 friends never answer in the chat, I need a headcount for the restaurant', 'It just looks nicer'] }],
    better: { name: 'Maya turns 30', idea: 'Same party, but the page closes replies on 1 March and asks what everyone eats.', why: ['A deadline gets answers', "The kitchen won't be guessing"] },
    promise: { mine: "Everyone knows where to be for Maya's birthday.", better: 'By 1 March, Maya knows exactly who is coming and what they eat.' },
  }),
  looks: LOOKS,
  plan: (b) => ({
    summary: b ? 'One page. When, where, reply by 1 March.' : 'One page. When, where, reply.', pages: ['Home'], tables: ['Replies (only you can see them)'], wont: ['Accounts', 'Automatic reminders. That needs email connected'],
    steps: [
      { id: 'base', title: 'Set it up', detail: 'Page and a private table for replies', optional: false, on: true },
      { id: 'hero', title: 'The invite', detail: 'Name, date, time and one button', optional: false, on: true },
      { id: 'facts', title: 'The details', detail: 'When, where, what to wear', optional: true, on: true },
      { id: 'reply', title: 'The reply form', detail: b ? 'Yes or no, and what they eat' : 'Yes or no', optional: false, on: true },
    ],
  }),
  build: ({ better, on, theme }) => [
    { id: 'base', ops: [...start(theme, "Maya's 30th birthday dinner, Saturday 13 March 2027."), table('replies', 'Replies', 'private', [['name', 'Your name', 'text'], ['coming', 'Are you coming?', 'choice', true, ['Yes', 'Sadly not']], ...(better ? [['food', "Anything you don't eat?", 'text', false] as [string, string, 'text', boolean]] : [])]), bottom('Made with too much love for Maya.')] },
    { id: 'hero', ops: [put('root-home', section('hero', 'Invite', { style: { padY: '110px', textAlign: 'center' } }, box('hero-box', 'Invite text', { style: { align: 'center', textAlign: 'center' } }, t('hero-date', 'Saturday 13 March 2027, 7pm'), h(1, 'hero-title', better ? 'Maya turns 30. Come hungry.' : "You're invited to Maya's 30th"), t('hero-sub', better ? 'Dinner on a rooftop. Tell us by 1 March so nobody goes home unfed.' : 'Dinner on a rooftop with everyone she loves.'), btn('hero-button', "I'll be there", { action: [{ do: 'scroll', node: 'reply' }] }))))] },
    { id: 'facts', ops: [put('root-home', section('facts', 'Details', { style: { background: '$surface' } }, grid('facts-grid', 'Three details', { style: { columns: '3' } }, ...([['when', 'When', 'Saturday 13 March, 7pm until late', false], ['where', 'Where', 'Add the rooftop address here', true], ['wear', 'Wear', 'Something warm. It is a roof in March', false]] as const).map(([id, a, b, s]) => box(`fact-${id}`, a, {}, h(3, `fact-${id}-title`, a), t(`fact-${id}-text`, b, s ? { sample: true } : {}))))))] },
    { id: 'reply', ops: [put('root-home', section('reply', 'Reply', {}, box('reply-box', 'Reply box', { style: { maxWidth: '520px' } }, h(2, 'reply-title', better ? 'Tell us by 1 March' : 'Are you in?'), form('reply-form', 'Reply form', 'replies', 'Got it. See you on the roof, or next time.', ask('reply-name', 'Your name', 'text', 'name'), ask('reply-coming', 'Are you coming?', 'choice', 'coming', { options: ['Yes', 'Sadly not'] }), better && ask('reply-food', "Anything you don't eat?", 'text', 'food', { required: undefined }), btn('reply-send', 'Send my reply')))))] },
  ].filter((s) => s.id === 'base' || on.has(s.id)),
  done: "It's up. One page, one question. The address is a placeholder, I don't know where the roof is.",
  next: ['Make the headline bigger', 'Centre the reply form', 'Add an FAQ'],
  roadmap: [{ phase: 0, title: 'Add the real address', why: "I don't know where the roof is.", done: 'The address is right.', days: 1 }, { phase: 2, title: 'Send it to five friends first', why: 'If they get confused, everyone will.', done: 'Five replies in the table.', days: 3 }, { phase: 3, title: 'Give the kitchen a number', why: 'That was the whole point.', done: 'Headcount sent.', days: 14 }],
}

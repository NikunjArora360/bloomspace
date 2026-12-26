import { ask, bottom, box, btn, card, form, grid, h, img, link, LOOKS, page, put, row, section, setVar, start, t, table, top, type Recipe } from '../kit'

const WORK = [
  { id: 'transfer', kind: 'Mobile', title: 'The button nobody pressed', short: 'A banking app hid its main action. I moved one thing.', problem: 'People opened the app, looked around and left. The transfer button was in a menu called "More".', choice: 'I argued for removing four things from the home screen, instead of adding a fifth.', result: 'Add your real result here, with a number you can defend.' },
  { id: 'clinic', kind: 'Web', title: 'A form that says sorry', short: 'Booking a clinic visit took 31 fields. I asked why, 31 times.', problem: 'Patients gave up halfway. The form asked for things the clinic already knew.', choice: 'I cut it to seven questions, and made errors explain themselves.', result: 'Add your real result here, with a number you can defend.' },
  { id: 'kit', kind: 'Systems', title: 'Forty blues become three', short: 'Five teams, one product, forty blues. I made them pick.', problem: 'Every team had its own version of the same button.', choice: 'I made a small kit that was easier to use than to ignore.', result: 'Add your real result here, with a number you can defend.' },
]
export const moonflower: Recipe = {
  id: 'richard', model: 'moonflower', effort: 'midnight', title: "Richard's portfolio", pages: 'many',
  prompt: 'A portfolio website for Richard. He is 30 years old and works as a UI/UX designer. Show his projects and make people want to hire him.',
  fits: (x) => /\b(portfolio|richard)\b/i.test(x),
  name: (b) => (b ? 'Richard, UX designer' : "Richard's portfolio"),
  report: () => ({
    title: "Richard's portfolio", verdict: 'The most crowded page on the internet: a designer with a grid of screens. We can do better than pretty.', basis: 'reasoning',
    good: ['One job: get Richard hired.', 'His work can prove the claim instead of saying it.'],
    flaws: ['A grid of screenshots shows taste, not thinking.', 'Being 30 is not a reason to hire someone. I am leaving it out.', '"Make people want to hire him" is a wish. I need to know who.'],
    likes: ['Seeing one hard decision explained well', 'Knowing in seconds what he is good at'], dislikes: ['"Passionate about pixels"', 'Case studies with no result', 'Hunting for a contact button'],
    axes: [{ key: 'who', score: 9, why: 'Hiring managers or clients? They want different things.' }, { key: 'pain', score: 11, why: 'Hiring a designer is a gamble. He can lower the risk.' }, { key: 'different', score: 5, why: 'Right now he is one of thousands.' }, { key: 'proof', score: 10, why: 'Projects exist. Results are missing.' }, { key: 'reach', score: 12, why: 'He can send it to people directly.' }],
    challenges: [
      { id: 'who', axis: 'who', say: 'Who opens this link? A hiring manager with 30 seconds, or a founder with a broken app?', hints: ['Hiring managers at product companies. I spoke with 4 and they skim for 30 seconds', 'Anyone who needs a designer'] },
      { id: 'different', axis: 'different', say: 'Take his name off. How would I know this is Richard and not the next designer?', hints: ['He explains the decision, not the screen. 2 clients hired him because of that', 'His design is really clean'] },
      { id: 'proof', axis: 'proof', say: 'Give me one result. Something that got better because Richard touched it.', hints: ['A clinic form went from 31 fields to 7 and more patients booked', "I don't know the numbers"] },
    ],
    better: { name: 'Richard, UX designer', idea: 'Three decisions, not thirty screens. And one switch: "I have 30 seconds" or "I have 5 minutes". The site changes to fit.', why: ['It respects the reader, which is his whole job', 'The site itself becomes the best project on it', 'Nobody forgets that switch'] },
    promise: { mine: 'People see Richard’s work and can reach him in one click.', better: 'In 30 seconds, you know how Richard thinks.' },
  }),
  looks: LOOKS,
  plan: (b) => ({
    summary: b ? 'A site that asks how long you have, then keeps its word.' : 'A clear portfolio: work, about, contact.', pages: ['Home', 'Work', ...WORK.map((w) => w.title), 'About', 'Contact'], tables: ['Messages (only Richard can see them)'], wont: ['His age. It helps nobody', 'Fake client logos', 'Invented results. Those boxes wait for real numbers'],
    steps: [
      { id: 'base', title: 'Set it up', detail: 'Pages, header, private messages', optional: false, on: true },
      { id: 'hero', title: 'Home', detail: b ? 'The 30 seconds or 5 minutes switch' : 'Who he is and what he does', optional: false, on: true },
      { id: 'work', title: 'Work', detail: 'Three projects you can filter', optional: false, on: true },
      { id: 'cases', title: 'Three case studies', detail: 'Problem, decision, result', optional: false, on: true },
      { id: 'about', title: 'About', detail: 'How he works, in plain words', optional: true, on: true },
      { id: 'contact', title: 'Contact', detail: 'One form, one promise to reply', optional: false, on: true },
    ],
  }),
  build: ({ better, on, theme }) => {
    const item = (w: (typeof WORK)[number], where: string, p = {}) => card(`${where}-${w.id}`, w.title, p, img(`${where}-${w.id}-pic`, `Screens from ${w.title}`, { sample: true }), t(`${where}-${w.id}-kind`, w.kind, { style: { fontSize: '14px' } }), h(3, `${where}-${w.id}-title`, w.title), t(`${where}-${w.id}-text`, w.short, { sample: true }), link(`${where}-${w.id}-link`, 'Read the decision', `page:case-${w.id}`))
    return [
      { id: 'base', ops: [...start(theme, 'Richard is a UI/UX designer who explains his decisions.'), setVar('kind', 'All'), ...(better ? [setVar('time', 'short')] : []), table('messages', 'Messages', 'private', [['name', 'Name', 'text'], ['email', 'Email', 'email'], ['about', 'What is broken?', 'long']]),
        page('work', 'Work', 'Three projects by Richard.'), ...WORK.map((w) => page(`case-${w.id}`, w.title, w.short)), ...(on.has('about') ? [page('about', 'About', 'How Richard works.')] : []), page('contact', 'Contact', 'Write to Richard.'),
        top('Richard', [['Work', 'work'], ...(on.has('about') ? [['About', 'about'] as [string, string]] : []), ['Contact', 'contact']]), bottom('Richard, UI/UX designer.')] },
      { id: 'hero', ops: [put('root-home', section('hero', 'Welcome', { style: { padY: '120px' } }, box('hero-box', 'Welcome text', {}, h(1, 'hero-title', better ? 'Hi, I’m Richard. How long have you got?' : 'Richard. UI/UX designer.'),
        better ? row('hero-switch', 'Time switch', {}, btn('time-short', '30 seconds', { action: [{ do: 'set', name: 'time', value: "'short'" }] }), btn('time-long', '5 minutes', { role: 'secondary', action: [{ do: 'set', name: 'time', value: "'long'" }] })) : t('hero-sub', 'I design apps and websites that people understand the first time.', { style: { maxWidth: '560px', fontSize: '19px' } }), !better && btn('hero-button', 'See my work', { action: [{ do: 'navigate', page: 'work' }] })))),
        ...(better ? [put('root-home', section('short', 'The 30 second version', { when: "time == 'short'", style: { background: '$surface' } }, box('short-box', 'Short version', {}, h(2, 'short-title', 'I design apps people understand the first time.'), t('short-text', 'I remove things until the right button is obvious. Then I explain why, so your team can keep doing it.', { style: { maxWidth: '620px', fontSize: '19px' } }), btn('short-button', 'Tell me what’s broken', { action: [{ do: 'navigate', page: 'contact' }] })))),
          put('root-home', section('long', 'The 5 minute version', { when: "time == 'long'", style: { background: '$surface' } }, h(2, 'long-title', 'Three decisions, not thirty screens'), grid('long-grid', 'Three projects', { style: { columns: '3' } }, ...WORK.map((w) => item(w, 'long', { style: { background: '$bg' } })))))] : [])] },
      { id: 'work', ops: [put('root-work', section('work-top', 'Work', {}, h(1, 'work-title', better ? 'What I decided, and why' : 'My work'), row('work-filters', 'Filters', {}, ...['All', 'Mobile', 'Web', 'Systems'].map((k) => btn(`only-${k.toLowerCase()}`, k, { role: 'secondary', action: [{ do: 'set', name: 'kind', value: `'${k}'` }] }))), t('work-showing', 'Showing: {{kind}}'), grid('work-grid', 'Projects', { style: { columns: '3' } }, ...WORK.map((w) => item(w, 'work', { when: `kind == 'All' || kind == '${w.kind}'` })))))] },
      { id: 'cases', ops: WORK.flatMap((w, i) => [put(`root-case-${w.id}`, section(`case-${w.id}-top`, w.title, {}, t(`case-${w.id}-kind`, w.kind), h(1, `case-${w.id}-title`, w.title), img(`case-${w.id}-pic`, `Main screen from ${w.title}`, { sample: true, style: { ratio: '16/9' } }))),
        put(`root-case-${w.id}`, section(`case-${w.id}-story`, 'The story', { style: { background: '$surface' } }, box(`case-${w.id}-box`, 'Story text', { style: { maxWidth: '680px' } }, ...([['problem', 'The problem', w.problem], ['choice', 'The decision', w.choice], ['result', 'What changed', w.result]] as const).flatMap(([k, a, b]) => [h(2, `case-${w.id}-${k}-title`, a, { style: { fontSize: '26px' } }), t(`case-${w.id}-${k}`, b, { sample: true })]), btn(`case-${w.id}-next`, `Next: ${WORK[(i + 1) % 3].title}`, { role: 'secondary', action: [{ do: 'navigate', page: `case-${WORK[(i + 1) % 3].id}` }] }))))]) },
      { id: 'about', ops: [put('root-about', section('about-top', 'About', {}, box('about-box', 'About text', { style: { maxWidth: '640px' } }, h(1, 'about-title', 'I ask "why" until it gets awkward'), t('about-one', 'Most bad screens are good answers to the wrong question. I spend the first week on the question.', { sample: true }), t('about-two', 'I work with small teams, show rough ideas early, and write down every decision so nobody has to guess later.', { sample: true }), btn('about-button', 'Work with me', { action: [{ do: 'navigate', page: 'contact' }] }))))] },
      { id: 'contact', ops: [put('root-contact', section('contact-top', 'Contact', {}, box('contact-box', 'Contact box', { style: { maxWidth: '560px' } }, h(1, 'contact-title', better ? 'What’s broken?' : 'Say hello'), t('contact-sub', 'Two sentences are enough. I only use your email to reply.'), form('contact-form', 'Contact form', 'messages', 'Got it. Richard will write back.', ask('contact-name', 'Name', 'text', 'name'), ask('contact-email', 'Email', 'email', 'email'), ask('contact-about', better ? 'What is broken?' : 'Message', 'long', 'about'), btn('contact-send', 'Send to Richard')))))] },
    ].filter((s) => s.id === 'base' || on.has(s.id))
  },
  done: 'Richard has a site. Press "5 minutes" and watch it change. The project stories are mine, so swap in his real ones before anyone sees this.',
  next: ['Make the headline bigger', 'Make the cards round', 'Add a testimonials section'],
  roadmap: [{ phase: 0, title: 'Swap in three real projects', why: 'Mine are pretend. His are the reason to hire him.', done: 'No sample content left.', days: 3 }, { phase: 0, title: 'Find one real number', why: 'One result beats ten adjectives.', done: 'Every case study has a result.', days: 3 }, { phase: 2, title: 'Send it to five hiring managers', why: 'Sent beats posted.', done: 'Five personal messages sent.', days: 7 }, { phase: 3, title: 'Ask what they remember', why: 'If it is not the switch, we got it wrong.', done: 'Three answers written down.', days: 14 }],
}

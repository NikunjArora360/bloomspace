import { ask, bottom, box, btn, card, dial, form, grid, h, LOOKS, page, put, row, section, setVar, start, t, table, top, type Recipe } from '../kit'

export const lotus: Recipe = {
  id: 'sleep', model: 'lotus', effort: 'bloom', title: 'Offshift, from a very messy idea', pages: 'many',
  prompt: 'idk some kind of sleep app?? everyone sleeps badly. maybe tips and tracking and stuff, make it nice',
  fits: (x) => /\b(sleep|sleeping|insomnia|nap)\b/i.test(x),
  name: (b) => (b ? 'Offshift' : 'Sleep Better'),
  report: () => ({
    title: 'A sleep app', verdict: "I'd fight you on this one. Phones already do sleep tracking for free. But you're close to something.", basis: 'reasoning',
    good: ['Bad sleep is a real, nightly problem.', 'People come back to it every single day.'],
    flaws: ['"Everyone" is not a customer.', 'Tips are free everywhere.', 'Tracking is built into phones and watches.'],
    likes: ['One clear answer: when should I sleep?', 'Things that work in ten seconds, half awake'], dislikes: ['Being scored on something they failed at', 'Advice written for people with normal days'],
    axes: [{ key: 'who', score: 3, why: 'You said everyone. That is nobody.' }, { key: 'pain', score: 15, why: 'Being tired is miserable.' }, { key: 'different', score: 4, why: 'Tips and tracking exist a hundred times.' }, { key: 'proof', score: 5, why: 'No sign yet that anyone wants yours.' }, { key: 'reach', score: 6, why: 'You can not find "everyone".' }],
    challenges: [
      { id: 'who', axis: 'who', say: 'Name one person who sleeps badly. What do they do all day?', hints: ['My sister is a night-shift nurse, she has worked 12 hour nights for 4 years', 'Everyone sleeps badly'] },
      { id: 'different', axis: 'different', say: "Her phone already tracks sleep. What does yours know that her phone doesn't?", hints: ['It starts from when her shift ends. We asked 9 nurses and none of them had that', 'It looks nicer'] },
      { id: 'reach', axis: 'reach', say: 'Where do I find ten of these people by Friday?', hints: ['Her ward has a group chat with 40 nurses, I can post there', 'Social media probably'] },
    ],
    better: { name: 'Offshift', idea: 'A sleep planner for night-shift nurses. Tell it when your shift ends and it tells you when to sleep.', why: ['Sleep apps assume you sleep at night', 'You know exactly where to find them', 'One question, one answer'] },
    promise: { mine: 'Anyone can find a good time to go to bed.', better: 'Night-shift nurses always know when to sleep.' },
  }),
  looks: LOOKS,
  plan: (b) => ({
    summary: b ? 'A working planner first. The website is just the door to it.' : 'A bedtime planner, tips and a sleep log.', pages: ['Home', 'Planner', 'My sleep'], tables: ['Sleep log (each visitor sees only their own)'], wont: ['Medical advice. This is a planner, not a doctor', 'Phone alerts. Those need the mobile app'],
    steps: [
      { id: 'base', title: 'Set it up', detail: 'Pages, header and a private sleep log', optional: false, on: true },
      { id: 'hero', title: 'Home', detail: b ? 'Says "nurses" in the first line' : 'Welcome and a button', optional: false, on: true },
      { id: 'why', title: b ? 'Why nights are different' : 'Three tips', detail: b ? 'Three short truths' : 'Short and useful', optional: true, on: true },
      { id: 'planner', title: 'The planner', detail: b ? 'Shift end and trip home in, sleep times out' : 'Wake-up time in, bedtime out', optional: false, on: true },
      { id: 'log', title: 'My sleep', detail: 'Log a sleep, see your average', optional: true, on: true },
    ],
  }),
  build: ({ better, on, theme }) => {
    const hasLog = on.has('log'); const n = better ? 'Offshift' : 'Sleep Better'
    const out = (id: string, label: string, rule: string) => card(`out-${id}`, label, { style: { background: '$bg' } }, t(`out-${id}-label`, label, { style: { fontSize: '15px' } }), h(3, `out-${id}-time`, rule))
    return [
      { id: 'base', ops: [...start(theme, better ? 'A sleep planner for night-shift nurses.' : 'Find a good time to go to bed.'), ...(better ? [setVar('ends', '07:30'), setVar('trip', 40)] : [setVar('wake', '07:00')]), setVar('need', 7.5),
        page('planner', 'Planner', 'Work out when to sleep.'), ...(hasLog ? [table('sleeps', 'Sleep log', 'visitor', [['day', 'Day', 'date'], ['hours', 'Hours slept', 'number'], ['felt', 'How did you feel?', 'choice', true, ['Awful', 'Okay', 'Human again']]]), page('log', 'My sleep', 'Your own sleep log.')] : []),
        top(n, [['Planner', 'planner'], ...(hasLog ? [['My sleep', 'log'] as [string, string]] : [])]), bottom(`${n} is a planner, not medical advice. If you can't sleep for weeks, talk to a doctor.`)] },
      { id: 'hero', ops: [put('root-home', section('hero', 'Welcome', { style: { padY: '120px' } }, box('hero-box', 'Welcome text', {}, h(1, 'hero-title', better ? "The world sleeps at night. Nurses don't." : 'Go to bed at the right time.'), t('hero-sub', better ? 'Tell Offshift when your shift ends. It tells you when to sleep, and when to stop the coffee.' : 'Tell us when you need to wake up. We work out the rest.', { style: { maxWidth: '580px', fontSize: '19px' } }), btn('hero-button', better ? 'My shift ends at...' : 'Find my bedtime', { action: [{ do: 'navigate', page: 'planner' }] }))))] },
      { id: 'why', ops: [put('root-home', section('why', better ? 'Why nights are different' : 'Tips', { style: { background: '$surface' } }, h(2, 'why-title', better ? 'Sleep advice was written for day people' : 'Three things that help'), grid('why-grid', 'Three points', { style: { columns: '3' } }, ...(better ? [['sun', 'You go to bed with the sun up', 'Dark room, phone away, before you feel ready.'], ['cup', 'The 4am coffee costs you', 'Offshift tells you when to have the last one.'], ['off', 'Days off undo everything', 'Move your sleep a little, not all at once.']] : [['same', 'Same time daily', 'Your body likes a rhythm.'], ['dark', 'Make it dark', 'Light tells you to wake up.'], ['cup', 'Coffee before 2', 'It stays with you for hours.']]).map(([id, a, b]) => box(`why-${id}`, a, {}, h(3, `why-${id}-title`, a), t(`why-${id}-text`, b))))))] },
      { id: 'planner', ops: [put('root-planner', section('plan-top', 'Planner', {}, h(1, 'plan-title', better ? 'When does your shift end?' : 'When do you need to wake up?'), grid('plan-in', 'Your answers', { style: { columns: better ? '3' : '2' } }, ...(better ? [dial('in-ends', 'Shift ends', 'time', 'ends'), dial('in-trip', 'Minutes to get home', 'number', 'trip')] : [dial('in-wake', 'Wake up at', 'time', 'wake')]), dial('in-need', 'Hours of sleep you need', 'number', 'need')))),
        put('root-planner', section('plan-out', 'Your plan', { style: { background: '$surface' } }, h(2, 'plan-answer', better ? 'In bed by {{clock(time(ends) + trip + 60)}}' : 'In bed by {{clock(time(wake) - need * 60 - 20)}}'), grid('plan-cards', 'Times', { style: { columns: '3' } }, ...(better ? [out('coffee', 'Last coffee', '{{clock(time(ends) + trip + 60 - 360)}}'), out('sleep', 'Asleep by', '{{clock(time(ends) + trip + 80)}}'), out('up', 'Alarm', '{{clock(time(ends) + trip + 80 + need * 60)}}')] : [out('coffee', 'Last coffee', '{{clock(time(wake) - need * 60 - 380)}}'), out('screen', 'Phone away', '{{clock(time(wake) - need * 60 - 60)}}'), out('up', 'Alarm', '{{clock(time(wake))}}')])), box('plan-short', 'Short sleep warning', { when: 'need < 6' }, t('plan-short-text', 'That is under six hours. Fine once. Not a plan.', { style: { fontWeight: '700' } })), hasLog && btn('plan-log', 'Log how it went', { role: 'secondary', action: [{ do: 'navigate', page: 'log' }] })))] },
      { id: 'log', ops: [put('root-log', section('log-top', 'My sleep', {}, h(1, 'log-title', 'How did you sleep?'), grid('log-split', 'Form and results', {}, form('log-form', 'Sleep form', 'sleeps', 'Logged. Now go drink some water.', ask('log-day', 'Day', 'date', 'day'), ask('log-hours', 'Hours slept', 'number', 'hours'), ask('log-felt', 'How did you feel?', 'choice', 'felt', { options: ['Awful', 'Okay', 'Human again'] }), btn('log-send', 'Log it')),
        box('log-side', 'Results', {}, box('log-empty', 'Before the first log', { when: "count('sleeps') == 0" }, t('log-empty-text', 'Nothing yet. Your first sleep starts the story.')), box('log-stats', 'Average', { when: "count('sleeps') > 0" }, h(2, 'log-average', "{{round(avg('sleeps', 'hours'), 1)}} hours a night"), t('log-count', "Across {{count('sleeps')}} logged.")), box('log-list', 'Sleep list', { repeat: { from: 'sleeps', newest: true, limit: 7 } }, row('log-item', 'One sleep', { style: { justify: 'between' } }, t('log-item-day', '{{item.day}}'), t('log-item-hours', '{{item.hours}}h, {{lower(item.felt)}}')))))))] },
    ].filter((s) => s.id === 'base' || on.has(s.id))
  },
  done: "That's a real planner. Change the shift time and it recalculates. Try 6am with a long trip home.",
  next: ['Make the headline smaller', 'Make the main button bigger', 'Add an FAQ'],
  roadmap: [{ phase: 0, title: 'Use it after one real shift', why: "You'll find what's wrong in a minute.", done: 'One nurse used it half asleep.', days: 3 }, { phase: 2, title: 'Post in the ward chat', why: 'Your first ten are all in one place.', done: 'Ten people opened the planner.', days: 5 }, { phase: 3, title: 'Ask who came back', why: 'Coming back is the only compliment that counts.', done: 'You talked to three people who did.', days: 14 }, { phase: 4, title: 'Add one more hospital', why: 'If a stranger ward uses it, it is a product.', done: 'A ward you do not know is using it.', days: 30 }],
}

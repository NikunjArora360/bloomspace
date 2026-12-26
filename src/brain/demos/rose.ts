import { ask, bottom, box, btn, card, form, grid, h, LOOKS, page, put, row, section, setVar, start, t, table, top, type Recipe } from '../kit'

const KINDS = ['Coffee', 'Tea', 'Food']
export const rose: Recipe = {
  id: 'cafe', model: 'rose', effort: 'bud', title: 'Fern & Filter, a coffee shop', pages: 'many',
  prompt: 'A website for my coffee shop, Fern & Filter. It needs our menu, opening hours, and a way to book a table.',
  fits: (x) => /\b(coffee|caf[eé]|restaurant|bakery|menu)\b/i.test(x),
  name: () => 'Fern & Filter',
  report: () => ({
    title: 'Fern & Filter', verdict: 'Solid, and a bit forgettable. Every café has this site. Yours needs one reason to pick you.', basis: 'reasoning',
    good: ['People look up menus and hours before they walk over.', 'Booking gives the site a job to do.'],
    flaws: ['Menu, hours, booking. Swap the name and it is any café.', 'Most people do not book a coffee. They book a good seat.'],
    likes: ['Prices they can see', 'Hours that are actually right'], dislikes: ['Menus that open as a PDF', 'Phoning to book'],
    axes: [{ key: 'who', score: 11, why: 'People nearby. Which people?' }, { key: 'pain', score: 10, why: 'Finding a seat hurts more than finding a menu.' }, { key: 'different', score: 6, why: 'Nothing here is only yours.' }, { key: 'proof', score: 13, why: 'You already have a shop.' }, { key: 'reach', score: 13, why: 'Maps and foot traffic do the work.' }],
    challenges: [
      { id: 'seat', axis: 'pain', say: 'Who books a table for coffee? Tell me about the last person who asked.', hints: ['A client asked for the window table 3 times last week for meetings', 'Everyone likes booking'] },
      { id: 'why-you', axis: 'different', say: "There's another café two streets away. Why do your regulars walk past it?", hints: ['We roast our own beans, I have done it for 6 years and customers buy bags of it', 'Our coffee is better'] },
    ],
    better: { name: 'Fern & Filter', idea: 'Book the seat, not the table. People pick the window, the quiet corner or the long table.', why: ['A seat is worth coming back for', 'No chain can copy your window'] },
    promise: { mine: 'Anyone nearby can see the menu and book a table in a minute.', better: 'Your favourite seat at Fern & Filter is waiting when you get there.' },
  }),
  looks: LOOKS,
  plan: (b) => ({
    summary: b ? 'Three pages, built around choosing your seat.' : 'Three pages: home, menu, booking.', pages: ['Home', 'Menu', 'Book'], tables: ['Menu (you edit it, the site updates)', 'Bookings (only you can see them)'], wont: ['Online payment', 'Checking if a seat is already taken. That needs real accounts'],
    steps: [
      { id: 'base', title: 'Set it up', detail: 'Pages, header, menu table, bookings table', optional: false, on: true },
      { id: 'hero', title: 'Home', detail: b ? 'Your seat is the headline' : 'Welcome and booking button', optional: false, on: true },
      { id: 'hours', title: 'Opening hours', detail: 'Clear, on the first page', optional: true, on: true },
      { id: 'menu', title: 'Menu', detail: 'Reads from your table, with filters', optional: false, on: true },
      { id: 'book', title: 'Booking', detail: b ? 'Date, time and which seat' : 'Date, time and people', optional: false, on: true },
    ],
  }),
  build: ({ better, on, theme }) => {
    const seats = ['Window', 'Quiet corner', 'Long table']
    return [
      { id: 'base', ops: [...start(theme, 'Coffee, food and a good seat at Fern & Filter.'), setVar('kind', 'All'),
        table('menu', 'Menu', 'public', [['name', 'Name', 'text'], ['kind', 'Kind', 'choice', true, KINDS], ['price', 'Price', 'number'], ['note', 'Note', 'text', false]], [{ name: 'Filter of the day', kind: 'Coffee', price: 3.5, note: 'Ask what it is. We like telling you' }, { name: 'Flat white', kind: 'Coffee', price: 4, note: 'Double shot' }, { name: 'Mint tea', kind: 'Tea', price: 3, note: 'Fresh leaves' }, { name: 'Oolong', kind: 'Tea', price: 3.8, note: 'Good for two pots' }, { name: 'Banana bread', kind: 'Food', price: 4.2, note: 'Toasted, with butter' }, { name: 'Eggs on sourdough', kind: 'Food', price: 8.5, note: 'Until 2pm' }]),
        table('bookings', 'Bookings', 'private', [['name', 'Name', 'text'], ['email', 'Email', 'email'], ['day', 'Day', 'date'], ['hour', 'Time', 'time'], better ? ['seat', 'Which seat?', 'choice', true, seats] : ['people', 'How many people?', 'number']]),
        page('menu', 'Menu', 'Coffee, tea and food with prices.'), page('book', 'Book', 'Book your place at Fern & Filter.'), top('Fern & Filter', [['Menu', 'menu'], ['Book', 'book']]), bottom('Fern & Filter. Come as you are.')] },
      { id: 'hero', ops: [put('root-home', section('hero', 'Welcome', { style: { padY: '110px' } }, box('hero-box', 'Welcome text', {}, h(1, 'hero-title', better ? 'Your seat is waiting.' : 'Good coffee, close to home.'), t('hero-sub', better ? 'The window. The quiet corner. The long table. Pick one and it is yours when you arrive.' : 'Fresh coffee, simple food and a table with your name on it.', { style: { maxWidth: '560px', fontSize: '19px' } }), row('hero-buttons', 'Buttons', {}, btn('hero-book', better ? 'Pick my seat' : 'Book a table', { action: [{ do: 'navigate', page: 'book' }] }), btn('hero-menu', 'See the menu', { role: 'secondary', action: [{ do: 'navigate', page: 'menu' }] })))))] },
      { id: 'hours', ops: [put('root-home', section('hours', 'Opening hours', { style: { background: '$surface' } }, h(2, 'hours-title', 'When we are open'), grid('hours-grid', 'Hours', {}, ...([['week', 'Monday to Friday', '7:30 to 18:00'], ['end', 'Saturday and Sunday', '9:00 to 17:00']] as const).map(([id, a, b]) => card(`hours-${id}`, a, { style: { background: '$bg' } }, h(3, `hours-${id}-day`, a), t(`hours-${id}-time`, b, { sample: true }))))))] },
      { id: 'menu', ops: [put('root-menu', section('menu-top', 'Menu', {}, h(1, 'menu-title', 'The menu'), row('menu-filters', 'Filters', {}, ...['All', ...KINDS].map((k) => btn(`filter-${k.toLowerCase()}`, k, { role: 'secondary', action: [{ do: 'set', name: 'kind', value: `'${k}'` }] }))), t('menu-showing', "Showing: {{kind}}"), grid('menu-list', 'Menu list', { repeat: { from: 'menu', where: "kind == 'All' || item.kind == kind" } }, card('menu-item', 'Menu item', {}, h(3, 'menu-item-name', '{{item.name}}'), t('menu-item-note', '{{item.note}}'), t('menu-item-price', '${{money(item.price)}}', { style: { fontWeight: '700' } })))))] },
      { id: 'book', ops: [put('root-book', section('book-top', 'Booking', {}, box('book-box', 'Booking box', { style: { maxWidth: '560px' } }, h(1, 'book-title', better ? 'Pick your seat' : 'Book a table'), t('book-sub', 'We only use your email to confirm this booking.'), form('book-form', 'Booking form', 'bookings', better ? 'Request sent. We will email you if that seat is taken.' : 'Request sent. We will confirm by email.', ask('book-name', 'Name', 'text', 'name'), ask('book-email', 'Email', 'email', 'email'), ask('book-day', 'Day', 'date', 'day'), ask('book-hour', 'Time', 'time', 'hour'), better ? ask('book-seat', 'Which seat?', 'choice', 'seat', { options: seats }) : ask('book-people', 'How many people?', 'number', 'people'), btn('book-send', better ? 'Save my seat' : 'Send booking')))))] },
    ].filter((s) => s.id === 'base' || on.has(s.id))
  },
  done: 'Fern & Filter is open. Change a price in Data and watch the menu change. The hours are my guess, fix those first.',
  next: ['Make the buttons round', 'Move the opening hours up', 'Add a reviews section'],
  roadmap: [{ phase: 0, title: 'Fix the opening hours', why: 'Wrong hours lose a customer for good.', done: 'Hours match the door.', days: 1 }, { phase: 0, title: 'Put in the real menu', why: 'Mine is pretend.', done: 'Every item and price is yours.', days: 2 }, { phase: 2, title: 'Put the link by the till', why: 'Your first ten bookers are already drinking your coffee.', done: 'A small sign is up.', days: 3 }, { phase: 3, title: 'See which seat wins', why: 'It tells you what people really come for.', done: 'You know the top seat.', days: 21 }],
}

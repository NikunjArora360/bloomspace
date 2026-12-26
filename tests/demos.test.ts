import { describe, expect, it } from 'vitest'
import { applyOps } from '../src/core/ops'
import { brokenLogic, emptySite } from '../src/core/site'
import { safetyCheck } from '../src/core/safety'
import { planSchema, rating, reportSchema, newProject, type Project } from '../src/core/project'
import { DEMOS, recipeFor } from '../src/brain/demos'
import { custom, owned, people, read } from '../src/brain/demos/custom'
import { move, weigh } from '../src/brain/argue'
import { interpretAll, type Read } from '../src/brain/interpret'
import type { Site } from '../src/core/schema'
import type { Asked } from '../src/brain/types'
import { exportSite } from '../src/core/render'

const make = (r: (typeof DEMOS)[number], better: boolean, on: Set<string>, prompt = r.prompt): Site => r.build({ better, on, theme: r.looks[0].theme, look: r.looks[0].id, prompt, promise: 'People get what they came for.' }).flatMap((s) => s.ops).reduce((s, op) => applyOps(s, [op], { by: 'ai', scope: 'build' }).site, emptySite('X'))
for (const r of [...DEMOS, custom]) describe(r.title, () => {
  const prompt = r.prompt || 'An app called Potluck for neighbours who hate wasting food because it is expensive'
  it('is found by its own prompt', () => expect(recipeFor(prompt).id).toBe(r.id))
  it('has a valid report and plan', () => { reportSchema.parse(r.report(prompt)); for (const b of [true, false]) planSchema.parse(r.plan(b, prompt)) })
  for (const better of [true, false]) it(`${better ? 'stronger' : 'original'} version has no dead ends, with and without extras`, () => {
    const steps = r.plan(better, prompt).steps
    for (const on of [steps, steps.filter((s) => !s.optional)]) { const s = make(r, better, new Set(on.map((x) => x.id)), prompt); expect(brokenLogic(s)).toEqual([]); expect(safetyCheck(s).filter((f) => f.level === 'stop' && !/sample/.test(f.say))).toEqual([]); expect(s.pages.every((p) => s.nodes[p.root].children.length)).toBe(true); expect(exportSite(s, {})['index.html'].length).toBeGreaterThan(500) }
  })
})
it("someone else's portfolio does not come back as Richard", () => { expect(recipeFor('A portfolio for Anna, a ceramic artist in Lisbon who sells bowls').id).toBe('custom'); expect(recipeFor('build me a CRM').id).toBe('custom') })
describe('an idea it has never seen', () => {
  it.each([['An app that helps street musicians in Lisbon get tips by card', 'street musicians in Lisbon'], ['a place where dog owners can meet nearby', 'dog owners'], ['meal planner for busy single dads, cheap and fast', 'single dads'], ['An app for the gym', undefined], ['a website for my bakery', undefined], ['teaching teenagers to cook', 'teenagers'], ['language lessons for nurses moving to Germany', 'nurses moving']])('%s', (x, who) => expect(people(x)?.who?.startsWith(who ?? '~') ?? false).toBe(!!who))
  it('uses those people in its questions and promise', () => { const r = read('An app that helps street musicians in Lisbon get tips by card'); expect(r.promise.mine).toBe('Street musicians in Lisbon get tips by card.'); expect(r.axes[0].score).toBeGreaterThan(11); expect(r.challenges.some((c) => c.say.includes('street musicians in Lisbon'))).toBe(true) })
  it('knows a shop or a person from a crowd', () => { expect(owned('a website for my bakery')).toBe('my bakery'); expect(owned('A portfolio for Anna, a ceramic artist')).toBe('Anna'); expect(owned('an app for dog owners')).toBe(null); expect(read('a website for my bakery').challenges.every((c) => !/asked for this/.test(c.say))).toBe(true) })
  it('is hard on vague ones', () => { expect(read('an app for people').axes[0].score).toBeLessThan(7); expect(read('social network for everyone').axes[0].score).toBe(3) })
})
it("other people's birthdays do not come back as Maya", () => expect(recipeFor('birthday invite for my son Leo, bowling on Sunday').id).toBe('custom'))
it('no em dashes in anything it says', () => expect(JSON.stringify(DEMOS.map((d) => [d.report(''), d.plan(true, ''), d.plan(false, ''), d.done, d.roadmap]))).not.toMatch(/[—–]/))

describe('the argument', () => {
  const r = DEMOS[2].report('')
  it('moves for evidence, not for hope', () => { const good = weigh(r.challenges[0].hints[0], []), bad = weigh(r.challenges[0].hints[1], []); expect(good.points).toBeGreaterThan(3); expect(bad.points).toBeLessThanOrEqual(0); expect(rating(move(r, 'who', good.points, good.why))).toBe(rating(r) + good.points) })
  it('ignores repeating yourself', () => expect(weigh('My 4 clients asked', ['my 4 clients asked']).points).toBe(0))
  it('every strong hint beats every weak one', () => { for (const d of DEMOS) for (const c of d.report('').challenges) expect(weigh(c.hints[0], []).points, c.hints[0]).toBeGreaterThan(weigh(c.hints[1], []).points) })
})

describe('plain English edits', () => {
  const site = make(DEMOS[3], true, new Set(['hero', 'work', 'cases', 'about', 'contact']))
  const say = (text: string, o: Partial<Asked> = {}): Read => interpretAll(text, { project: { ...newProject('x', 'rose', 'bud', 'richard'), site } as Project, text, mode: 'build', selected: null, page: 'home', snap: null, issues: [], ...o })
  const after = (r: Read) => { if (r.do !== 'ops') throw new Error(`${r.do}: ${r.say}`); return applyOps(site, r.ops, { by: 'ai', scope: 'build' }).site }
  it('changes the headline', () => { expect(parseFloat(after(say('make the headline bigger')).nodes['hero-title'].style.fontSize!)).toBeGreaterThan(40); expect(after(say('change the headline to "Hello there"')).nodes['hero-title'].text).toBe('Hello there') })
  it('works on what you clicked', () => { expect(after(say('make this red', { selected: 'time-short' })).nodes['time-short'].style.background).toBe('#c62828'); expect(after(say('delete it', { selected: 'hero-switch' })).nodes['hero-switch']).toBeUndefined() })
  it('takes everything to mean everything', () => { const r = say('make everything bigger'); expect(r.do === 'ops' && r.ops.length).toBeGreaterThan(5); expect(say('delete everything').do).toBe('say'); expect(say('make everything blue')).toMatchObject({ do: 'ops', ops: [{ op: 'theme' }] }) })
  it('pushes back on a second copy of a section', () => { const one = say('add a pricing section'); if (one.do !== 'ops') throw new Error('no'); const next = { ...newProject('x', 'rose', 'bud', 'richard'), site: applyOps(site, one.ops, { by: 'ai', scope: 'build' }).site } as Project; expect(say('add pricing', { project: next }).do).toBe('say'); expect(say('add another pricing section', { project: next }).do).toBe('ops') })
  it('asks when it is not sure', () => expect(say('make the button blue').do).toBe('which'))
  it('does several things in one go', () => { const s = after(say('make the headline smaller and center it, then hide the footer')); expect(s.nodes['hero-title'].style.textAlign).toBe('center'); expect(s.nodes['site-footer'].hidden).toBe(true) })
  it('adds working parts', () => { for (const x of ['add an FAQ', 'add a testimonials section', 'add pricing', 'add a gallery', 'add a contact form', 'add a page called Prices']) expect(brokenLogic(after(say(x))), x).toEqual([]) })
  it('connects a button to a page', () => expect(after(say('make this go to About', { selected: 'time-short' })).nodes['time-short'].action).toEqual([{ do: 'navigate', page: 'about' }]))
  it('admits what it cannot do', () => { for (const x of ['write me a poem', 'integrate stripe', 'asdf', '']) expect(say(x).do, x).toBe('say') })
  it('survives strange input', () => { for (const x of ['{{', 'make "{{x" bigger', '<script>', 'add a page called constructor', 'change the headline to "{{ bad( }}"', '💥'.repeat(500)]) { const r = say(x); if (r.do === 'ops') try { after(r) } catch (e) { expect((e as Error).name).toBe('Error') } } })
})
it('says "your" back, never "my"', () => {
  const r = read('A website for my dog grooming business in Leeds where people can book a wash'); expect(r.title).toBe('Dog grooming business'); expect(r.promise.mine).toBe('Dog grooming business, done properly.')
  expect(JSON.stringify([r.verdict, r.axes, r.challenges])).not.toMatch(/\b(my|our) dog/); expect(JSON.stringify(r)).toContain('your dog grooming business')
})
it('knows a person from a business and from a thing', () => {
  expect(owned('an app for my mom to remember her pills')).toBeNull(); expect(people('an app for my mom to remember her pills')).toEqual({ who: 'your mom', gets: 'can remember her pills' })
  expect(people('a marketplace for vintage cameras')).toBeNull(); expect(owned('birthday invite for my son Leo, bowling on Sunday')).toMatch(/^my son/)
})

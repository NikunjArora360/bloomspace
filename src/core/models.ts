/** Bloomspace modes. Names are ours, the models underneath are Claude. */
export const MODELS = {
  iris: { name: 'Iris', runs: 'claude-haiku-5-5', hint: 'Quick edits and one-page sites. Fewest credits.', edit: 1, build: 2 },
  rose: { name: 'Rose', runs: 'claude-sonnet-5-6', hint: 'Everyday building.', edit: 5, build: 33 },
  lotus: { name: 'Lotus', runs: 'claude-opus-5-6', hint: 'Our best design. Uses more credits.', edit: 9, build: 65 },
  moonflower: { name: 'Moonflower', runs: 'claude-fable-5-2', hint: 'The biggest, hardest work. Uses the most credits.', edit: 17, build: 118 },
} as const
export type ModelId = keyof typeof MODELS
export const MODEL_IDS = Object.keys(MODELS) as ModelId[]

export const EFFORTS = {
  sprout: { name: 'Sprout', hint: 'Fast. No design review.', times: 0.7, review: 'none' },
  bud: { name: 'Bud', hint: 'Balanced. Points out design problems.', times: 1, review: 'report' },
  bloom: { name: 'Bloom', hint: 'Careful. Fixes design problems it finds.', times: 1.6, review: 'fix' },
  midnight: { name: 'Midnight Bloom', hint: 'Checks and fixes every page before it stops.', times: 3, review: 'fix-all' },
} as const
export type EffortId = keyof typeof EFFORTS
export const EFFORT_IDS = Object.keys(EFFORTS) as EffortId[]

export const IDEA_CREDITS = 8
export const TEST_CREDITS = 5
export const price = (kind: 'edit' | 'build', m: ModelId, e: EffortId) => Math.max(1, Math.ceil(MODELS[m][kind] * EFFORTS[e].times))

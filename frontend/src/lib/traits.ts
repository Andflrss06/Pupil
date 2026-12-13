export type CategoryId = 'age' | 'interest' | 'accessibility' | 'personality'

export interface TraitCategory {
  id: CategoryId
  /** i18n key for the branch name written on the poster. */
  labelKey: string
  min: number
  max: number
}

export interface Trait {
  id: string
  category: CategoryId
  labelKey: string
  /** Trait ids that cannot be chosen at the same time as this one. */
  conflicts: string[]
}

/** The whole builder lives in this list. Order here is the order on the poster. */
export const CATEGORIES: TraitCategory[] = [
  { id: 'age', labelKey: 'branch.age', min: 1, max: 1 },
  { id: 'interest', labelKey: 'branch.interest', min: 0, max: 2 },
  { id: 'accessibility', labelKey: 'branch.accessibility', min: 0, max: 2 },
  { id: 'personality', labelKey: 'branch.personality', min: 0, max: 1 },
]

export const TRAITS: Trait[] = [
  // Who is listening — exactly one.
  { id: 'age_child10', category: 'age', labelKey: 'trait.age_child10', conflicts: [] },
  { id: 'age_teen15', category: 'age', labelKey: 'trait.age_teen15', conflicts: [] },
  { id: 'age_adult_novice', category: 'age', labelKey: 'trait.age_adult_novice', conflicts: [] },
  {
    id: 'age_skeptical_expert',
    category: 'age',
    labelKey: 'trait.age_skeptical_expert',
    conflicts: ['pers_curious', 'pers_shy', 'pers_skeptical'],
  },

  // What they care about — up to two.
  { id: 'interest_football', category: 'interest', labelKey: 'trait.interest_football', conflicts: [] },
  { id: 'interest_videogames', category: 'interest', labelKey: 'trait.interest_videogames', conflicts: [] },
  { id: 'interest_cooking', category: 'interest', labelKey: 'trait.interest_cooking', conflicts: [] },
  { id: 'interest_music', category: 'interest', labelKey: 'trait.interest_music', conflicts: [] },
  { id: 'interest_series', category: 'interest', labelKey: 'trait.interest_series', conflicts: [] },

  // What makes it hard — up to two.
  { id: 'a11y_short_sentences', category: 'accessibility', labelKey: 'trait.a11y_short_sentences', conflicts: [] },
  { id: 'a11y_distracted_easily', category: 'accessibility', labelKey: 'trait.a11y_distracted_easily', conflicts: [] },
  { id: 'a11y_dyslexia_friendly', category: 'accessibility', labelKey: 'trait.a11y_dyslexia_friendly', conflicts: [] },
  { id: 'a11y_second_language', category: 'accessibility', labelKey: 'trait.a11y_second_language', conflicts: [] },

  // Temperament — pick one.
  { id: 'pers_curious', category: 'personality', labelKey: 'trait.pers_curious', conflicts: ['age_skeptical_expert'] },
  { id: 'pers_skeptical', category: 'personality', labelKey: 'trait.pers_skeptical', conflicts: ['age_skeptical_expert'] },
  { id: 'pers_impatient', category: 'personality', labelKey: 'trait.pers_impatient', conflicts: [] },
  { id: 'pers_shy', category: 'personality', labelKey: 'trait.pers_shy', conflicts: ['age_skeptical_expert'] },
]

export const MAX_TRAITS = 5

export type BlockReason =
  | { kind: 'conflict'; withTraitId: string }
  | { kind: 'category' }
  | { kind: 'total' }

export const TRAITS_BY_ID = new Map(TRAITS.map((trait) => [trait.id, trait]))

export function traitsIn(category: CategoryId): Trait[] {
  return TRAITS.filter((trait) => trait.category === category)
}

/** Why a leaf cannot be ticked right now, or null when it can. */
export function blockReason(trait: Trait, selected: readonly string[]): BlockReason | null {
  if (selected.includes(trait.id)) return null

  const clash = trait.conflicts.find((id) => selected.includes(id))
  if (clash) return { kind: 'conflict', withTraitId: clash }

  const category = CATEGORIES.find((c) => c.id === trait.category)!
  const inCategory = selected.filter((id) => TRAITS_BY_ID.get(id)?.category === trait.category)

  // A branch that takes exactly one swaps its choice instead of blocking it.
  if (category.max > 1 && inCategory.length >= category.max) return { kind: 'category' }

  if (selected.length >= MAX_TRAITS) return { kind: 'total' }

  return null
}

/** Age is the one required branch; the rest may stay empty. */
export function isComplete(selected: readonly string[]): boolean {
  const age = CATEGORIES.find((c) => c.id === 'age')!
  const inAge = selected.filter((id) => TRAITS_BY_ID.get(id)?.category === 'age')
  return inAge.length >= age.min
}

/** Keeps a pre-filled selection honest: anything that would be blocked is dropped. */
export function sanitiseSelection(ids: readonly string[]): string[] {
  const kept: string[] = []

  for (const id of ids) {
    const trait = TRAITS_BY_ID.get(id)
    if (!trait || kept.includes(trait.id)) continue
    if (blockReason(trait, kept) !== null) continue

    const category = CATEGORIES.find((c) => c.id === trait.category)!
    if (category.max === 1) {
      const replaced = kept.filter((keptId) => TRAITS_BY_ID.get(keptId)?.category !== category.id)
      kept.splice(0, kept.length, ...replaced, trait.id)
    } else {
      kept.push(trait.id)
    }
  }

  return kept
}

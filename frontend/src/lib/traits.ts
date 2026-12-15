import type { TraitCategoryDto, TraitOptionDto } from '../api/client'

export type CategoryId = 'age_level' | 'interest' | 'accessibility' | 'personality'

export interface TraitMeta {
  id: string
  category: CategoryId
  labelKey: string
}

// NOTE FOR NATIVE HINDI REVIEWER:
// All Hindi trait labels and UI strings in src/i18n/locales/hi.json (including the 10 age_level,
// 24 interest, a11y_needs_examples, and builder.seeMore / builder.seeFewer strings) were written
// in natural Devanagari Hindi and should be reviewed by a native speaker.

/**
 * Local label-key metadata used by buildProfileSentence() on Chat/Result/NewSession.
 * Selection bounds, `featured` flags, and `conflicts` come from GET /api/traits.
 * Includes legacy `a11y_second_language` so old sessions render without crashing.
 */
export const TRAIT_META: readonly TraitMeta[] = [
  // age_level
  { id: 'age_child10', category: 'age_level', labelKey: 'trait.age_child10' },
  { id: 'age_teen15', category: 'age_level', labelKey: 'trait.age_teen15' },
  { id: 'age_adult_novice', category: 'age_level', labelKey: 'trait.age_adult_novice' },
  { id: 'age_child6', category: 'age_level', labelKey: 'trait.age_child6' },
  { id: 'age_classmate', category: 'age_level', labelKey: 'trait.age_classmate' },
  { id: 'age_grandparent', category: 'age_level', labelKey: 'trait.age_grandparent' },
  { id: 'age_busy_pro', category: 'age_level', labelKey: 'trait.age_busy_pro' },
  { id: 'age_journalist', category: 'age_level', labelKey: 'trait.age_journalist' },
  { id: 'age_university_other_major', category: 'age_level', labelKey: 'trait.age_university_other_major' },
  { id: 'age_skeptical_expert', category: 'age_level', labelKey: 'trait.age_skeptical_expert' },

  // interest
  { id: 'interest_football', category: 'interest', labelKey: 'trait.interest_football' },
  { id: 'interest_videogames', category: 'interest', labelKey: 'trait.interest_videogames' },
  { id: 'interest_music', category: 'interest', labelKey: 'trait.interest_music' },
  { id: 'interest_cooking', category: 'interest', labelKey: 'trait.interest_cooking' },
  { id: 'interest_series', category: 'interest', labelKey: 'trait.interest_series' },
  { id: 'interest_basketball', category: 'interest', labelKey: 'trait.interest_basketball' },
  { id: 'interest_anime', category: 'interest', labelKey: 'trait.interest_anime' },
  { id: 'interest_movies', category: 'interest', labelKey: 'trait.interest_movies' },
  { id: 'interest_travel', category: 'interest', labelKey: 'trait.interest_travel' },
  { id: 'interest_fashion', category: 'interest', labelKey: 'trait.interest_fashion' },
  { id: 'interest_photography', category: 'interest', labelKey: 'trait.interest_photography' },
  { id: 'interest_drawing', category: 'interest', labelKey: 'trait.interest_drawing' },
  { id: 'interest_animals', category: 'interest', labelKey: 'trait.interest_animals' },
  { id: 'interest_cars', category: 'interest', labelKey: 'trait.interest_cars' },
  { id: 'interest_space', category: 'interest', labelKey: 'trait.interest_space' },
  { id: 'interest_fitness', category: 'interest', labelKey: 'trait.interest_fitness' },
  { id: 'interest_books', category: 'interest', labelKey: 'trait.interest_books' },
  { id: 'interest_board_games', category: 'interest', labelKey: 'trait.interest_board_games' },
  { id: 'interest_skateboarding', category: 'interest', labelKey: 'trait.interest_skateboarding' },
  { id: 'interest_outdoors', category: 'interest', labelKey: 'trait.interest_outdoors' },
  { id: 'interest_gadgets', category: 'interest', labelKey: 'trait.interest_gadgets' },
  { id: 'interest_dance', category: 'interest', labelKey: 'trait.interest_dance' },
  { id: 'interest_money_business', category: 'interest', labelKey: 'trait.interest_money_business' },
  { id: 'interest_social_media', category: 'interest', labelKey: 'trait.interest_social_media' },

  // accessibility (plus legacy a11y_second_language for old sessions)
  { id: 'a11y_short_sentences', category: 'accessibility', labelKey: 'trait.a11y_short_sentences' },
  { id: 'a11y_distracted_easily', category: 'accessibility', labelKey: 'trait.a11y_distracted_easily' },
  { id: 'a11y_dyslexia_friendly', category: 'accessibility', labelKey: 'trait.a11y_dyslexia_friendly' },
  { id: 'a11y_needs_examples', category: 'accessibility', labelKey: 'trait.a11y_needs_examples' },
  { id: 'a11y_second_language', category: 'accessibility', labelKey: 'trait.a11y_second_language' },

  // personality
  { id: 'pers_curious', category: 'personality', labelKey: 'trait.pers_curious' },
  { id: 'pers_skeptical', category: 'personality', labelKey: 'trait.pers_skeptical' },
  { id: 'pers_impatient', category: 'personality', labelKey: 'trait.pers_impatient' },
  { id: 'pers_shy', category: 'personality', labelKey: 'trait.pers_shy' },
]

export const TRAITS_BY_ID = new Map(TRAIT_META.map((trait) => [trait.id, trait]))

export type BlockReason =
  | { kind: 'conflict'; withTraitId: string }
  | { kind: 'category' }
  | { kind: 'total' }

/** Why a leaf cannot be ticked right now, using API-provided conflicts and bounds. */
export function blockReason(
  option: TraitOptionDto,
  category: TraitCategoryDto,
  selected: readonly string[],
  maxTotal: number,
): BlockReason | null {
  if (selected.includes(option.id)) return null

  const clash = option.conflicts.find((id) => selected.includes(id))
  if (clash) return { kind: 'conflict', withTraitId: clash }

  const categoryOptionIds = new Set(category.options.map((o) => o.id))
  const inCategory = selected.filter((id) => categoryOptionIds.has(id))

  // A branch that takes exactly one swaps its choice instead of blocking it.
  if (category.max > 1 && inCategory.length >= category.max) return { kind: 'category' }

  if (selected.length >= maxTotal) return { kind: 'total' }

  return null
}

/** Age is the one required branch; the rest may stay empty. */
export function isComplete(
  selected: readonly string[],
  categories: readonly TraitCategoryDto[],
): boolean {
  const ageCat = categories.find((c) => c.id === 'age_level')
  if (!ageCat) return false
  const ageIds = new Set(ageCat.options.map((o) => o.id))
  return selected.filter((id) => ageIds.has(id)).length >= ageCat.min
}

/** Keeps a pre-filled selection honest against the live API catalog. */
export function sanitiseSelection(
  ids: readonly string[],
  categories: readonly TraitCategoryDto[],
  maxTotal: number,
): string[] {
  const kept: string[] = []
  const optionLookup = new Map<string, { option: TraitOptionDto; category: TraitCategoryDto }>()
  for (const cat of categories) {
    for (const opt of cat.options) {
      optionLookup.set(opt.id, { option: opt, category: cat })
    }
  }

  for (const id of ids) {
    const entry = optionLookup.get(id)
    if (!entry || kept.includes(id)) continue
    if (blockReason(entry.option, entry.category, kept, maxTotal) !== null) continue

    if (entry.category.max === 1) {
      const catIds = new Set(entry.category.options.map((o) => o.id))
      const replaced = kept.filter((keptId) => !catIds.has(keptId))
      kept.splice(0, kept.length, ...replaced, id)
    } else {
      kept.push(id)
    }
  }

  return kept
}

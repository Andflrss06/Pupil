import { TRAITS_BY_ID, type CategoryId } from './traits'

type Translate = (key: string, options?: Record<string, unknown>) => string

export interface ProfileSentence {
  text: string
  /** The exact phrases the sentence echoes from the poster, ready to be marked. */
  marks: string[]
}

/** The order the clauses appear in the sentence, after the listener. */
const CLAUSE_ORDER: CategoryId[] = ['interest', 'accessibility', 'personality']

function list(items: string[], locale: string): string {
  try {
    return new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(items)
  } catch {
    return items.join(', ')
  }
}

function capitalise(sentence: string): string {
  return sentence.replace(/^[a-z]/, (first) => first.toUpperCase())
}

/** The part of a trait word a highlighter would actually cover: skip the article. */
function markable(label: string): string {
  return label.replace(/^(?:a|an|the|un|una|unos|unas|el|la|los|las)\s+/i, '')
}

/** True when the phrase stands on its own, not inside a longer word. */
function standsAlone(text: string, phrase: string): boolean {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(escaped, 'giu')
  for (const match of text.matchAll(pattern)) {
    const before = text.slice(0, match.index).slice(-1)
    const after = text.slice(match.index + match[0].length).slice(0, 1)
    const attached = (character: string) => /[\p{L}\p{M}\p{N}]/u.test(character)
    if (!attached(before) && !attached(after)) return true
  }
  return false
}

/**
 * Writes the student back to you in one sentence, e.g.
 * "A 10-year-old who loves football and needs short sentences."
 * Returns null until a listener has been chosen.
 */
export function buildProfileSentence(
  selected: readonly string[],
  t: Translate,
  locale: string,
): ProfileSentence | null {
  const chosen = selected.map((id) => TRAITS_BY_ID.get(id)).filter(Boolean)
  const age = chosen.find((trait) => trait!.category === 'age_level')
  if (!age) return null

  const parts: string[] = [t(age.labelKey)]
  const candidates: string[] = [markable(t(age.labelKey))]
  let isFirstClause = true

  for (const category of CLAUSE_ORDER) {
    const items = chosen
      .filter((trait) => trait!.category === category)
      .map((trait) => {
        const label = t(trait!.labelKey)
        // Accessibility traits read as predicates ("needs short sentences"),
        // so they carry their own sentence wording. Mark the short trait word
        // when the predicate contains it whole, otherwise mark the predicate.
        if (category !== 'accessibility') {
          return { phrase: label, marks: [markable(label), label] }
        }
        const clause = t(`clause.${trait!.id}`)
        return { phrase: clause, marks: [markable(label), clause] }
      })
    if (items.length === 0) continue

    for (const item of items) candidates.push(...item.marks)

    const position = isFirstClause ? 'first' : 'more'
    parts.push(
      t(`profile.${category}.${position}`, {
        items: list(
          items.map((item) => item.phrase),
          locale,
        ),
      }),
    )
    isFirstClause = false
  }

  const text = `${capitalise(parts.join(' '))}${t('punctuation.fullStop')}`

  // Keep the shortest phrase that appears whole, in sentence order.
  const marks: string[] = []
  for (const candidate of candidates) {
    if (!standsAlone(text, candidate)) continue
    const covered = marks.some((mark) => {
      const chosen = mark.toLowerCase()
      const next = candidate.toLowerCase()
      return chosen.includes(next) || next.includes(chosen)
    })
    if (!covered) marks.push(candidate)
  }

  return { text, marks }
}

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TraitCategoryDto, TraitOptionDto } from '../api/client'
import { blockReason } from '../lib/traits'

interface TraitBranchProps {
  category: TraitCategoryDto
  selected: readonly string[]
  maxTotal: number
  notice: string | null
  onToggle: (option: TraitOptionDto, category: TraitCategoryDto) => void
}

/**
 * One branch of the poster: a labelled node on the spine and its trait leaves.
 * Shows featured options by default (plus any selected non-featured option)
 * and expands inline via "See more (N)" / "See fewer".
 */
export default function TraitBranch({
  category,
  selected,
  maxTotal,
  notice,
  onToggle,
}: TraitBranchProps) {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState(false)

  const headingId = `branch-${category.id}`
  const listId = `branch-list-${category.id}`
  const limitKey = category.max === 1 ? 'limit.one' : 'limit.two'

  const hasNonFeatured = category.options.some((opt) => !opt.featured)
  const visibleOptions = expanded
    ? category.options
    : category.options.filter((opt) => opt.featured || selected.includes(opt.id))
  const hiddenCount = category.options.length - visibleOptions.length
  const showExpander = hasNonFeatured && (expanded || hiddenCount > 0)

  return (
    <section className="relative pl-[44px]" aria-labelledby={headingId}>
      <div className="flex items-baseline justify-between gap-3">
        <h2
          id={headingId}
          className="relative text-[9.5px] font-bold uppercase tracking-[0.17em] text-ink sm:text-[10px]"
        >
          <span
            aria-hidden="true"
            className="absolute -left-[27px] top-[4px] h-2.5 w-2.5 rounded-full bg-spine ring-[3px] ring-paper"
          />
          {category.label}
        </h2>
        <span className="tnum shrink-0 text-[10px] font-semibold tracking-[0.02em] text-[color:var(--ink-muted)]">
          {t(limitKey)}
        </span>
      </div>

      <ul id={listId} className="mt-1 flex flex-wrap gap-x-1 gap-y-0.5">
        {visibleOptions.map((option) => {
          const chosen = selected.includes(option.id)
          const blocked = !chosen && blockReason(option, category, selected, maxTotal) !== null

          return (
            <li key={option.id} className="max-w-full">
              <button
                type="button"
                aria-pressed={chosen}
                aria-disabled={blocked || undefined}
                onClick={() => onToggle(option, category)}
                className="poster-leaf"
              >
                <span className="leaf-mark" aria-hidden="true" />
                <span className="leaf-text">{option.label}</span>
              </button>
            </li>
          )
        })}
      </ul>

      {showExpander && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setExpanded((prev) => !prev)}
          className="mt-0.5 inline-flex min-h-[44px] items-center px-1 text-[12px] font-semibold text-[color:var(--ink-muted)] underline decoration-1 underline-offset-4 hover:text-ink"
        >
          {expanded
            ? t('builder.seeFewer')
            : t('builder.seeMore', { count: hiddenCount })}
        </button>
      )}

      <p
        aria-live="polite"
        className="font-serif text-[12.5px] italic leading-snug text-[color:var(--alert)] [&:not(:empty)]:pt-1.5"
      >
        {notice}
      </p>
    </section>
  )
}

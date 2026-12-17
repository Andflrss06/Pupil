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
  const hintId = `branch-hint-${category.id}`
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
        <div className="group relative flex min-w-0 items-center gap-1.5">
          <h2
            id={headingId}
            className="relative text-[15px] font-semibold leading-snug text-ink"
          >
            <span
              aria-hidden="true"
              className="absolute -left-[27px] top-[5px] h-2.5 w-2.5 rounded-full bg-spine ring-[3px] ring-paper"
            />
            {category.label}
          </h2>
          <button
            type="button"
            aria-label={t('builder.hintLabel', { category: category.label })}
            aria-describedby={hintId}
            className="relative inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-serif text-[11px] font-bold leading-none text-[color:var(--ink-muted)] transition-colors after:absolute after:left-1/2 after:top-1/2 after:h-11 after:w-11 after:-translate-x-1/2 after:-translate-y-1/2 after:content-[''] hover:text-ink focus-visible:text-ink group-focus-within:text-ink"
          >
            <span
              aria-hidden="true"
              className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[color:var(--rule)] transition-colors group-hover:border-ink group-focus-within:border-ink"
            >
              ?
            </span>
          </button>
          <span
            id={hintId}
            role="tooltip"
            className="pointer-events-none absolute left-0 top-full z-20 mt-1.5 w-64 max-w-[calc(100vw-6.5rem)] border border-[color:var(--rule)] bg-[color:var(--paper-raised)] px-3 py-2 text-[12px] font-normal normal-case leading-snug tracking-normal text-[color:var(--ink-muted)] opacity-0 shadow-[0_2px_8px_var(--shadow-slip)] transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
          >
            {t(`builder.hints.${category.id}`)}
          </span>
        </div>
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

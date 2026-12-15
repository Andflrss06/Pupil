import { useTranslation } from 'react-i18next'
import { blockReason, traitsIn, type Trait, type TraitCategory } from '../lib/traits'

interface TraitBranchProps {
  category: TraitCategory
  selected: readonly string[]
  notice: string | null
  onToggle: (trait: Trait) => void
}

/**
 * One branch of the poster: a labelled node on the spine and its trait leaves.
 * Unavailable leaves stay focusable so the reason can be read, not guessed.
 */
export default function TraitBranch({ category, selected, notice, onToggle }: TraitBranchProps) {
  const { t } = useTranslation()
  const headingId = `branch-${category.id}`
  const limitKey = category.max === 1 ? 'limit.one' : 'limit.two'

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
          {t(category.labelKey)}
        </h2>
        <span className="tnum text-[10px] font-semibold tracking-[0.02em] text-[color:var(--ink-muted)]">
          {t(limitKey)}
        </span>
      </div>

      <ul className="mt-1 flex flex-nowrap gap-x-0.5 overflow-x-auto sm:gap-x-1">
        {traitsIn(category.id).map((trait) => {
          const chosen = selected.includes(trait.id)
          const blocked = !chosen && blockReason(trait, selected) !== null

          return (
            <li key={trait.id} className="shrink-0">
              <button
                type="button"
                aria-pressed={chosen}
                aria-disabled={blocked || undefined}
                onClick={() => onToggle(trait)}
                className="poster-leaf"
              >
                <span className="leaf-mark" aria-hidden="true" />
                <span className="leaf-text">{t(trait.labelKey)}</span>
              </button>
            </li>
          )
        })}
      </ul>

      <p
        aria-live="polite"
        className="font-serif text-[12.5px] italic leading-snug text-[color:var(--alert)] [&:not(:empty)]:pt-1.5"
      >
        {notice}
      </p>
    </section>
  )
}

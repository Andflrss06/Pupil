import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { ProfileSentence } from '../lib/profile'

interface ProfileSlipProps {
  sentence: ProfileSentence | null
  count: number
}

function escapePattern(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Wraps each echoed trait phrase in the sentence with the highlighter swipe. */
function markSentence({ text, marks }: ProfileSentence): ReactNode[] {
  if (marks.length === 0) return [text]

  const pattern = [...marks]
    .sort((a, b) => b.length - a.length)
    .map(escapePattern)
    .join('|')
  const marked = new Set(marks.map((mark) => mark.toLowerCase()))

  return text.split(new RegExp(`(${pattern})`, 'gi')).map((part, index) =>
    marked.has(part.toLowerCase()) ? (
      <mark key={index} className="sentence-mark">
        {part}
      </mark>
    ) : (
      <span key={index}>{part}</span>
    ),
  )
}

/** The taped slip at the foot of the poster: the student, written back to you. */
export default function ProfileSlip({ sentence, count }: ProfileSlipProps) {
  const { t } = useTranslation()

  return (
    <div className="slip">
      <span aria-hidden="true" className="slip-tape" />

      <div className="flex items-baseline justify-between gap-3 border-b border-[color:var(--rule)] pb-1">
        <span className="text-[9.5px] font-bold uppercase tracking-[0.17em] text-spine">
          {t('new.sayBack')}
        </span>
        <span className="tnum text-[10px] font-semibold text-[color:var(--ink-muted)]">
          {t('new.traitsUsed', { count })}
        </span>
      </div>

      {sentence ? (
        <p className="mt-2 font-serif text-[16.5px] leading-[1.5] text-ink sm:text-[17.5px]">
          {markSentence(sentence)}
        </p>
      ) : (
        <div className="mt-2">
          <p className="font-serif text-[16.5px] leading-snug text-[color:var(--ink-muted)]">
            {t('new.profileEmpty')}
          </p>
          <p className="mt-0.5 text-[12px] leading-snug text-[color:var(--ink-faint)]">
            {t('new.profileEmptyHint')}
          </p>
        </div>
      )}
    </div>
  )
}

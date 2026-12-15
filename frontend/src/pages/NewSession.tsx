import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { createSession, getErrorTranslationKey, type SessionLanguage } from '../api/client'
import LanguageSwitcher from '../components/LanguageSwitcher'
import ProfileSlip from '../components/ProfileSlip'
import ThemeToggle from '../components/ThemeToggle'
import TraitBranch from '../components/TraitBranch'
import { buildProfileSentence } from '../lib/profile'
import {
  CATEGORIES,
  TRAITS_BY_ID,
  blockReason,
  isComplete,
  sanitiseSelection,
  type BlockReason,
  type CategoryId,
  type Trait,
} from '../lib/traits'

type Notice = { branch: CategoryId; text: string }

export default function NewSession() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  // A retry arrives with the previous topic and traits in the URL.
  const [topic, setTopic] = useState(() => searchParams.get('topic') ?? '')
  const [selected, setSelected] = useState<string[]>(() => {
    const raw = searchParams.get('traits')
    return raw ? sanitiseSelection(raw.split(',')) : []
  })
  const [notice, setNotice] = useState<Notice | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const titleRef = useRef<HTMLTextAreaElement>(null)

  // The title is a poster headline: it wraps and grows instead of scrolling.
  useEffect(() => {
    const title = titleRef.current
    if (!title) return
    title.style.height = 'auto'
    title.style.height = `${title.scrollHeight}px`
  }, [topic])

  const locale = i18n.resolvedLanguage ?? 'en'
  const sentence = useMemo(
    () => buildProfileSentence(selected, t, locale),
    [selected, t, locale],
  )
  const ready = isComplete(selected) && topic.trim().length >= 2

  function explain(reason: BlockReason): string {
    if (reason.kind === 'conflict') {
      const other = TRAITS_BY_ID.get(reason.withTraitId)
      return t('reason.conflict', { name: other ? t(other.labelKey) : '' })
    }
    return reason.kind === 'category' ? t('reason.category') : t('reason.total')
  }

  function toggle(trait: Trait) {
    if (selected.includes(trait.id)) {
      setSelected((current) => current.filter((id) => id !== trait.id))
      setNotice(null)
      return
    }

    const reason = blockReason(trait, selected)
    if (reason) {
      setNotice({ branch: trait.category, text: explain(reason) })
      return
    }

    const category = CATEGORIES.find((entry) => entry.id === trait.category)!
    setSelected((current) =>
      category.max === 1
        ? [
            ...current.filter((id) => TRAITS_BY_ID.get(id)?.category !== category.id),
            trait.id,
          ]
        : [...current, trait.id],
    )
    setNotice(null)
  }

  async function start() {
    if (!ready || submitting) return
    setSubmitting(true)
    setSubmitError(null)
    const language: SessionLanguage =
      locale === 'es' || locale === 'hi' ? locale : 'en'
    try {
      const session = await createSession({
        topic_title: topic.trim(),
        source_text: null,
        language,
        trait_ids: selected,
      })
      navigate(`/chat/${session.id}`)
    } catch (error) {
      setSubmitError(t(getErrorTranslationKey(error)))
      setSubmitting(false)
    }
  }

  return (
    <main className="paper-grain min-h-dvh bg-paper">
      <div className="relative mx-auto flex min-h-dvh w-full max-w-sheet flex-col px-5 sm:border-x sm:border-[color:var(--rule-soft)] sm:px-8">
        <span
          aria-hidden="true"
          className="absolute left-1/2 top-0 h-[18px] w-24 -translate-x-1/2 -rotate-[1.6deg] bg-[color:var(--tape)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
        />

        <header className="pt-3">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <ThemeToggle />
            <LanguageSwitcher />
          </div>

          <div className="mt-1">
            <label htmlFor="topic" className="sr-only">
              {t('new.topicLabel')}
            </label>
            <textarea
              id="topic"
              name="topic"
              rows={1}
              autoComplete="off"
              maxLength={120}
              ref={titleRef}
              value={topic}
              onChange={(event) => setTopic(event.target.value.replace(/\s*\n\s*/g, ' '))}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                  event.preventDefault()
                }
              }}
              placeholder={t('new.topicPlaceholder')}
              aria-describedby="topic-hint"
              className="topic-input"
            />
            <span id="topic-hint" className="sr-only">
              {t('new.topicHint')}
            </span>
            <div aria-hidden="true" className="title-rule" />
            <p className="mt-2.5 font-serif text-[12.5px] italic leading-snug text-[color:var(--ink-muted)]">
              {t('new.builderPrompt')}
            </p>
          </div>
        </header>

        <div className="relative mt-4">
          <span
            aria-hidden="true"
            className="spine-line absolute bottom-0 left-[21px] top-2 w-[2px] rounded-full bg-spine sm:left-[21px]"
          />
          <div className="space-y-4">
            {CATEGORIES.map((category) => (
              <TraitBranch
                key={category.id}
                category={category}
                selected={selected}
                notice={notice?.branch === category.id ? notice.text : null}
                onToggle={toggle}
              />
            ))}
          </div>
        </div>

        <div className="sticky bottom-0 mt-auto pb-[env(safe-area-inset-bottom)] pt-6">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -top-1 bottom-0 bg-gradient-to-t from-paper via-[color:var(--paper-fade)] to-[color:var(--paper-clear)]"
          />
          <div className="relative">
            <ProfileSlip sentence={sentence} count={selected.length} />

            <button
              type="button"
              onClick={start}
              disabled={!ready || submitting}
              className="start-button mt-3.5"
            >
              <span>{submitting ? t('new.starting') : t('new.start')}</span>
              <svg
                aria-hidden="true"
                width="22"
                height="12"
                viewBox="0 0 22 12"
                fill="none"
                className="shrink-0"
              >
                <path
                  d="M1 6h18.5M15 1.5 20 6l-5 4.5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            <p
              aria-live="polite"
              className={`mt-2 min-h-[1.1rem] text-center text-[11.5px] leading-tight ${
                submitError ? 'text-[color:var(--alert)]' : 'text-[color:var(--ink-muted)]'
              }`}
            >
              {submitError ?? (ready ? '' : t('new.startHint'))}
            </p>
          </div>
        </div>
      </div>
    </main>
  )
}

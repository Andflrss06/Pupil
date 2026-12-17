import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  createSession,
  getErrorTranslationKey,
  getTraits,
  type SessionLanguage,
  type TraitCategoryDto,
  type TraitOptionDto,
  type TraitsResponseDto,
} from '../api/client'
import LanguageSwitcher from '../components/LanguageSwitcher'
import MaterialUploader, { type UploadedMaterialItem } from '../components/MaterialUploader'
import ProfileSlip from '../components/ProfileSlip'
import ThemeToggle from '../components/ThemeToggle'
import TraitBranch from '../components/TraitBranch'
import { buildProfileSentence } from '../lib/profile'
import {
  blockReason,
  isComplete,
  sanitiseSelection,
  type BlockReason,
  type CategoryId,
} from '../lib/traits'

type Notice = { branch: CategoryId; text: string }

export default function NewSession() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const locale = i18n.resolvedLanguage ?? 'en'
  const language: SessionLanguage = locale === 'es' || locale === 'hi' ? locale : 'en'

  // A retry arrives with the previous topic and optional traits in the URL.
  const [topic, setTopic] = useState(() => searchParams.get('topic') ?? '')
  const [selected, setSelected] = useState<string[]>(() => {
    const raw = searchParams.get('traits')
    return raw ? raw.split(',').filter(Boolean) : []
  })
  const [traitsData, setTraitsData] = useState<TraitsResponseDto | null>(null)
  const [traitsLoading, setTraitsLoading] = useState(true)
  const [traitsErrorKey, setTraitsErrorKey] = useState<string | null>(null)

  const [materials, setMaterials] = useState<UploadedMaterialItem[]>([])
  const [notice, setNotice] = useState<Notice | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const titleRef = useRef<HTMLTextAreaElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)

  const handleCardPointerMove = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    const card = cardRef.current
    if (!card) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const rect = card.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width - 0.5
    const y = (event.clientY - rect.top) / rect.height - 0.5
    // Shadow falls away from the cursor, like a light hovering above the card.
    const shiftX = -x * 18
    const shiftY = -y * 18 + 8
    card.style.boxShadow = `${shiftX.toFixed(1)}px ${shiftY.toFixed(1)}px 10px -2px var(--shadow-sheet-near), ${(shiftX * 1.6).toFixed(1)}px ${(shiftY * 1.6 + 14).toFixed(1)}px 36px -8px var(--shadow-sheet-far)`
  }, [])

  const resetCardShadow = useCallback(() => {
    cardRef.current?.style.removeProperty('box-shadow')
  }, [])

  const loadTraits = useCallback(async (lang: SessionLanguage) => {
    setTraitsLoading(true)
    setTraitsErrorKey(null)
    try {
      const data = await getTraits(lang)
      setTraitsData(data)
      setSelected((current) => sanitiseSelection(current, data.categories, data.max_total))
    } catch (error) {
      setTraitsErrorKey(getErrorTranslationKey(error))
    } finally {
      setTraitsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadTraits(language)
  }, [language, loadTraits])

  // The title is a poster headline: it wraps and grows instead of scrolling.
  useEffect(() => {
    const title = titleRef.current
    if (!title) return
    title.style.height = 'auto'
    title.style.height = `${title.scrollHeight}px`
  }, [topic])

  const optionLabels = useMemo(() => {
    const map = new Map<string, string>()
    if (!traitsData) return map
    for (const cat of traitsData.categories) {
      for (const opt of cat.options) {
        map.set(opt.id, opt.label)
      }
    }
    return map
  }, [traitsData])

  const sentence = useMemo(
    () => buildProfileSentence(selected, t, locale),
    [selected, t, locale],
  )
  const anyMaterialUploading = materials.some((item) => item.status === 'uploading')
  const readyMaterialIds = materials
    .filter((item) => item.status === 'ready' && item.serverId)
    .map((item) => item.serverId!)
  const missingTopic = topic.trim().length < 2
  const missingListener = traitsData !== null && !isComplete(selected, traitsData.categories)
  const ready =
    traitsData !== null &&
    !missingListener &&
    !missingTopic &&
    !anyMaterialUploading

  const missingHint = missingTopic
    ? t('new.missingTopic')
    : missingListener
      ? t('new.missingListener')
      : anyMaterialUploading
        ? t('new.missingUpload')
        : null

  function explain(reason: BlockReason): string {
    if (reason.kind === 'conflict') {
      const otherLabel = optionLabels.get(reason.withTraitId) ?? ''
      return t('reason.conflict', { name: otherLabel })
    }
    return reason.kind === 'category' ? t('reason.category') : t('reason.total')
  }

  function toggle(option: TraitOptionDto, category: TraitCategoryDto) {
    if (!traitsData) return

    if (selected.includes(option.id)) {
      setSelected((current) => current.filter((id) => id !== option.id))
      setNotice(null)
      return
    }

    const reason = blockReason(option, category, selected, traitsData.max_total)
    if (reason) {
      setNotice({ branch: category.id, text: explain(reason) })
      return
    }

    const categoryIds = new Set(category.options.map((o) => o.id))
    setSelected((current) =>
      category.max === 1
        ? [...current.filter((id) => !categoryIds.has(id)), option.id]
        : [...current, option.id],
    )
    setNotice(null)
  }

  async function start() {
    if (!ready || submitting) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      const session = await createSession({
        topic_title: topic.trim(),
        source_text: null,
        language,
        trait_ids: selected,
        material_ids: readyMaterialIds,
      })
      navigate(`/chat/${session.id}`, {
        state: { materialsIgnored: session.materials_ignored ?? 0 },
      })
    } catch (error) {
      setSubmitError(t(getErrorTranslationKey(error)))
      setSubmitting(false)
    }
  }

  return (
    <main className="paper-grain flex min-h-dvh items-center justify-center overflow-clip bg-paper p-4 sm:p-6">
      <div
        ref={cardRef}
        onPointerMove={handleCardPointerMove}
        onPointerLeave={resetCardShadow}
        className="sheet-enter relative flex max-h-[calc(100dvh-2rem)] w-full max-w-sheet flex-col border border-[color:var(--rule)] bg-paper [box-shadow:var(--shadow-sheet)] transition-shadow duration-200 ease-out sm:max-h-[calc(100dvh-3rem)]"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 -top-[9px] z-10 h-[18px] w-24 -translate-x-1/2 -rotate-[1.6deg] bg-[color:var(--tape)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
        />

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 sm:px-8">
        <header className="pt-5">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center text-[13px] font-semibold text-[color:var(--ink-muted)] underline decoration-1 underline-offset-4 hover:text-ink"
            >
              {t('new.backHome')}
            </Link>
            <div className="flex items-center gap-3">
              <ThemeToggle />
              <LanguageSwitcher />
            </div>
          </div>

          <div className="mt-2">
            <p className="stamp mb-1">{t('new.classHeading')}</p>
            <label htmlFor="topic" className="sr-only">
              {t('new.topicLabel')}
            </label>
            <div className="relative">
              <div aria-hidden="true" className="topic-highlight">
                <span className="topic-highlight-mark">{topic + '\u200b'}</span>
              </div>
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
            </div>
            <span id="topic-hint" className="sr-only">
              {t('new.topicHint')}
            </span>
            <div aria-hidden="true" className="title-rule" />
            <p className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-full border border-[color:var(--rule)] bg-[color:var(--paper-raised)] px-3 py-1.5 font-serif text-[12.5px] italic leading-snug text-[color:var(--ink-muted)] shadow-[0_1px_2px_var(--shadow-slip)]">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                className="h-4 w-4 shrink-0 text-ink"
              >
                <path
                  d="M4.5 14v-2a7.5 7.5 0 0 1 15 0v2"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M4.5 13.5h1.6a1.4 1.4 0 0 1 1.4 1.4v3.2a1.4 1.4 0 0 1-1.4 1.4H4.5a1.5 1.5 0 0 1-1.5-1.5v-3a1.5 1.5 0 0 1 1.5-1.5ZM19.5 13.5h-1.6a1.4 1.4 0 0 0-1.4 1.4v3.2a1.4 1.4 0 0 0 1.4 1.4h1.6a1.5 1.5 0 0 0 1.5-1.5v-3a1.5 1.5 0 0 0-1.5-1.5Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>{t('new.builderPrompt')}</span>
            </p>
          </div>
        </header>

        <div className="relative mt-3">
          {traitsLoading && !traitsData ? (
            <p className="py-6 font-serif text-[14px] italic text-[color:var(--ink-muted)]">
              {t('builder.loading')}
            </p>
          ) : traitsErrorKey && !traitsData ? (
            <div className="py-6">
              <p className="text-[14px] text-[color:var(--alert)]">{t(traitsErrorKey)}</p>
              <button
                type="button"
                onClick={() => void loadTraits(language)}
                className="mt-3 inline-flex min-h-[44px] items-center border border-ink px-4 text-[13.5px] font-semibold text-ink"
              >
                {t('chat.retry')}
              </button>
            </div>
          ) : traitsData ? (
            <>
              <span
                aria-hidden="true"
                className="spine-line absolute bottom-0 left-[21px] top-2 w-[2px] rounded-full bg-spine sm:left-[21px]"
              />
              <div className="space-y-3">
                {traitsData.categories.map((category) => (
                  <TraitBranch
                    key={category.id}
                    category={category}
                    selected={selected}
                    maxTotal={traitsData.max_total}
                    notice={notice?.branch === category.id ? notice.text : null}
                    onToggle={toggle}
                  />
                ))}
              </div>
            </>
          ) : null}
        </div>

        <MaterialUploader items={materials} onChange={setMaterials} />

        <div className="sticky bottom-0 mt-auto -mx-5 px-5 pb-[calc(1rem_+_env(safe-area-inset-bottom))] pt-4 sm:-mx-8 sm:px-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -top-1 bottom-0 bg-paper bg-gradient-to-t from-paper via-[color:var(--paper-fade)] to-[color:var(--paper-clear)]"
          />
          <div className="relative">
            <ProfileSlip sentence={sentence} count={selected.length} />

            <button
              type="button"
              onClick={start}
              disabled={!ready || submitting}
              className="start-button mt-3.5"
            >
              <span>{submitting ? t('new.preparing') : t('new.start')}</span>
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
                submitError || (!ready && missingHint)
                  ? 'text-[color:var(--alert)]'
                  : 'text-[color:var(--ink-muted)]'
              }`}
            >
              {submitError ?? (ready ? '' : missingHint ?? t('new.startHint'))}
            </p>
          </div>
        </div>
        </div>
      </div>
    </main>
  )
}

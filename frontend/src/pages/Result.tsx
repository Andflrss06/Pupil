import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  ApiError,
  getErrorTranslationKey,
  getSession,
  restartSession,
  translateEvaluation,
  type EvaluationTranslation,
  type SessionDetailResponse,
  type SessionLanguage,
} from '../api/client'
import LanguageSwitcher from '../components/LanguageSwitcher'
import ScoreCard from '../components/ScoreCard'
import ThemeToggle from '../components/ThemeToggle'
import { buildProfileSentence } from '../lib/profile'
import { useSound } from '../lib/sound'

const cardShellClass =
  'sheet-enter relative flex max-h-[calc(100dvh-2rem)] w-full max-w-sheet flex-col border border-[color:var(--rule)] bg-paper [box-shadow:var(--shadow-sheet)] sm:max-h-[calc(100dvh-3rem)]'

const backLinkClass =
  'inline-flex min-h-[44px] items-center text-[13px] font-semibold text-[color:var(--ink-muted)] underline decoration-1 underline-offset-4 hover:text-ink'

const sectionHeadingClass = 'text-[16px] font-semibold leading-snug text-ink'

export default function Result() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { playSound } = useSound()
  const playedReviewRef = useRef(false)
  const fromFinish = Boolean((location.state as { fromFinish?: boolean } | null)?.fromFinish)

  const [session, setSession] = useState<SessionDetailResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [errorKey, setErrorKey] = useState<string | null>(null)
  const [restarting, setRestarting] = useState(false)
  const [restartErrorKey, setRestartErrorKey] = useState<string | null>(null)
  const [translatedByLang, setTranslatedByLang] = useState<
    Partial<Record<SessionLanguage, EvaluationTranslation>>
  >({})
  const [translating, setTranslating] = useState(false)
  const [translateErrorKey, setTranslateErrorKey] = useState<string | null>(null)

  const resolvedLang = i18n.resolvedLanguage ?? 'en'
  const activeLang: SessionLanguage =
    resolvedLang === 'es' || resolvedLang === 'hi' ? resolvedLang : 'en'

  const loadResult = useCallback(async () => {
    if (!sessionId) {
      setNotFound(true)
      setLoading(false)
      return
    }
    setLoading(true)
    setNotFound(false)
    setErrorKey(null)
    try {
      const data = await getSession(sessionId)
      setSession(data)
      if (data.evaluation) {
        const evalData = data.evaluation
        setTranslatedByLang({
          [data.language]: {
            language: data.language,
            strengths: evalData.strengths,
            gaps: evalData.gaps,
            summary: evalData.summary,
            suggested_next: evalData.suggested_next,
          },
        })
      }
    } catch (error) {
      if (error instanceof ApiError && (error.status === 404 || error.status === 403)) {
        setNotFound(true)
      } else {
        setErrorKey(getErrorTranslationKey(error))
      }
    } finally {
      setLoading(false)
    }
  }, [sessionId])

  useEffect(() => {
    void loadResult()
  }, [loadResult])

  // Play review.mp3 only when arriving straight from finishing a session, never from history.
  useEffect(() => {
    if (
      fromFinish &&
      !playedReviewRef.current &&
      session?.status === 'finished' &&
      session.evaluation
    ) {
      playedReviewRef.current = true
      playSound('review')
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [fromFinish, location.pathname, navigate, playSound, session])

  // Translate evaluation content whenever the user switches UI language on the Result screen.
  useEffect(() => {
    if (!session || session.status !== 'finished' || !session.evaluation) return
    if (translatedByLang[activeLang]) {
      setTranslating(false)
      setTranslateErrorKey(null)
      return
    }

    let cancelled = false
    setTranslating(true)
    setTranslateErrorKey(null)

    translateEvaluation(session.id, activeLang)
      .then((translated) => {
        if (cancelled) return
        setTranslatedByLang((prev) => ({ ...prev, [activeLang]: translated }))
        setTranslating(false)
      })
      .catch((error) => {
        if (cancelled) return
        setTranslateErrorKey(getErrorTranslationKey(error))
        setTranslating(false)
      })

    return () => {
      cancelled = true
    }
  }, [activeLang, session, translatedByLang])

  // Render the student profile sentence in the active UI language so nothing stays mixed.
  const profileSentence = useMemo(() => {
    if (!session) return null
    return buildProfileSentence(session.trait_ids, t, activeLang)
  }, [session, t, activeLang])

  if (loading) {
    return (
      <main className="paper-grain flex min-h-dvh items-center justify-center overflow-clip bg-paper p-4 sm:p-6">
        <div className={cardShellClass}>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 -top-[9px] z-10 h-[18px] w-24 -translate-x-1/2 -rotate-[1.6deg] bg-[color:var(--tape)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
          />

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pb-5 sm:px-8">
            <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-5">
              <Link to="/" className={backLinkClass}>
                {t('result.backHome')}
              </Link>
              <div className="flex items-center gap-3">
                <ThemeToggle />
                <LanguageSwitcher />
              </div>
            </header>
            <p className="mt-16 font-serif text-[15px] italic text-[color:var(--ink-muted)]">
              {t('result.loading')}
            </p>
          </div>
        </div>
      </main>
    )
  }

  if (notFound || errorKey || !session) {
    return (
      <main className="paper-grain flex min-h-dvh items-center justify-center overflow-clip bg-paper p-4 sm:p-6">
        <div className={cardShellClass}>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 -top-[9px] z-10 h-[18px] w-24 -translate-x-1/2 -rotate-[1.6deg] bg-[color:var(--tape)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
          />

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pb-5 sm:px-8">
            <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-5">
              <Link to="/" className={backLinkClass}>
                {t('result.backHome')}
              </Link>
              <div className="flex items-center gap-3">
                <ThemeToggle />
                <LanguageSwitcher />
              </div>
            </header>
            <div className="mt-14">
              <h1 className="text-[28px] font-bold leading-tight text-ink">
                {notFound ? t('chat.notFoundTitle') : t('result.loadErrorTitle')}
              </h1>
              <div aria-hidden="true" className="title-rule" />
              <p className="mt-4 max-w-[24rem] text-[15px] leading-relaxed text-[color:var(--ink-muted)]">
                {notFound ? t('chat.notFoundBody') : t(errorKey ?? 'errors.generic')}
              </p>
              {!notFound && (
                <div className="mt-8">
                  <button
                    type="button"
                    onClick={() => void loadResult()}
                    className="inline-flex min-h-[44px] items-center border border-ink px-4 text-[14px] font-semibold text-ink"
                  >
                    {t('chat.retry')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    )
  }

  if (session.status !== 'finished' || !session.evaluation) {
    return <Navigate to={`/chat/${session.id}`} replace />
  }

  const { evaluation } = session
  const displayedEval = translatedByLang[activeLang] ?? evaluation

  const retryParams = new URLSearchParams({ topic: session.topic_title })
  if (session.trait_ids.length > 0) {
    retryParams.set('traits', session.trait_ids.join(','))
  }
  const retryHref = `/new?${retryParams.toString()}`

  async function handleRestartSame() {
    if (!session || restarting) return
    setRestarting(true)
    setRestartErrorKey(null)
    try {
      const restarted = await restartSession(session.id)
      navigate(`/chat/${restarted.id}`, {
        state: { materialsIgnored: restarted.materials_ignored ?? 0 },
      })
    } catch (error) {
      setRestartErrorKey(getErrorTranslationKey(error))
      setRestarting(false)
    }
  }

  return (
    <main className="paper-grain flex min-h-dvh items-center justify-center overflow-clip bg-paper p-4 sm:p-6">
      <div className={cardShellClass}>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 -top-[9px] z-10 h-[18px] w-24 -translate-x-1/2 -rotate-[1.6deg] bg-[color:var(--tape)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
        />

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pb-5 sm:px-8">
          <header className="pt-5">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <Link to="/" className={backLinkClass}>
                {t('result.backHome')}
              </Link>
              <div className="flex items-center gap-3">
                <ThemeToggle />
                <LanguageSwitcher />
              </div>
            </div>

            <h1 className="mt-2 text-[28px] font-bold leading-[1.1] tracking-[-0.02em] text-ink sm:text-[34px]">
              {session.topic_title}
            </h1>
            <div aria-hidden="true" className="title-rule" />

            {profileSentence && (
              <p className="mt-2.5 font-serif text-[14.5px] italic leading-relaxed text-[color:var(--ink-muted)]">
                {profileSentence.text}
              </p>
            )}
          </header>

          <div className="mt-6 space-y-6">
            <ScoreCard evaluation={evaluation} />

            {translating && (
              <p
                role="status"
                aria-live="polite"
                className="font-serif text-[13.5px] italic text-[color:var(--ink-muted)]"
              >
                {t('result.translating')}
              </p>
            )}

            {translateErrorKey && !translating && (
              <div className="flex flex-wrap items-center justify-between gap-2 border border-[color:var(--alert)] bg-[color:var(--paper-raised)] px-3 py-2 text-[13px] text-[color:var(--alert)]">
                <span>{t(translateErrorKey)}</span>
                <button
                  type="button"
                  onClick={() => {
                    setTranslateErrorKey(null)
                    setTranslating(true)
                    translateEvaluation(session.id, activeLang)
                      .then((translated) => {
                        setTranslatedByLang((prev) => ({ ...prev, [activeLang]: translated }))
                        setTranslating(false)
                      })
                      .catch((err) => {
                        setTranslateErrorKey(getErrorTranslationKey(err))
                        setTranslating(false)
                      })
                  }}
                  className="inline-flex min-h-[44px] items-center px-2 font-semibold text-ink underline decoration-1 underline-offset-4"
                >
                  {t('chat.retry')}
                </button>
              </div>
            )}

            <section aria-labelledby="result-summary-heading">
              <h2 id="result-summary-heading" className={sectionHeadingClass}>
                {t('result.summary')}
              </h2>
              <p className="mt-2 text-[15px] leading-relaxed text-ink">
                {displayedEval.summary}
              </p>
            </section>

            <section aria-labelledby="result-strengths-heading">
              <h2 id="result-strengths-heading" className={sectionHeadingClass}>
                {t('result.strengths')}
              </h2>
              {displayedEval.strengths.length > 0 ? (
                <ul className="mt-2 space-y-1.5 border-l-2 border-ink pl-3.5 text-[14.5px] leading-relaxed text-ink">
                  {displayedEval.strengths.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 font-serif text-[14px] italic text-[color:var(--ink-muted)]">
                  {t('result.noStrengths')}
                </p>
              )}
            </section>

            <section aria-labelledby="result-gaps-heading">
              <h2 id="result-gaps-heading" className={sectionHeadingClass}>
                {t('result.gaps')}
              </h2>
              {displayedEval.gaps.length > 0 ? (
                <ul className="mt-2 space-y-1.5 border-l-2 border-ink pl-3.5 text-[14.5px] leading-relaxed text-ink">
                  {displayedEval.gaps.map((gap, idx) => (
                    <li key={idx}>{gap}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 font-serif text-[14px] italic text-[color:var(--ink-muted)]">
                  {t('result.noGaps')}
                </p>
              )}
            </section>

            {displayedEval.suggested_next && (
              <section
                aria-labelledby="result-next-heading"
                className="border-t border-[color:var(--rule)] pt-4"
              >
                <h2 id="result-next-heading" className={sectionHeadingClass}>
                  {t('result.suggestedNext')}
                </h2>
                <p className="mt-1.5 font-serif text-[15px] italic leading-relaxed text-ink">
                  {displayedEval.suggested_next}
                </p>
              </section>
            )}
          </div>
        </div>

        <footer className="shrink-0 border-t border-[color:var(--rule)] bg-paper px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 sm:px-8">
          {restartErrorKey && (
            <p role="alert" className="mb-2 text-[13px] text-[color:var(--alert)]">
              {t(restartErrorKey)}
            </p>
          )}

          <div className="grid grid-cols-2 gap-2">
            <Link to={retryHref} className="start-button gap-2 px-2 sm:px-4">
              <span>{t('result.tryAgainDifferent')}</span>
              <svg
                aria-hidden="true"
                width="16"
                height="10"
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
            </Link>

            <button
              type="button"
              onClick={() => void handleRestartSame()}
              disabled={restarting}
              className="flex min-h-[52px] items-center justify-between gap-2 border border-ink bg-transparent px-2 py-2.5 text-left text-[15.5px] font-semibold leading-snug text-ink transition-colors hover:bg-[color:var(--rule-soft)] disabled:cursor-not-allowed disabled:opacity-40 sm:px-4"
            >
              <span>{restarting ? t('result.restarting') : t('result.restartSame')}</span>
              <svg
                aria-hidden="true"
                width="16"
                height="10"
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
          </div>

          <div className="mt-1 flex flex-wrap items-center justify-end gap-x-4">
            <Link
              to={`/chat/${session.id}`}
              className="inline-flex min-h-[44px] items-center text-[13.5px] text-[color:var(--ink-muted)] underline decoration-1 underline-offset-4 hover:text-ink"
            >
              {t('result.reviewChat')}
            </Link>
          </div>
        </footer>
      </div>
    </main>
  )
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  ApiError,
  getErrorTranslationKey,
  getSession,
  restartSession,
  type SessionDetailResponse,
} from '../api/client'
import LanguageSwitcher from '../components/LanguageSwitcher'
import ScoreCard from '../components/ScoreCard'
import ThemeToggle from '../components/ThemeToggle'
import { buildProfileSentence } from '../lib/profile'
import { useSound } from '../lib/sound'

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

  const profileSentence = useMemo(() => {
    if (!session) return null
    const sessionT = i18n.getFixedT(session.language)
    return buildProfileSentence(session.trait_ids, sessionT, session.language)
  }, [session, i18n])

  if (loading) {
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

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pb-4 sm:px-8">
            <header className="flex items-center justify-between gap-4 pt-5">
              <ThemeToggle />
              <LanguageSwitcher />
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

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pb-4 sm:px-8">
          <header className="flex items-center justify-between gap-4 pt-5">
            <ThemeToggle />
            <LanguageSwitcher />
          </header>
          <div className="mt-14">
            <h1 className="text-[28px] font-bold leading-tight text-ink">
              {notFound ? t('chat.notFoundTitle') : t('result.loadErrorTitle')}
            </h1>
            <div aria-hidden="true" className="title-rule" />
            <p className="mt-4 max-w-[24rem] text-[15px] leading-relaxed text-[color:var(--ink-muted)]">
              {notFound ? t('chat.notFoundBody') : t(errorKey ?? 'errors.generic')}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {!notFound && (
                <button
                  type="button"
                  onClick={() => void loadResult()}
                  className="inline-flex min-h-[44px] items-center border border-ink px-4 text-[14px] font-semibold text-ink"
                >
                  {t('chat.retry')}
                </button>
              )}
              <Link to="/" className="start-button max-w-xs">
                <span>{t('result.backHome')}</span>
              </Link>
            </div>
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

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pb-4 sm:px-8">
        <header className="pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="stamp">{t('result.title')}</span>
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

          <section aria-labelledby="result-summary-heading">
            <h2 id="result-summary-heading" className="stamp">
              {t('result.summary')}
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-ink">
              {evaluation.summary}
            </p>
          </section>

          <section aria-labelledby="result-strengths-heading">
            <h2 id="result-strengths-heading" className="stamp">
              {t('result.strengths')}
            </h2>
            {evaluation.strengths.length > 0 ? (
              <ul className="mt-2 space-y-1.5 border-l-2 border-ink pl-3.5 text-[14.5px] leading-relaxed text-ink">
                {evaluation.strengths.map((item, idx) => (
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
            <h2 id="result-gaps-heading" className="stamp">
              {t('result.gaps')}
            </h2>
            {evaluation.gaps.length > 0 ? (
              <ul className="mt-2 space-y-1.5 border-l-2 border-[color:var(--alert)] pl-3.5 text-[14.5px] leading-relaxed text-ink">
                {evaluation.gaps.map((gap, idx) => (
                  <li key={idx}>{gap}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 font-serif text-[14px] italic text-[color:var(--ink-muted)]">
                {t('result.noGaps')}
              </p>
            )}
          </section>

          {evaluation.suggested_next && (
            <section
              aria-labelledby="result-next-heading"
              className="border-t border-[color:var(--rule)] pt-4"
            >
              <h2 id="result-next-heading" className="stamp">
                {t('result.suggestedNext')}
              </h2>
              <p className="mt-1.5 font-serif text-[15px] italic leading-relaxed text-ink">
                {evaluation.suggested_next}
              </p>
            </section>
          )}
        </div>

        <div className="sticky bottom-0 mt-auto pb-[calc(1rem_+_env(safe-area-inset-bottom))] pt-6">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -top-1 bottom-0 bg-gradient-to-t from-paper via-[color:var(--paper-fade)] to-[color:var(--paper-clear)]"
          />
          <div className="relative space-y-3">
          {restartErrorKey && (
            <p role="alert" className="text-[13px] text-[color:var(--alert)]">
              {t(restartErrorKey)}
            </p>
          )}

          <Link
            to={`/new?topic=${encodeURIComponent(session.topic_title)}`}
            className="start-button"
          >
            <span>{t('result.tryAgainDifferent')}</span>
            <svg aria-hidden="true" width="22" height="12" viewBox="0 0 22 12" fill="none">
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
            className="flex min-h-[48px] w-full items-center justify-between gap-3 border border-ink bg-transparent px-4 py-2.5 text-left text-[15px] font-semibold text-ink transition-colors hover:bg-[color:var(--rule-soft)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span>{restarting ? t('result.restarting') : t('result.restartSame')}</span>
            <svg aria-hidden="true" width="18" height="10" viewBox="0 0 22 12" fill="none">
              <path
                d="M1 6h18.5M15 1.5 20 6l-5 4.5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center text-[14px] font-semibold text-ink underline decoration-2 underline-offset-4"
            >
              {t('result.backHome')}
            </Link>
            <Link
              to={`/chat/${session.id}`}
              className="inline-flex min-h-[44px] items-center text-[13.5px] text-[color:var(--ink-muted)] underline decoration-1 underline-offset-4 hover:text-ink"
            >
              {t('result.reviewChat')}
            </Link>
          </div>
          </div>
        </div>
        </div>
      </div>
    </main>
  )
}

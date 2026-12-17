import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  getErrorTranslationKey,
  listSessions,
  type SessionListItem,
} from '../api/client'
import LanguageSwitcher from '../components/LanguageSwitcher'
import PupilEye from '../components/PupilEye'
import ThemeToggle from '../components/ThemeToggle'
import { buildProfileSentence } from '../lib/profile'

const PAGE_SIZE = 20

/** Kept just under the `sheet-slide-out` animation in `styles/index.css`. */
const SLIDE_MS = 340

export default function Home() {
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage ?? 'en'
  const navigate = useNavigate()

  const [leaving, setLeaving] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  const [sessions, setSessions] = useState<SessionListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [errorKey, setErrorKey] = useState<string | null>(null)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const sessionsHeadingRef = useRef<HTMLHeadingElement>(null)
  const loadingStatusRef = useRef<HTMLParagraphElement>(null)
  const retryButtonRef = useRef<HTMLButtonElement>(null)
  const retryingRef = useRef(false)

  const loadSessions = useCallback(async () => {
    setLoading(true)
    setErrorKey(null)
    try {
      const data = await listSessions()
      setSessions(data)
    } catch (error) {
      setErrorKey(getErrorTranslationKey(error))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadSessions()
  }, [loadSessions])

  useEffect(() => {
    let frame: number | undefined
    if (loading) {
      if (retryingRef.current) {
        frame = window.requestAnimationFrame(() => loadingStatusRef.current?.focus())
      }
    } else if (errorKey) {
      retryingRef.current = false
      frame = window.requestAnimationFrame(() => retryButtonRef.current?.focus())
    } else if (retryingRef.current) {
      retryingRef.current = false
      frame = window.requestAnimationFrame(() => sessionsHeadingRef.current?.focus())
    }
    return () => {
      if (frame !== undefined) window.cancelAnimationFrame(frame)
    }
  }, [loading, errorKey])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const start = (event: React.MouseEvent<HTMLAnchorElement>) => {
    // Keep the link's normal behaviour for new tabs, middle-clicks and for
    // readers who asked for reduced motion.
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0 ||
      leaving ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return
    }

    event.preventDefault()
    setLeaving(true)
    timer.current = window.setTimeout(() => navigate('/new'), SLIDE_MS)
  }

  function formatDate(iso: string): string {
    try {
      return new Intl.DateTimeFormat(locale, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(iso))
    } catch {
      return iso
    }
  }

  function renderProfileSummary(item: SessionListItem): string | null {
    try {
      const sessionT = i18n.getFixedT(item.language)
      return buildProfileSentence(item.trait_ids, sessionT, item.language)?.text ?? null
    } catch {
      return null
    }
  }

  const visibleSessions = sessions.slice(0, visibleCount)
  const hasMore = sessions.length > visibleCount

  return (
    <main className="paper-grain min-h-dvh bg-paper">
      <div
        className={`home-sheet mx-auto flex min-h-dvh w-full max-w-sheet flex-col px-5 sm:px-8 ${
          leaving ? 'is-leaving' : ''
        }`}
      >
        <header className="flex flex-wrap items-center justify-between gap-4 pt-7">
          <ThemeToggle />
          <LanguageSwitcher />
        </header>

        <section className="flex flex-col items-center pb-8 pt-10 text-center">
          <PupilEye className="w-[clamp(9.5rem,40vw,12.5rem)] text-ink" />

          <h1 className="mt-6 font-display text-[40px] font-bold lowercase leading-none tracking-[-0.035em] text-ink sm:text-[48px]">
            {t('home.title')}
          </h1>

          <p className="mt-3 max-w-[25rem] text-balance font-serif text-[17px] italic leading-[1.55] text-[color:var(--ink-muted)] sm:text-[18.5px]">
            {t('home.body')}
          </p>
        </section>

        <section
          aria-labelledby="home-sessions-heading"
          aria-busy={loading || undefined}
          className="mt-2 flex-1"
        >
          <h2
            ref={sessionsHeadingRef}
            id="home-sessions-heading"
            tabIndex={-1}
            className="text-[16px] font-semibold leading-snug text-ink"
          >
            {t('home.recentHeading')}
          </h2>

          {loading ? (
            <p
              ref={loadingStatusRef}
              role="status"
              aria-live="polite"
              aria-busy="true"
              tabIndex={-1}
              className="mt-3 font-serif text-[14.5px] italic text-[color:var(--ink-muted)]"
            >
              {t('home.sessionsLoading')}
            </p>
          ) : errorKey ? (
            <div className="mt-3">
              <p role="alert" aria-live="assertive" className="text-[14px] text-[color:var(--alert)]">
                {t(errorKey)}
              </p>
              <button
                ref={retryButtonRef}
                type="button"
                onClick={() => {
                  retryingRef.current = true
                  void loadSessions()
                }}
                className="mt-2 inline-flex min-h-[44px] items-center border border-ink px-4 text-[13.5px] font-semibold text-ink"
              >
                {t('chat.retry')}
              </button>
            </div>
          ) : sessions.length === 0 ? (
            <p className="mt-3 font-serif text-[14.5px] italic text-[color:var(--ink-muted)]">
              {t('home.noSessions')}
            </p>
          ) : (
            <>
              <ul className="mt-2.5 divide-y divide-[color:var(--rule)] border-y border-[color:var(--rule)]">
                {visibleSessions.map((item) => {
                  const target =
                    item.status === 'finished' ? `/result/${item.id}` : `/chat/${item.id}`
                  const profile = renderProfileSummary(item)

                  return (
                    <li key={item.id}>
                      <Link
                        to={target}
                        className="flex min-h-[44px] items-start justify-between gap-3 py-3 transition-colors hover:bg-[color:var(--paper-raised)]"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-[15px] font-semibold leading-snug text-ink">
                            {item.topic_title}
                          </p>
                          {profile && (
                            <p className="mt-0.5 break-words font-serif text-[13px] italic text-[color:var(--ink-muted)]">
                              {profile}
                            </p>
                          )}
                          <p className="mt-1 text-[11.5px] text-[color:var(--ink-faint)]">
                            {formatDate(item.created_at)}
                          </p>
                        </div>

                        <span className="tnum shrink-0 pt-0.5 text-[13px] font-semibold text-ink">
                          {item.status === 'finished' && item.score_total !== null
                            ? t('home.scoreBadge', { score: item.score_total })
                            : t('home.inProgress')}
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>

              {hasMore && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="mt-2 inline-flex min-h-[44px] items-center text-[13px] font-semibold text-ink underline decoration-1 underline-offset-4"
                >
                  {t('home.showMore')}
                </button>
              )}
            </>
          )}
        </section>

        <div className="sticky bottom-0 mt-auto bg-paper pb-[max(2rem,env(safe-area-inset-bottom))] pt-8">
          <Link to="/new" className="start-button" onClick={start}>
            <span>{t('home.start')}</span>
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
        </div>
      </div>
    </main>
  )
}

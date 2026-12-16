import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  getErrorTranslationKey,
  listSessions,
  type SessionListItem,
} from '../api/client'
import LanguageSwitcher from '../components/LanguageSwitcher'
import ThemeToggle from '../components/ThemeToggle'
import { buildProfileSentence } from '../lib/profile'

const PAGE_SIZE = 20

export default function Home() {
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage ?? 'en'

  const [sessions, setSessions] = useState<SessionListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [errorKey, setErrorKey] = useState<string | null>(null)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)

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
      <div className="mx-auto flex min-h-dvh w-full max-w-sheet flex-col px-5 sm:px-8">
        <header className="flex items-center justify-between gap-4 pt-7">
          <ThemeToggle />
          <LanguageSwitcher />
        </header>

        <div className="mt-10">
          <h1 className="text-[32px] font-bold leading-[1.05] tracking-[-0.025em] text-ink sm:text-[40px]">
            {t('home.title')}
          </h1>
          <div aria-hidden="true" className="title-rule" />
          <p className="mt-4 max-w-[23rem] text-[15px] leading-relaxed text-[color:var(--ink-muted)]">
            {t('home.body')}
          </p>
        </div>

        <section aria-labelledby="home-sessions-heading" className="mt-8 flex-1">
          <h2 id="home-sessions-heading" className="stamp">
            {t('home.recentHeading')}
          </h2>

          {loading ? (
            <p className="mt-3 font-serif text-[14.5px] italic text-[color:var(--ink-muted)]">
              {t('home.sessionsLoading')}
            </p>
          ) : errorKey ? (
            <div className="mt-3">
              <p className="text-[14px] text-[color:var(--alert)]">{t(errorKey)}</p>
              <button
                type="button"
                onClick={() => void loadSessions()}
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
                          <p className="truncate text-[15px] font-semibold leading-snug text-ink">
                            {item.topic_title}
                          </p>
                          {profile && (
                            <p className="mt-0.5 truncate font-serif text-[13px] italic text-[color:var(--ink-muted)]">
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

        <div className="sticky bottom-0 mt-auto pb-[max(2rem,env(safe-area-inset-bottom))] pt-8">
          <Link to="/new" className="start-button">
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

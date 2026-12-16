import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import LanguageSwitcher from '../components/LanguageSwitcher'
import PupilEye from '../components/PupilEye'
import ThemeToggle from '../components/ThemeToggle'

/** Kept just under the `sheet-slide-out` animation in `styles/index.css`. */
const SLIDE_MS = 340

export default function Home() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [leaving, setLeaving] = useState(false)
  const timer = useRef<number | undefined>(undefined)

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

  return (
    <main className="paper-grain min-h-dvh bg-paper">
      <div
        className={`home-sheet mx-auto flex min-h-dvh w-full max-w-sheet flex-col px-5 sm:px-8 ${
          leaving ? 'is-leaving' : ''
        }`}
      >
        <header className="flex items-center justify-between gap-4 pt-7">
          <ThemeToggle />
          <LanguageSwitcher />
        </header>

        <section className="flex flex-1 flex-col items-center justify-center pb-8 pt-10 text-center">
          <PupilEye className="w-[clamp(9.5rem,40vw,12.5rem)] text-ink" />

          <h1 className="mt-6 text-[40px] font-bold lowercase leading-none tracking-[-0.035em] text-ink sm:text-[48px]">
            {t('home.title')}
          </h1>

          <p className="mt-3 max-w-[25rem] text-balance font-serif text-[17px] italic leading-[1.55] text-[color:var(--ink-muted)] sm:text-[18.5px]">
            {t('home.body')}
          </p>
        </section>

        <div className="pb-10 pt-8">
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

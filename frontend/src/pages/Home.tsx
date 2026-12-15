import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import LanguageSwitcher from '../components/LanguageSwitcher'
import ThemeToggle from '../components/ThemeToggle'

export default function Home() {
  const { t } = useTranslation()

  return (
    <main className="paper-grain min-h-dvh bg-paper">
      <div className="mx-auto flex min-h-dvh w-full max-w-sheet flex-col px-5 sm:px-8">
        <header className="flex items-center justify-between gap-4 pt-7">
          <ThemeToggle />
          <LanguageSwitcher />
        </header>

        <div className="mt-12">
          <h1 className="text-[32px] font-bold leading-[1.05] tracking-[-0.025em] text-ink sm:text-[40px]">
            {t('home.title')}
          </h1>
          <div aria-hidden="true" className="title-rule" />
          <p className="mt-4 max-w-[23rem] text-[15px] leading-relaxed text-[color:var(--ink-muted)]">
            {t('home.body')}
          </p>
        </div>

        <div className="mt-auto pb-10 pt-12">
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

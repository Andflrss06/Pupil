import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import LanguageSwitcher from '../components/LanguageSwitcher'
import PupilEye from '../components/PupilEye'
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

        <section className="flex flex-1 flex-col items-center justify-center pb-8 pt-10 text-center">
          <PupilEye className="w-[clamp(9.5rem,40vw,12.5rem)] text-ink" />

          <h1 className="mt-6 text-[40px] font-bold leading-none tracking-[-0.035em] text-ink sm:text-[48px]">
            {t('home.title')}
          </h1>

          <p className="mt-3 max-w-[25rem] text-balance font-serif text-[17px] italic leading-[1.55] text-[color:var(--ink-muted)] sm:text-[18.5px]">
            {t('home.body')}
          </p>
        </section>

        <div className="pb-10 pt-8">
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

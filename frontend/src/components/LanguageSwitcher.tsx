import { useTranslation } from 'react-i18next'
import { LANGUAGES } from '../i18n'
import MuteToggle from './MuteToggle'

export default function LanguageSwitcher() {
  const { t, i18n } = useTranslation()

  return (
    <div className="flex items-center gap-1">
      <MuteToggle />
      <div role="group" aria-label={t('language.label')} className="flex items-baseline gap-2.5">
        {LANGUAGES.map((language) => {
          const active = i18n.resolvedLanguage === language
          return (
            <button
              key={language}
              type="button"
              lang={language}
              aria-pressed={active}
              onClick={() => void i18n.changeLanguage(language)}
              className={[
                'inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-1.5 text-[10.5px] font-semibold tracking-[0.02em] underline-offset-4 transition-colors',
                active
                  ? 'text-ink underline decoration-ink decoration-2'
                  : 'text-[color:var(--ink-faint)] hover:text-ink',
              ].join(' ')}
            >
              {t(`language.${language}`)}
            </button>
          )
        })}
      </div>
    </div>
  )
}

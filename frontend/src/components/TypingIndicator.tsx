import { useTranslation } from 'react-i18next'

export default function TypingIndicator() {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col items-start pr-8" role="status" aria-live="polite">
      <span className="stamp mb-1">{t('chat.roleStudent')}</span>
      <div className="border border-[color:var(--rule)] bg-[color:var(--paper-raised)] px-3.5 py-2.5 shadow-[1px_2px_6px_var(--shadow-slip)]">
        <span className="font-serif text-[14px] italic text-[color:var(--ink-muted)]">
          {t('chat.typing')}
        </span>
      </div>
    </div>
  )
}

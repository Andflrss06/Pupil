import { useTranslation } from 'react-i18next'

export default function TypingIndicator() {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col items-start pr-8" role="status" aria-live="polite">
      <span className="stamp mb-1">{t('chat.roleStudent')}</span>
      <div className="border border-[color:var(--rule)] bg-[color:var(--paper-raised)] px-4 py-3 shadow-[1px_2px_6px_var(--shadow-slip)]">
        <span className="sr-only">{t('chat.typing')}</span>
        <span className="inline-flex items-center gap-1.5" aria-hidden="true">
          <span className="typing-dot h-2 w-2 rounded-full bg-[color:var(--ink-muted)]" />
          <span className="typing-dot typing-dot-2 h-2 w-2 rounded-full bg-[color:var(--ink-muted)]" />
          <span className="typing-dot typing-dot-3 h-2 w-2 rounded-full bg-[color:var(--ink-muted)]" />
        </span>
      </div>
    </div>
  )
}

import { type KeyboardEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

export const MAX_USER_MESSAGE_CHARS = 2000

interface ComposerProps {
  value: string
  onChange: (value: string) => void
  onSend: () => void
  disabled?: boolean
  /** Reserved slot for the voice-input mic button (added in the next step). */
  micSlot?: ReactNode
}

export default function Composer({
  value,
  onChange,
  onSend,
  disabled = false,
  micSlot,
}: ComposerProps) {
  const { t } = useTranslation()
  const trimmedLength = value.trim().length
  const totalLength = value.length
  const isOverLimit = totalLength > MAX_USER_MESSAGE_CHARS
  const canSend = !disabled && trimmedLength > 0 && !isOverLimit

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      if (canSend) onSend()
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (canSend) onSend()
      }}
      className="border border-[color:var(--rule)] bg-[color:var(--paper-raised)] p-2.5 shadow-[1px_2px_6px_var(--shadow-slip)]"
    >
      <label htmlFor="chat-composer" className="sr-only">
        {t('chat.inputLabel')}
      </label>

      <textarea
        id="chat-composer"
        rows={2}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={t('chat.inputPlaceholder')}
        aria-describedby="chat-char-count"
        className="block max-h-36 min-h-[52px] w-full resize-y bg-transparent text-[15px] leading-relaxed text-ink placeholder:text-[color:var(--ink-muted)] focus:outline-none"
      />

      <div className="mt-2 flex items-center justify-between gap-2 border-t border-[color:var(--rule-soft)] pt-2">
        <span
          id="chat-char-count"
          className={`tnum text-[11.5px] ${
            isOverLimit ? 'font-semibold text-[color:var(--alert)]' : 'text-[color:var(--ink-muted)]'
          }`}
        >
          {t('chat.charCount', { count: totalLength, max: MAX_USER_MESSAGE_CHARS })}
        </span>

        <div className="flex items-center gap-2">
          {micSlot}

          <button
            type="submit"
            disabled={!canSend}
            aria-label={t('chat.send')}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 bg-ink px-4 text-[14px] font-semibold text-paper transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span>{t('chat.send')}</span>
            <svg aria-hidden="true" width="16" height="10" viewBox="0 0 22 12" fill="none">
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
      </div>
    </form>
  )
}

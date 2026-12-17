import { type KeyboardEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

export const MAX_USER_MESSAGE_CHARS = 2000

interface ComposerProps {
  value: string
  onChange: (value: string) => void
  onSend: () => void
  disabled?: boolean
  isRecording?: boolean
  isTranscribing?: boolean
  waveformLevels?: number[]
  /** Reserved slot for the voice-input mic button. */
  micSlot?: ReactNode
}

export default function Composer({
  value,
  onChange,
  onSend,
  disabled = false,
  isRecording = false,
  isTranscribing = false,
  waveformLevels = [],
  micSlot,
}: ComposerProps) {
  const { t } = useTranslation()
  const trimmedLength = value.trim().length
  const totalLength = value.length
  const isOverLimit = totalLength > MAX_USER_MESSAGE_CHARS
  const canSend =
    !disabled && !isRecording && !isTranscribing && trimmedLength > 0 && !isOverLimit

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

      {isRecording ? (
        <div
          role="status"
          aria-live="polite"
          aria-label={t('voice.listening')}
          className="flex min-h-[52px] w-full items-center justify-center gap-[3px] px-2"
        >
          {waveformLevels.map((level, idx) => (
            <span
              key={idx}
              aria-hidden="true"
              className="w-[2px] rounded-full bg-ink transition-[height] duration-75"
              style={{ height: `${Math.round(4 + level * 32)}px` }}
            />
          ))}
        </div>
      ) : isTranscribing ? (
        <div
          role="status"
          aria-live="polite"
          className="flex min-h-[52px] w-full items-center font-serif text-[14.5px] italic text-[color:var(--ink-muted)]"
        >
          {t('voice.transcribing')}
        </div>
      ) : (
        <textarea
          id="chat-composer"
          rows={2}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={t('chat.inputPlaceholder')}
          aria-invalid={isOverLimit || undefined}
          aria-describedby={
            isOverLimit ? 'chat-char-count chat-limit-error' : 'chat-char-count'
          }
          className="block max-h-36 min-h-[52px] w-full resize-none bg-transparent text-[16px] leading-relaxed text-ink placeholder:text-[color:var(--ink-muted)] sm:text-[15px]"
        />
      )}

      <div className="mt-2 flex items-end justify-between gap-2 border-t border-[color:var(--rule-soft)] pt-2">
        <div className="min-w-0 flex-1">
          <span
            id="chat-char-count"
            className={`tnum text-[11.5px] ${
              isOverLimit ? 'font-semibold text-[color:var(--alert)]' : 'text-[color:var(--ink-muted)]'
            }`}
          >
            {t('chat.charCount', { count: totalLength, max: MAX_USER_MESSAGE_CHARS })}
          </span>
          {isOverLimit && (
            <p
              id="chat-limit-error"
              aria-live="polite"
              className="mt-0.5 text-[11.5px] leading-snug text-[color:var(--alert)]"
            >
              {t('chat.overLimit', { max: MAX_USER_MESSAGE_CHARS })}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {micSlot}

          <button
            type="submit"
            data-sound="send"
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

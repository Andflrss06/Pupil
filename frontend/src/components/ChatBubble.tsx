import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

export interface UiMessage {
  id: string
  role: 'user' | 'student'
  content: string
  status?: 'sent' | 'sending' | 'failed'
}

interface ChatBubbleProps {
  message: UiMessage
  onRetry?: (message: UiMessage) => void
  retryDisabled?: boolean
  focusRetry?: boolean
}

export default function ChatBubble({
  message,
  onRetry,
  retryDisabled = false,
  focusRetry = false,
}: ChatBubbleProps) {
  const { t } = useTranslation()
  const retryRef = useRef<HTMLButtonElement>(null)
  const bubbleRef = useRef<HTMLDivElement>(null)
  const isUser = message.role === 'user'
  const isFailed = message.status === 'failed'
  const isSending = message.status === 'sending'

  useEffect(() => {
    if (!focusRetry) return
    if (isFailed) {
      retryRef.current?.focus()
    } else if (isSending) {
      // The Retry button unmounts while the retry is in flight; keep focus on
      // the message instead of dropping it to the body.
      bubbleRef.current?.focus()
    }
  }, [focusRetry, isFailed, isSending])

  return (
    <div className={`flex flex-col ${isUser ? 'items-end pl-8' : 'items-start pr-8'}`}>
      <span className="sr-only">
        {isUser ? t('chat.roleYou') : t('chat.roleStudent')}
      </span>

      <div
        ref={bubbleRef}
        tabIndex={focusRetry ? -1 : undefined}
        className={`w-fit max-w-full px-3.5 py-2.5 text-[15px] leading-relaxed text-ink ${
          isUser
            ? isFailed
              ? 'border-2 border-[color:var(--alert)] bg-paper'
              : 'border border-ink bg-paper'
            : 'border border-[color:var(--rule)] bg-[color:var(--paper-raised)] shadow-[1px_2px_6px_var(--shadow-slip)]'
        } ${isSending ? 'opacity-70' : ''}`}
      >
        <p className="whitespace-pre-wrap break-words">{message.content}</p>
      </div>

      {isFailed && (
        <div className="mt-1.5 flex items-center gap-3">
          <span className="font-serif text-[12.5px] italic text-[color:var(--alert)]">
            {t('chat.failedToSend')}
          </span>
          {onRetry && (
            <button
              ref={retryRef}
              type="button"
              onClick={() => onRetry(message)}
              disabled={retryDisabled}
              className="inline-flex min-h-[44px] items-center px-2 text-[13px] font-semibold text-ink underline decoration-2 underline-offset-4 disabled:opacity-40"
            >
              {t('chat.retry')}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

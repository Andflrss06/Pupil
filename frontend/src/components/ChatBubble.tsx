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
}

export default function ChatBubble({ message, onRetry, retryDisabled = false }: ChatBubbleProps) {
  const { t } = useTranslation()
  const isUser = message.role === 'user'
  const isFailed = message.status === 'failed'
  const isSending = message.status === 'sending'

  return (
    <div className={`flex flex-col ${isUser ? 'items-end pl-8' : 'items-start pr-8'}`}>
      <span className="stamp mb-1">
        {isUser ? t('chat.roleYou') : t('chat.roleStudent')}
      </span>

      <div
        className={`w-fit max-w-full px-3.5 py-2.5 text-[15px] leading-relaxed text-ink ${
          isUser
            ? isFailed
              ? 'border-2 border-[color:var(--alert)] bg-paper'
              : 'border border-ink bg-paper shadow-[1px_2px_0_var(--ink)]'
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

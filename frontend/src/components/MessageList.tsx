import { useEffect, useRef } from 'react'
import ChatBubble, { type UiMessage } from './ChatBubble'
import TypingIndicator from './TypingIndicator'

interface MessageListProps {
  messages: UiMessage[]
  isTyping: boolean
  onRetryMessage: (message: UiMessage) => void
  retryDisabled: boolean
  focusRetryMessageId?: string | null
}

export default function MessageList({
  messages,
  isTyping,
  onRetryMessage,
  retryDisabled,
  focusRetryMessageId = null,
}: MessageListProps) {
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = scrollRef.current
    if (!container) return
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    container.scrollTo({
      top: container.scrollHeight,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    })
  }, [messages.length, isTyping])

  // Announce only the latest incoming student message in a dedicated polite live region.
  const latestStudentMessage = [...messages]
    .reverse()
    .find((msg) => msg.role === 'student')

  return (
    <div
      ref={scrollRef}
      className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain py-4"
    >
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {latestStudentMessage?.content ?? ''}
      </div>

      {messages.map((message) => (
        <ChatBubble
          key={message.id}
          message={message}
          onRetry={onRetryMessage}
          retryDisabled={retryDisabled}
          focusRetry={message.id === focusRetryMessageId}
        />
      ))}

      {isTyping && <TypingIndicator />}
    </div>
  )
}

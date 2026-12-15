import { useEffect, useRef } from 'react'
import ChatBubble, { type UiMessage } from './ChatBubble'
import TypingIndicator from './TypingIndicator'

interface MessageListProps {
  messages: UiMessage[]
  isTyping: boolean
  onRetryMessage: (message: UiMessage) => void
  retryDisabled: boolean
}

export default function MessageList({
  messages,
  isTyping,
  onRetryMessage,
  retryDisabled,
}: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    bottomRef.current?.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'end',
    })
  }, [messages.length, isTyping])

  // Announce only the latest incoming student message in a dedicated polite live region.
  const latestStudentMessage = [...messages]
    .reverse()
    .find((msg) => msg.role === 'student')

  return (
    <div className="flex-1 space-y-4 py-4">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {latestStudentMessage?.content ?? ''}
      </div>

      {messages.map((message) => (
        <ChatBubble
          key={message.id}
          message={message}
          onRetry={onRetryMessage}
          retryDisabled={retryDisabled}
        />
      ))}

      {isTyping && <TypingIndicator />}
      <div ref={bottomRef} aria-hidden="true" />
    </div>
  )
}

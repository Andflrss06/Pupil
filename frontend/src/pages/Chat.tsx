import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  ApiError,
  finishSession,
  getErrorTranslationKey,
  getSession,
  sendMessage,
  type SessionDetailResponse,
  type SessionLanguage,
} from '../api/client'
import Composer from '../components/Composer'
import {
  DoodleErrorIcon,
  DoodleMicActiveIcon,
  DoodleMicIcon,
} from '../components/DoodleIcons'
import LanguageSwitcher from '../components/LanguageSwitcher'
import MessageList from '../components/MessageList'
import ThemeToggle from '../components/ThemeToggle'
import { type UiMessage } from '../components/ChatBubble'
import { useVoiceRecorder } from '../hooks/useVoiceRecorder'
import { buildProfileSentence } from '../lib/profile'
import { useSound } from '../lib/sound'

export default function Chat() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const initialIgnored = ((location.state as { materialsIgnored?: number } | null)?.materialsIgnored ?? 0)
  const [showIgnoredNotice, setShowIgnoredNotice] = useState(initialIgnored > 0)

  const [session, setSession] = useState<SessionDetailResponse | null>(null)
  const [messages, setMessages] = useState<UiMessage[]>([])
  const [turnCount, setTurnCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadErrorKey, setLoadErrorKey] = useState<string | null>(null)
  const [notFound, setNotFound] = useState(false)

  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [finishSlow, setFinishSlow] = useState(false)
  const [finishTimedOut, setFinishTimedOut] = useState(false)
  const [confirmingFinish, setConfirmingFinish] = useState(false)
  const [actionErrorKey, setActionErrorKey] = useState<string | null>(null)
  const finishTriggerRef = useRef<HTMLButtonElement>(null)
  const confirmFinishRef = useRef<HTMLButtonElement>(null)
  const finishPanelRef = useRef<HTMLDivElement>(null)
  const finishAbortRef = useRef<AbortController | null>(null)
  const { playSound } = useSound()

  useEffect(() => {
    if (confirmingFinish && !finishing) confirmFinishRef.current?.focus()
  }, [confirmingFinish, finishing])

  // The primary button becomes disabled while evaluating; keep focus inside
  // the confirmation panel so keyboard users are not dropped back to the page.
  useEffect(() => {
    if (finishing) finishPanelRef.current?.focus()
  }, [finishing])

  useEffect(() => {
    return () => finishAbortRef.current?.abort()
  }, [])

  const handleVoiceTranscript = useCallback((transcript: string) => {
    setDraft((prev) => (prev.trim() ? `${prev.trimEnd()} ${transcript}` : transcript))
  }, [])

  const {
    supported: voiceSupported,
    voiceState,
    levels: waveformLevels,
    errorKey: voiceErrorKey,
    toggleRecording,
  } = useVoiceRecorder({ onTranscript: handleVoiceTranscript })

  const loadSession = useCallback(async () => {
    if (!sessionId) {
      setNotFound(true)
      setLoading(false)
      return
    }
    setLoading(true)
    setLoadErrorKey(null)
    setNotFound(false)
    try {
      const data = await getSession(sessionId)
      setSession(data)
      setMessages(
        data.messages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          status: 'sent',
        })),
      )
      setTurnCount(data.turn_count)
    } catch (error) {
      if (error instanceof ApiError && (error.status === 404 || error.status === 403)) {
        setNotFound(true)
      } else {
        setLoadErrorKey(getErrorTranslationKey(error))
      }
    } finally {
      setLoading(false)
    }
  }, [sessionId])

  useEffect(() => {
    void loadSession()
  }, [loadSession])

  // Build the profile sentence in the session's own conversation language.
  const profileSentence = useMemo(() => {
    if (!session) return null
    const sessionT = i18n.getFixedT(session.language)
    return buildProfileSentence(session.trait_ids, sessionT, session.language)
  }, [session, i18n])

  async function submitContent(content: string, existingFailedId?: string) {
    if (!sessionId || sending || finishing) return
    const tempId = existingFailedId ?? `temp-${Date.now()}`

    playSound('iSend')
    setSending(true)
    setActionErrorKey(null)
    setConfirmingFinish(false)

    if (existingFailedId) {
      setMessages((prev) =>
        prev.map((m) => (m.id === existingFailedId ? { ...m, status: 'sending' } : m)),
      )
    } else {
      setMessages((prev) => [
        ...prev,
        { id: tempId, role: 'user', content, status: 'sending' },
      ])
      setDraft('')
    }

    try {
      const startedAt = performance.now()
      const reply = await sendMessage(sessionId, content)
      const remainingMs = 1500 - (performance.now() - startedAt)
      if (remainingMs > 0) {
        await new Promise((resolve) => window.setTimeout(resolve, remainingMs))
      }
      setMessages((prev) => [
        ...prev.map((m) => (m.id === tempId ? { ...m, status: 'sent' as const } : m)),
        {
          id: reply.id,
          role: reply.role,
          content: reply.content,
          status: 'sent' as const,
        },
      ])
      setTurnCount(reply.turn_count)
      playSound('chatAnswer')
    } catch (error) {
      setMessages((prev) =>
        prev.map((m) => (m.id === tempId ? { ...m, status: 'failed' } : m)),
      )
      // Keep the user's text in the composer so it is never lost on failure.
      if (!existingFailedId) {
        setDraft((current) => (current.trim().length === 0 ? content : current))
      }
      setActionErrorKey(getErrorTranslationKey(error))
    } finally {
      setSending(false)
    }
  }

  function handleSend() {
    const content = draft.trim()
    if (!content) return
    void submitContent(content)
  }

  function handleRetryMessage(message: UiMessage) {
    if (draft.trim() === message.content.trim()) {
      setDraft('')
    }
    void submitContent(message.content, message.id)
  }

  function cancelFinishConfirm() {
    setConfirmingFinish(false)
    setFinishSlow(false)
    setFinishTimedOut(false)
    window.requestAnimationFrame(() => finishTriggerRef.current?.focus())
  }

  async function handleFinish() {
    if (!sessionId || turnCount < 2 || sending || finishing) return
    setFinishing(true)
    setFinishSlow(false)
    setFinishTimedOut(false)
    setActionErrorKey(null)

    // The backend evaluates synchronously. Keep the wait visible, then stop
    // waiting after a generous limit so the page never hangs forever.
    const controller = new AbortController()
    finishAbortRef.current = controller
    const slowTimer = window.setTimeout(() => setFinishSlow(true), 12000)
    const timeoutTimer = window.setTimeout(() => controller.abort(), 90000)

    try {
      // Feedback explanations match the language chosen in the UI now;
      // the topic title itself stays exactly as entered.
      const locale = i18n.resolvedLanguage ?? 'en'
      const language: SessionLanguage = locale === 'es' || locale === 'hi' ? locale : 'en'
      await finishSession(sessionId, language, controller.signal)
      navigate(`/result/${sessionId}`, { state: { fromFinish: true } })
    } catch (error) {
      if (controller.signal.aborted) {
        setFinishTimedOut(true)
        setFinishing(false)
        window.requestAnimationFrame(() => confirmFinishRef.current?.focus())
      } else {
        setActionErrorKey(getErrorTranslationKey(error))
        setFinishing(false)
        setConfirmingFinish(false)
        window.requestAnimationFrame(() => finishTriggerRef.current?.focus())
      }
    } finally {
      window.clearTimeout(slowTimer)
      window.clearTimeout(timeoutTimer)
      finishAbortRef.current = null
    }
  }

  if (loading) {
    return (
      <main className="paper-grain min-h-dvh bg-paper">
        <div className="mx-auto flex min-h-dvh w-full max-w-sheet flex-col px-5 sm:px-8">
          <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-5">
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center text-[13px] font-semibold text-[color:var(--ink-muted)] underline decoration-1 underline-offset-4 hover:text-ink"
            >
              {t('chat.backHome')}
            </Link>
            <div className="flex flex-wrap items-center gap-3">
              <ThemeToggle />
              <LanguageSwitcher />
            </div>
          </header>
          <p className="mt-16 font-serif text-[15px] italic text-[color:var(--ink-muted)]">
            {t('chat.loading')}
          </p>
        </div>
      </main>
    )
  }

  if (notFound || loadErrorKey || !session) {
    return (
      <main className="paper-grain min-h-dvh bg-paper">
        <div className="mx-auto flex min-h-dvh w-full max-w-sheet flex-col px-5 sm:px-8">
          <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-5">
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center text-[13px] font-semibold text-[color:var(--ink-muted)] underline decoration-1 underline-offset-4 hover:text-ink"
            >
              {t('chat.backHome')}
            </Link>
            <div className="flex flex-wrap items-center gap-3">
              <ThemeToggle />
              <LanguageSwitcher />
            </div>
          </header>
          <div className="mt-14">
            <h1 className="text-[28px] font-bold leading-tight text-ink">
              {notFound ? t('chat.notFoundTitle') : t('chat.loadErrorTitle')}
            </h1>
            <div aria-hidden="true" className="title-rule" />
            <p className="mt-4 max-w-[24rem] text-[15px] leading-relaxed text-[color:var(--ink-muted)]">
              {notFound ? t('chat.notFoundBody') : t(loadErrorKey ?? 'errors.generic')}
            </p>
            {!notFound && (
              <div className="mt-8">
                <button
                  type="button"
                  onClick={() => void loadSession()}
                  className="inline-flex min-h-[44px] items-center border border-ink px-4 text-[14px] font-semibold text-ink"
                >
                  {t('chat.retry')}
                </button>
              </div>
            )}
          </div>
        </div>
      </main>
    )
  }

  const isFinished = session.status === 'finished'
  const canFinish = turnCount >= 2 && !sending && !finishing

  return (
    <main className="paper-grain h-dvh overflow-hidden bg-paper">
      <div className="mx-auto flex h-full min-h-0 w-full max-w-sheet flex-col px-5 sm:border-x sm:border-[color:var(--rule-soft)] sm:px-8">
        <header className="chat-header shrink-0 border-b border-[color:var(--rule)] pb-4 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center text-[13px] font-semibold text-[color:var(--ink-muted)] underline decoration-1 underline-offset-4 hover:text-ink"
            >
              {t('chat.backHome')}
            </Link>
            <div className="flex flex-wrap items-center gap-3">
              <ThemeToggle />
              <LanguageSwitcher />
            </div>
          </div>

          <h1 className="mt-2 break-words text-[26px] font-bold leading-[1.1] tracking-[-0.02em] text-ink sm:text-[32px]">
            {session.topic_title}
          </h1>
          <div aria-hidden="true" className="title-rule chat-title-rule" />

          {profileSentence && (
            <p className="chat-profile mt-2.5 font-serif text-[14.5px] italic leading-relaxed text-[color:var(--ink-muted)]">
              {profileSentence.text}
            </p>
          )}

          {showIgnoredNotice && initialIgnored > 0 && (
            <div
              role="status"
              className="mt-3 flex items-center justify-between gap-2 border border-[color:var(--rule)] bg-[color:var(--paper-raised)] px-3 py-2 text-[12.5px] text-[color:var(--ink-muted)]"
            >
              <span>{t('chat.materialsIgnored', { count: initialIgnored })}</span>
              <button
                type="button"
                onClick={() => setShowIgnoredNotice(false)}
                className="inline-flex min-h-[44px] shrink-0 items-center px-2 font-semibold text-ink underline decoration-1 underline-offset-4"
              >
                {t('chat.dismiss')}
              </button>
            </div>
          )}
        </header>

        <MessageList
          messages={messages}
          isTyping={sending}
          onRetryMessage={handleRetryMessage}
          retryDisabled={sending || finishing}
        />

        <footer className="chat-footer shrink-0 border-t border-[color:var(--rule)] bg-paper pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
          <div className="space-y-2.5">
            {(actionErrorKey || voiceErrorKey) && (
              <p
                role="alert"
                className="border border-[color:var(--alert)] bg-[color:var(--paper-raised)] px-3 py-2 text-[13px] leading-snug text-[color:var(--alert)]"
              >
                {t(actionErrorKey ?? voiceErrorKey ?? 'errors.generic')}
              </p>
            )}

            {isFinished ? (
              <div className="border border-[color:var(--rule)] bg-[color:var(--paper-raised)] p-3.5 shadow-[1px_2px_6px_var(--shadow-slip)]">
                <p className="font-serif text-[14.5px] italic text-ink">
                  {t('chat.alreadyFinished')}
                </p>
                <Link to={`/result/${session.id}`} className="start-button mt-3">
                  <span>{t('chat.viewResult')}</span>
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
            ) : confirmingFinish ? (
              <div
                ref={finishPanelRef}
                role="group"
                tabIndex={-1}
                aria-labelledby="finish-confirm-title"
                aria-describedby="finish-confirm-body"
                onKeyDown={(event) => {
                  if (event.key === 'Escape' && !finishing) {
                    event.preventDefault()
                    cancelFinishConfirm()
                  }
                }}
                className="border border-[color:var(--ink)] bg-[color:var(--paper-raised)] p-3"
              >
                <p
                  id="finish-confirm-title"
                  role={finishTimedOut ? 'alert' : undefined}
                  className="text-[14px] font-semibold leading-snug text-ink"
                >
                  {finishTimedOut ? t('chat.finishTimeoutTitle') : t('chat.finishConfirmTitle')}
                </p>
                <p
                  id="finish-confirm-body"
                  className="mt-1 text-[13px] leading-snug text-[color:var(--ink-muted)]"
                >
                  {finishTimedOut ? t('chat.finishTimeoutBody') : t('chat.finishConfirmBody')}
                </p>
                {finishing && finishSlow && (
                  <p
                    role="status"
                    className="mt-2 text-[12px] leading-snug text-[color:var(--ink-muted)]"
                  >
                    {t('chat.finishSlow')}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <button
                    ref={confirmFinishRef}
                    type="button"
                    onClick={() => void handleFinish()}
                    disabled={finishing}
                    aria-busy={finishing || undefined}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 border border-ink bg-transparent px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-[color:var(--rule-soft)] disabled:cursor-wait disabled:opacity-60"
                  >
                    <span>
                      {finishTimedOut
                        ? t('chat.finishRetry')
                        : finishing
                          ? t('chat.finishing')
                          : t('chat.finish')}
                    </span>
                    {finishing && (
                      <span className="inline-flex items-center gap-1" aria-hidden="true">
                        <span className="typing-dot h-1.5 w-1.5 rounded-full bg-ink" />
                        <span className="typing-dot typing-dot-2 h-1.5 w-1.5 rounded-full bg-ink" />
                        <span className="typing-dot typing-dot-3 h-1.5 w-1.5 rounded-full bg-ink" />
                      </span>
                    )}
                  </button>
                  {finishTimedOut ? (
                    <Link
                      to="/"
                      className="inline-flex min-h-[44px] items-center px-1 text-[13.5px] font-semibold text-[color:var(--ink-muted)] underline decoration-1 underline-offset-4 hover:text-ink"
                    >
                      {t('chat.backHome')}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={cancelFinishConfirm}
                      disabled={finishing}
                      className="inline-flex min-h-[44px] items-center px-1 text-[13.5px] font-semibold text-[color:var(--ink-muted)] underline decoration-1 underline-offset-4 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {t('chat.keepExplaining')}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                <Composer
                  value={draft}
                  onChange={setDraft}
                  onSend={handleSend}
                  disabled={sending || finishing}
                  isRecording={voiceState === 'recording'}
                  isTranscribing={voiceState === 'transcribing'}
                  waveformLevels={waveformLevels}
                  micSlot={
                    voiceSupported ? (
                      <button
                        type="button"
                        onClick={toggleRecording}
                        disabled={sending || finishing || voiceState === 'transcribing'}
                        aria-pressed={voiceState === 'recording'}
                        aria-label={
                          voiceState === 'recording'
                            ? t('voice.stop')
                            : voiceState === 'error'
                              ? t('voice.errorLabel')
                              : t('voice.start')
                        }
                        title={
                          voiceState === 'recording' ? t('voice.stop') : t('voice.start')
                        }
                        className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center border transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                          voiceState === 'error'
                            ? 'mic-shake border-[color:var(--alert)] text-[color:var(--alert)]'
                            : voiceState === 'recording'
                              ? 'border-ink bg-ink text-paper'
                              : 'border-[color:var(--rule)] text-ink hover:border-ink'
                        }`}
                      >
                        {voiceState === 'error' ? (
                          <DoodleErrorIcon />
                        ) : voiceState === 'recording' ? (
                          <DoodleMicActiveIcon />
                        ) : (
                          <DoodleMicIcon />
                        )}
                      </button>
                    ) : null
                  }
                />

                <div className="border-t border-[color:var(--rule)] pt-3">
                  <div className="flex flex-col gap-1.5">
                    <button
                      ref={finishTriggerRef}
                      type="button"
                      onClick={() => {
                        setFinishTimedOut(false)
                        setConfirmingFinish(true)
                      }}
                      disabled={!canFinish}
                      className="inline-flex min-h-[44px] w-full items-center justify-between gap-3 border border-ink bg-transparent px-4 text-left text-[14px] font-semibold leading-snug text-ink transition-colors hover:bg-[color:var(--rule-soft)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <span>{t('chat.finish')}</span>
                      <svg
                        aria-hidden="true"
                        width="18"
                        height="10"
                        viewBox="0 0 22 12"
                        fill="none"
                        className="shrink-0"
                      >
                        <path
                          d="M1 6h18.5M15 1.5 20 6l-5 4.5"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>

                    {turnCount < 2 && (
                      <p
                        aria-live="polite"
                        className="text-center text-[11.5px] leading-tight text-[color:var(--ink-muted)]"
                      >
                        {t('chat.finishHint', { remaining: 2 - turnCount })}
                      </p>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </footer>
      </div>
    </main>
  )
}

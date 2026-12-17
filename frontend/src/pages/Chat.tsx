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

const FINISH_SLOW_MS = 12000
const FINISH_TIMEOUT_MS = 90000
const FINISH_POLL_INTERVAL_MS = 5000
const FINISH_POLL_MAX_MS = 180000
const FINISH_POLL_REQUEST_MS = 10000
const FINISH_STATUS_CHECK_MS = 15000

type SessionStatusResult =
  | { kind: 'finished' | 'active' }
  | { kind: 'error'; error: unknown }
  | { kind: 'aborted' }

function isAlreadyFinishedError(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false
  const text = `${error.code} ${error.detail}`.toLowerCase()
  return (
    error.code === 'already_finished' ||
    error.code === 'session_finished' ||
    /already[\s_-]*(?:been[\s_-]*)?finish/.test(text) ||
    /(session|already)[\s_-]*finished/.test(text) ||
    (error.status === 409 && /finish/.test(text))
  )
}

async function requestSessionStatus(
  sessionId: string,
  parentSignal: AbortSignal,
  timeoutMs: number,
): Promise<SessionStatusResult> {
  if (parentSignal.aborted) return { kind: 'aborted' }
  const requestController = new AbortController()
  let timedOut = false
  const abortRequest = () => requestController.abort()
  parentSignal.addEventListener('abort', abortRequest, { once: true })
  const timeout = window.setTimeout(() => {
    timedOut = true
    requestController.abort()
  }, Math.max(1, timeoutMs))

  try {
    const current = await getSession(sessionId, requestController.signal)
    return { kind: current.status === 'finished' ? 'finished' : 'active' }
  } catch (error) {
    if (parentSignal.aborted) return { kind: 'aborted' }
    if (timedOut) {
      return { kind: 'error', error: new ApiError(0, 'network_error', 'Network error') }
    }
    return { kind: 'error', error }
  } finally {
    window.clearTimeout(timeout)
    parentSignal.removeEventListener('abort', abortRequest)
  }
}

function waitForPollDelay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve()
      return
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', handleAbort)
      resolve()
    }, ms)
    function handleAbort() {
      window.clearTimeout(timer)
      resolve()
    }
    signal.addEventListener('abort', handleAbort, { once: true })
  })
}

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
  const [finishPolling, setFinishPolling] = useState(false)
  const [finishTimedOut, setFinishTimedOut] = useState(false)
  const [confirmingFinish, setConfirmingFinish] = useState(false)
  const [actionErrorKey, setActionErrorKey] = useState<string | null>(null)
  const [failedMessageFocusId, setFailedMessageFocusId] = useState<string | null>(null)
  const finishTriggerRef = useRef<HTMLButtonElement>(null)
  const confirmFinishRef = useRef<HTMLButtonElement>(null)
  const finishPanelRef = useRef<HTMLDivElement>(null)
  const finishStatusRef = useRef<HTMLParagraphElement>(null)
  const finishAbortRef = useRef<AbortController | null>(null)
  const pollAbortRef = useRef<AbortController | null>(null)
  const finishRunIdRef = useRef(0)
  const loadingStatusRef = useRef<HTMLParagraphElement>(null)
  const errorHeadingRef = useRef<HTMLHeadingElement>(null)
  const chatHeadingRef = useRef<HTMLHeadingElement>(null)
  const retryingLoadRef = useRef(false)
  const focusedChatSessionRef = useRef<string | null>(null)
  const { playSound } = useSound()

  useEffect(() => {
    if (confirmingFinish && !finishing) confirmFinishRef.current?.focus()
  }, [confirmingFinish, finishing])

  // Keep focus on the live status inside the confirmation panel while the
  // primary button is disabled and evaluating.
  useEffect(() => {
    if (finishing) finishStatusRef.current?.focus()
  }, [finishing])

  useEffect(() => {
    return () => {
      finishRunIdRef.current += 1
      finishAbortRef.current?.abort()
      pollAbortRef.current?.abort()
    }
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

  useEffect(() => {
    let frame: number | undefined
    if (loading) {
      if (retryingLoadRef.current) {
        frame = window.requestAnimationFrame(() => loadingStatusRef.current?.focus())
      }
    } else if (notFound || loadErrorKey || !session) {
      retryingLoadRef.current = false
      frame = window.requestAnimationFrame(() => errorHeadingRef.current?.focus())
    } else if (focusedChatSessionRef.current !== sessionId) {
      retryingLoadRef.current = false
      focusedChatSessionRef.current = sessionId ?? null
      frame = window.requestAnimationFrame(() => chatHeadingRef.current?.focus())
    }
    return () => {
      if (frame !== undefined) window.cancelAnimationFrame(frame)
    }
  }, [loading, notFound, loadErrorKey, session, sessionId])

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
      setFailedMessageFocusId(null)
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
      setFailedMessageFocusId(null)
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
      setFailedMessageFocusId(tempId)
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
    setFinishPolling(false)
    setFinishTimedOut(false)
    window.requestAnimationFrame(() => finishTriggerRef.current?.focus())
  }

  async function pollForFinished(runId: number) {
    if (!sessionId || runId !== finishRunIdRef.current) return
    const pollController = new AbortController()
    pollAbortRef.current?.abort()
    pollAbortRef.current = pollController
    const startedAt = Date.now()
    const deadline = startedAt + FINISH_POLL_MAX_MS

    async function checkFinished(): Promise<boolean> {
      const remaining = deadline - Date.now()
      if (remaining <= 0) return false
      const result = await requestSessionStatus(
        sessionId!,
        pollController.signal,
        Math.min(FINISH_POLL_REQUEST_MS, remaining),
      )
      // A transient poll error just means "not confirmed yet".
      return result.kind === 'finished'
    }

    let finished = false
    try {
      finished = await checkFinished()
      while (
        !finished &&
        runId === finishRunIdRef.current &&
        !pollController.signal.aborted &&
        Date.now() < deadline
      ) {
        const remaining = deadline - Date.now()
        if (remaining <= 0) break
        await waitForPollDelay(
          Math.min(FINISH_POLL_INTERVAL_MS, remaining),
          pollController.signal,
        )
        if (runId !== finishRunIdRef.current || pollController.signal.aborted) return
        finished = await checkFinished()
      }
    } finally {
      if (pollAbortRef.current === pollController) pollAbortRef.current = null
    }

    if (runId !== finishRunIdRef.current || pollController.signal.aborted) return
    if (finished) {
      navigate(`/result/${sessionId}`, { state: { fromFinish: true } })
      return
    }

    setFinishPolling(false)
    setFinishing(false)
    setFinishTimedOut(true)
    window.requestAnimationFrame(() => confirmFinishRef.current?.focus())
  }

  async function beginFinish(checkStatusFirst: boolean) {
    if (!sessionId || sending || finishing) return
    if (!checkStatusFirst && turnCount < 2) return
    setFinishing(true)
    setFinishSlow(false)
    setFinishPolling(false)
    setFinishTimedOut(false)
    setActionErrorKey(null)
    const runId = ++finishRunIdRef.current

    if (checkStatusFirst) {
      const statusController = new AbortController()
      finishAbortRef.current = statusController
      let statusResult: SessionStatusResult = { kind: 'aborted' }
      try {
        statusResult = await requestSessionStatus(
          sessionId,
          statusController.signal,
          FINISH_STATUS_CHECK_MS,
        )
      } finally {
        if (finishAbortRef.current === statusController) finishAbortRef.current = null
      }
      if (runId !== finishRunIdRef.current || statusResult.kind === 'aborted') return
      if (statusResult.kind === 'error') {
        setActionErrorKey(getErrorTranslationKey(statusResult.error))
        setFinishing(false)
        setFinishTimedOut(true)
        window.requestAnimationFrame(() => confirmFinishRef.current?.focus())
        return
      }
      if (statusResult.kind === 'finished') {
        navigate(`/result/${sessionId}`, { state: { fromFinish: true } })
        return
      }
    }

    // The backend evaluates synchronously. Keep the wait visible, then stop
    // waiting after a generous limit so the page never hangs forever.
    const controller = new AbortController()
    finishAbortRef.current = controller
    const slowTimer = window.setTimeout(() => {
      if (runId === finishRunIdRef.current) setFinishSlow(true)
    }, FINISH_SLOW_MS)
    let timedOut = false
    const timeoutTimer = window.setTimeout(() => {
      timedOut = true
      controller.abort()
    }, FINISH_TIMEOUT_MS)

    let outcome: 'ok' | 'timeout' | 'error' | 'aborted' = 'ok'
    let caught: unknown = null
    try {
      await finishSession(sessionId, controller.signal)
    } catch (error) {
      if (runId !== finishRunIdRef.current) {
        outcome = 'aborted'
      } else if (isAlreadyFinishedError(error)) {
        outcome = 'ok'
      } else if (timedOut || controller.signal.aborted) {
        outcome = 'timeout'
      } else {
        outcome = 'error'
        caught = error
      }
    } finally {
      window.clearTimeout(slowTimer)
      window.clearTimeout(timeoutTimer)
      if (finishAbortRef.current === controller) finishAbortRef.current = null
    }

    if (runId !== finishRunIdRef.current || outcome === 'aborted') return
    if (outcome === 'ok') {
      navigate(`/result/${sessionId}`, { state: { fromFinish: true } })
      return
    }
    if (outcome === 'error') {
      setActionErrorKey(getErrorTranslationKey(caught))
      setFinishing(false)
      setConfirmingFinish(false)
      window.requestAnimationFrame(() => finishTriggerRef.current?.focus())
      return
    }

    // Timed out: first check whether the evaluation finished in the
    // background, then poll calmly for up to three minutes.
    setFinishSlow(false)
    setFinishPolling(true)
    await pollForFinished(runId)
  }

  function handleFinish() {
    if (finishTimedOut) {
      void beginFinish(true)
    } else {
      void beginFinish(false)
    }
  }

  function handleRetryLoad() {
    retryingLoadRef.current = true
    void loadSession()
  }

  if (loading) {
    return (
      <main className="paper-grain min-h-dvh bg-paper" aria-busy="true">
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
          <p
            ref={loadingStatusRef}
            role="status"
            aria-live="polite"
            aria-busy="true"
            tabIndex={-1}
            className="mt-16 font-serif text-[15px] italic text-[color:var(--ink-muted)]"
          >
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
            <h1
              ref={errorHeadingRef}
              tabIndex={-1}
              className="text-[28px] font-bold leading-tight text-ink"
            >
              {notFound ? t('chat.notFoundTitle') : t('chat.loadErrorTitle')}
            </h1>
            <div aria-hidden="true" className="title-rule" />
            <p
              role="alert"
              aria-live="assertive"
              className="mt-4 max-w-[24rem] text-[15px] leading-relaxed text-[color:var(--ink-muted)]"
            >
              {notFound ? t('chat.notFoundBody') : t(loadErrorKey ?? 'errors.generic')}
            </p>
            {!notFound && (
              <div className="mt-8">
                <button
                  type="button"
                  onClick={handleRetryLoad}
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

          <h1
            ref={chatHeadingRef}
            tabIndex={-1}
            className="mt-2 break-words text-[26px] font-bold leading-[1.1] tracking-[-0.02em] text-ink sm:text-[32px]"
          >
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
          focusRetryMessageId={failedMessageFocusId}
        />

        <footer className="chat-footer shrink-0 border-t border-[color:var(--rule)] bg-paper pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
          <div className="space-y-2.5">
            {(actionErrorKey || voiceErrorKey) && (
              <p
                role="alert"
                aria-live="assertive"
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
                  {finishPolling
                    ? t('chat.finishPollingTitle')
                    : finishTimedOut
                      ? t('chat.finishTimeoutTitle')
                      : t('chat.finishConfirmTitle')}
                </p>
                <p
                  id="finish-confirm-body"
                  className="mt-1 text-[13px] leading-snug text-[color:var(--ink-muted)]"
                >
                  {finishPolling
                    ? t('chat.finishPollingBody')
                    : finishTimedOut
                      ? t('chat.finishTimeoutBody')
                      : t('chat.finishConfirmBody')}
                </p>
                {finishing && (
                  <p
                    ref={finishStatusRef}
                    role="status"
                    aria-live="polite"
                    tabIndex={-1}
                    className={
                      finishSlow || finishPolling
                        ? 'mt-2 text-[12px] leading-snug text-[color:var(--ink-muted)]'
                        : 'sr-only'
                    }
                  >
                    {finishPolling
                      ? t('chat.finishPollingStatus')
                      : finishSlow
                        ? t('chat.finishSlow')
                        : t('chat.finishing')}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                  {!finishPolling && (
                    <button
                      ref={confirmFinishRef}
                      type="button"
                      onClick={handleFinish}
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
                  )}
                  {finishPolling || finishTimedOut ? (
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

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'

const MUTE_STORAGE_KEY = 'pupil.muted'

export type SoundName = 'uiClick' | 'iSend' | 'chatAnswer' | 'review'

const SOUND_PATHS: Record<SoundName, string> = {
  uiClick: '/sounds/uiClick.mp3',
  iSend: '/sounds/iSend.mp3',
  chatAnswer: '/sounds/chatAnswer.mp3',
  review: '/sounds/review.mp3',
}

interface SoundContextValue {
  muted: boolean
  toggleMute: () => void
  playSound: (name: SoundName) => void
}

const SoundContext = createContext<SoundContextValue | null>(null)

function readStoredMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

export function SoundProvider({ children }: { children: ReactNode }) {
  const [muted, setMuted] = useState(readStoredMuted)
  const mutedRef = useRef(muted)
  const audioPoolRef = useRef<Partial<Record<SoundName, HTMLAudioElement>>>({})

  useEffect(() => {
    mutedRef.current = muted
  }, [muted])

  const playSound = useCallback((name: SoundName) => {
    if (mutedRef.current) return
    try {
      let audio = audioPoolRef.current[name]
      if (!audio) {
        audio = new Audio(SOUND_PATHS[name])
        audio.preload = 'auto'
        audioPoolRef.current[name] = audio
      }
      audio.currentTime = 0
      void audio.play().catch(() => {
        // Ignore autoplay restrictions before user interaction.
      })
    } catch {
      // Audio playback is best-effort and never breaks the UI.
    }
  }, [])

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev
      mutedRef.current = next
      try {
        window.localStorage.setItem(MUTE_STORAGE_KEY, String(next))
      } catch {
        // Ignore storage errors in private mode.
      }
      if (!next) {
        // Play uiClick immediately when unmuting so the user gets tactile confirmation.
        playSound('uiClick')
      }
      return next
    })
  }, [playSound])

  // Global button/link click sound: plays uiClick on every control except Send (iSend).
  useEffect(() => {
    function handleDocumentClick(event: MouseEvent) {
      const target = event.target as HTMLElement | null
      if (!target) return
      const clickable = target.closest('button, a[href]') as HTMLElement | null
      if (!clickable) return
      if (clickable.hasAttribute('disabled') || clickable.getAttribute('aria-disabled') === 'true') {
        return
      }
      if (clickable.dataset.sound === 'send' || clickable.dataset.sound === 'none') {
        return
      }
      playSound('uiClick')
    }

    document.addEventListener('click', handleDocumentClick, true)
    return () => document.removeEventListener('click', handleDocumentClick, true)
  }, [playSound])

  return (
    <SoundContext.Provider value={{ muted, toggleMute, playSound }}>
      {children}
    </SoundContext.Provider>
  )
}

export function useSound(): SoundContextValue {
  const ctx = useContext(SoundContext)
  if (!ctx) {
    throw new Error('useSound must be used inside SoundProvider')
  }
  return ctx
}

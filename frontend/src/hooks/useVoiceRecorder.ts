import { useCallback, useEffect, useRef, useState } from 'react'
import { getErrorTranslationKey, transcribeAudio } from '../api/client'

export type VoiceState = 'idle' | 'recording' | 'transcribing' | 'error'

const BAR_COUNT = 28
const EMPTY_LEVELS = Array.from({ length: BAR_COUNT }, () => 0.08)

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return ''
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
  ]
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime
  }
  return ''
}

interface UseVoiceRecorderOptions {
  onTranscript: (text: string) => void
}

export function useVoiceRecorder({ onTranscript }: UseVoiceRecorderOptions) {
  const [voiceState, setVoiceState] = useState<VoiceState>('idle')
  const [levels, setLevels] = useState<number[]>(EMPTY_LEVELS)
  const [errorKey, setErrorKey] = useState<string | null>(null)

  const streamRef = useRef<MediaStream | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const audioCtxRef = useRef<AudioContext | null>(null)
  const rafRef = useRef<number | null>(null)
  const errorTimerRef = useRef<number | null>(null)

  const supported =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'

  const cleanupAudio = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {})
      audioCtxRef.current = null
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop()
      }
      streamRef.current = null
    }
    setLevels(EMPTY_LEVELS)
  }, [])

  const triggerError = useCallback((key: string) => {
    setErrorKey(key)
    setVoiceState('error')
    try {
      navigator.vibrate?.(120)
    } catch {
      // Ignore if vibration is unsupported.
    }
    if (errorTimerRef.current !== null) {
      window.clearTimeout(errorTimerRef.current)
    }
    errorTimerRef.current = window.setTimeout(() => {
      setVoiceState('idle')
      errorTimerRef.current = null
    }, 1800)
  }, [])

  useEffect(() => {
    return () => {
      if (errorTimerRef.current !== null) {
        window.clearTimeout(errorTimerRef.current)
      }
      cleanupAudio()
    }
  }, [cleanupAudio])

  const startRecording = useCallback(async () => {
    if (!supported || voiceState === 'recording' || voiceState === 'transcribing') return
    setErrorKey(null)

    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      triggerError('errors.mic_permission')
      return
    }

    streamRef.current = stream
    chunksRef.current = []

    const mimeType = pickSupportedMimeType()
    let recorder: MediaRecorder
    try {
      recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream)
    } catch {
      cleanupAudio()
      triggerError('errors.mic_unsupported')
      return
    }

    recorderRef.current = recorder

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        chunksRef.current.push(event.data)
      }
    }

    recorder.onstop = async () => {
      const blobType = recorder.mimeType || mimeType || 'audio/webm'
      const audioBlob = new Blob(chunksRef.current, { type: blobType })
      cleanupAudio()

      if (audioBlob.size < 256) {
        triggerError('errors.transcription_unclear')
        return
      }

      setVoiceState('transcribing')
      try {
        const res = await transcribeAudio(audioBlob)
        const text = res.text.trim()
        if (!text) {
          triggerError('errors.transcription_unclear')
          return
        }
        onTranscript(text)
        setVoiceState('idle')
      } catch (error) {
        const mapped = getErrorTranslationKey(error)
        triggerError(mapped === 'errors.generic' ? 'errors.transcription_unclear' : mapped)
      }
    }

    // Live waveform via Web Audio API AnalyserNode.
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      const ctx = new AudioCtx()
      audioCtxRef.current = ctx
      const source = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 64
      analyser.smoothingTimeConstant = 0.72
      source.connect(analyser)

      const freqData = new Uint8Array(analyser.frequencyBinCount)
      const half = BAR_COUNT / 2

      const tick = () => {
        analyser.getByteFrequencyData(freqData)
        const next: number[] = new Array(BAR_COUNT).fill(0.08)
        for (let i = 0; i < half; i += 1) {
          const bin = freqData[Math.min(i + 1, freqData.length - 1)] / 255
          // Center-weighted symmetry so the wave peaks in the middle like the reference.
          const centerWeight = 1 - (i / half) * 0.45
          const amp = Math.max(0.08, Math.min(1, bin * 1.35 * centerWeight))
          next[half - 1 - i] = amp
          next[half + i] = amp
        }
        setLevels(next)
        rafRef.current = requestAnimationFrame(tick)
      }
      rafRef.current = requestAnimationFrame(tick)
    } catch {
      // Waveform is visual enhancement; recording still works without AudioContext.
    }

    recorder.start()
    setVoiceState('recording')
  }, [cleanupAudio, onTranscript, supported, triggerError, voiceState])

  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current
    if (recorder && recorder.state === 'recording') {
      recorder.stop()
    }
  }, [])

  const toggleRecording = useCallback(() => {
    if (voiceState === 'recording') {
      stopRecording()
    } else if (voiceState === 'idle' || voiceState === 'error') {
      void startRecording()
    }
  }, [startRecording, stopRecording, voiceState])

  return {
    supported,
    voiceState,
    levels,
    errorKey,
    toggleRecording,
  }
}

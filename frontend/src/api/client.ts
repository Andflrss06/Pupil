import { getDeviceId } from '../lib/device'

const API_BASE_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') || 'http://localhost:8000'

export type SessionLanguage = 'en' | 'es' | 'hi'

export interface TraitOptionDto {
  id: string
  label: string
  conflicts: string[]
  featured: boolean
}

export interface TraitCategoryDto {
  id: 'age_level' | 'interest' | 'accessibility' | 'personality'
  label: string
  min: number
  max: number
  options: TraitOptionDto[]
}

export interface TraitsResponseDto {
  categories: TraitCategoryDto[]
  max_total: number
}

export interface MaterialUploadResponse {
  id: string
  filename: string
  kind: 'document' | 'presentation' | 'text' | 'image' | 'audio'
  status: string
  char_count: number
  error_code: string | null
}

export interface SessionMaterial {
  id: string
  filename: string
  kind: 'document' | 'presentation' | 'text' | 'image' | 'audio'
  used: boolean
}

export interface SessionCreateRequest {
  topic_title: string
  source_text: string | null
  language: SessionLanguage
  trait_ids: string[]
  material_ids?: string[]
}

export interface SessionCreateResponse {
  id: string
  device_id: string
  topic_title: string
  source_text: string | null
  source_kind: string
  language: SessionLanguage
  trait_ids: string[]
  status: 'active' | 'finished'
  turn_count: number
  created_at: string
  finished_at: string | null
  first_message: string
  materials?: SessionMaterial[]
  materials_ignored?: number
}

export interface SessionListItem {
  id: string
  device_id: string
  topic_title: string
  source_kind: string
  language: SessionLanguage
  trait_ids: string[]
  status: 'active' | 'finished'
  turn_count: number
  created_at: string
  finished_at: string | null
  score_total: number | null
  materials_count: number
}

export interface ChatMessage {
  id: string
  session_id: string
  role: 'user' | 'student'
  content: string
  created_at: string
}

export interface MessageReplyResponse extends ChatMessage {
  turn_count: number
}

export interface Evaluation {
  id: string
  session_id: string
  score_total: number
  score_clarity: number
  score_accuracy: number
  score_analogies: number
  score_adaptation: number
  strengths: string[]
  gaps: string[]
  summary: string
  suggested_next: string | null
  created_at: string
}

export interface EvaluationTranslation {
  language: SessionLanguage
  strengths: string[]
  gaps: string[]
  summary: string
  suggested_next: string | null
}

export interface SessionDetailResponse {
  id: string
  device_id: string
  topic_title: string
  source_text: string | null
  source_kind: string
  language: SessionLanguage
  trait_ids: string[]
  status: 'active' | 'finished'
  turn_count: number
  created_at: string
  finished_at: string | null
  messages: ChatMessage[]
  evaluation: Evaluation | null
  materials?: SessionMaterial[]
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly detail: string

  constructor(status: number, code: string, detail: string) {
    super(detail)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.detail = detail
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('X-Device-Id', getDeviceId())
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
    })
  } catch {
    throw new ApiError(0, 'network_error', 'Network error')
  }

  if (!response.ok) {
    let code = 'unknown_error'
    let detail = response.statusText || 'Request failed'
    try {
      const data = (await response.json()) as { detail?: unknown; code?: unknown }
      if (typeof data.code === 'string' && data.code) {
        code = data.code
      } else if (response.status === 429) {
        code = 'ai_rate_limited'
      } else if (response.status === 404 || response.status === 403) {
        code = 'session_not_found'
      }
      if (typeof data.detail === 'string') {
        detail = data.detail
      }
    } catch {
      if (response.status === 404 || response.status === 403) {
        code = 'session_not_found'
      }
    }
    throw new ApiError(response.status, code, detail)
  }

  return (await response.json()) as T
}

export function getTraits(lang: SessionLanguage): Promise<TraitsResponseDto> {
  return request<TraitsResponseDto>(`/api/traits?lang=${encodeURIComponent(lang)}`)
}

export function listSessions(): Promise<SessionListItem[]> {
  return request<SessionListItem[]>('/api/sessions')
}

export function createSession(body: SessionCreateRequest): Promise<SessionCreateResponse> {
  return request<SessionCreateResponse>('/api/sessions', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function restartSession(sessionId: string): Promise<SessionCreateResponse> {
  return request<SessionCreateResponse>(`/api/sessions/${encodeURIComponent(sessionId)}/restart`, {
    method: 'POST',
  })
}

export function uploadMaterial(file: File): Promise<MaterialUploadResponse> {
  const form = new FormData()
  form.append('file', file)
  return request<MaterialUploadResponse>('/api/materials', {
    method: 'POST',
    body: form,
  })
}

export function deleteMaterial(materialId: string): Promise<{ deleted: boolean }> {
  return request<{ deleted: boolean }>(`/api/materials/${encodeURIComponent(materialId)}`, {
    method: 'DELETE',
  })
}

export function transcribeAudio(audioBlob: Blob): Promise<{ text: string }> {
  const form = new FormData()
  const ext = audioBlob.type.includes('mp4')
    ? 'm4a'
    : audioBlob.type.includes('ogg')
      ? 'ogg'
      : 'webm'
  form.append('file', audioBlob, `recording.${ext}`)
  return request<{ text: string }>('/api/transcribe', {
    method: 'POST',
    body: form,
  })
}

export function getSession(sessionId: string, signal?: AbortSignal): Promise<SessionDetailResponse> {
  return request<SessionDetailResponse>(`/api/sessions/${encodeURIComponent(sessionId)}`, { signal })
}

export function sendMessage(sessionId: string, content: string): Promise<MessageReplyResponse> {
  return request<MessageReplyResponse>(`/api/sessions/${encodeURIComponent(sessionId)}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content }),
  })
}

export function finishSession(
  sessionId: string,
  signal?: AbortSignal,
): Promise<Evaluation> {
  return request<Evaluation>(`/api/sessions/${encodeURIComponent(sessionId)}/finish`, {
    method: 'POST',
    signal,
  })
}

/** Split text into pieces under MyMemory's ~500-char per-request limit. */
function chunkForMyMemory(text: string, limit = 450): string[] {
  if (text.length <= limit) return [text]
  const chunks: string[] = []
  let rest = text
  while (rest.length > limit) {
    let cut = rest.lastIndexOf(' ', limit)
    if (cut < limit * 0.5) cut = limit
    chunks.push(rest.slice(0, cut).trim())
    rest = rest.slice(cut).trim()
  }
  if (rest) chunks.push(rest)
  return chunks
}

/** Fetch the evaluation prose in the requested language (browser providers, then backend). */
export async function translateEvaluation(
  sessionId: string,
  lang: SessionLanguage,
  sourceEvaluation?: {
    sourceLang: SessionLanguage
    strengths: string[]
    gaps: string[]
    summary: string
    suggested_next: string | null
  },
): Promise<EvaluationTranslation> {
  const cacheKey = `pupil.eval_tr.${sessionId}.${lang}`
  try {
    const cached = window.localStorage.getItem(cacheKey)
    if (cached) {
      const parsed = JSON.parse(cached) as EvaluationTranslation | null
      if (parsed && typeof parsed.summary === 'string' && Array.isArray(parsed.strengths)) {
        return parsed
      }
    }
  } catch {
    // Ignore localStorage or malformed cache errors.
  }

  const saveCache = (result: EvaluationTranslation): EvaluationTranslation => {
    try {
      window.localStorage.setItem(cacheKey, JSON.stringify(result))
    } catch {
      // Ignore localStorage errors.
    }
    return result
  }

  // 1) Browser-side Google Translate gtx (uses user's own IP, no API key).
  if (sourceEvaluation && sourceEvaluation.sourceLang !== lang) {
    const sep = '\n|||\n'
    const texts: string[] = [
      sourceEvaluation.summary,
      ...sourceEvaluation.strengths,
      ...sourceEvaluation.gaps,
    ]
    if (sourceEvaluation.suggested_next) {
      texts.push(sourceEvaluation.suggested_next)
    }

    const buildFromParts = (parts: string[]): EvaluationTranslation => {
      const pick = (idx: number, fallback: string) =>
        parts[idx] && parts[idx].length > 0 ? parts[idx] : fallback
      const sStart = 1
      const gStart = sStart + sourceEvaluation.strengths.length
      const nIdx = gStart + sourceEvaluation.gaps.length
      return saveCache({
        language: lang,
        summary: pick(0, sourceEvaluation.summary),
        strengths: sourceEvaluation.strengths.map((item, i) => pick(sStart + i, item)),
        gaps: sourceEvaluation.gaps.map((gap, i) => pick(gStart + i, gap)),
        suggested_next: sourceEvaluation.suggested_next
          ? pick(nIdx, sourceEvaluation.suggested_next)
          : null,
      })
    }

    try {
      const url =
        `https://translate.googleapis.com/translate_a/single?client=gtx` +
        `&sl=${encodeURIComponent(sourceEvaluation.sourceLang)}` +
        `&tl=${encodeURIComponent(lang)}` +
        `&dt=t&q=${encodeURIComponent(texts.join(sep))}`
      const res = await fetch(url)
      if (res.ok) {
        const data = (await res.json()) as [[string, ...unknown[]][]]
        const joined = Array.isArray(data?.[0])
          ? data[0].map((seg) => (typeof seg?.[0] === 'string' ? seg[0] : '')).join('')
          : ''
        if (joined.trim()) {
          const parts = joined.split('|||').map((p) => p.trim())
          if (parts.length === texts.length) {
            return buildFromParts(parts)
          }
        }
      }
    } catch {
      // Fall through to MyMemory.
    }

    // 2) Browser-side MyMemory fallback (500-char limit per request).
    try {
      let anySuccess = false
      const mmParts = await Promise.all(
        texts.map(async (txt) => {
          const chunks = chunkForMyMemory(txt)
          const translatedChunks = await Promise.all(
            chunks.map(async (chunk) => {
              const mmUrl =
                `https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunk)}` +
                `&langpair=${encodeURIComponent(sourceEvaluation.sourceLang)}|${encodeURIComponent(lang)}`
              const r = await fetch(mmUrl)
              if (!r.ok) return null
              const json = (await r.json()) as {
                responseData?: { translatedText?: string }
                responseStatus?: number | string
              }
              const status = json?.responseStatus
              if (status !== undefined && Number(status) !== 200) return null
              const translated = json?.responseData?.translatedText?.trim()
              if (!translated) return null
              anySuccess = true
              return translated
            }),
          )
          if (translatedChunks.some((chunk) => chunk === null)) return txt
          return translatedChunks.join(' ').trim() || txt
        }),
      )
      if (anySuccess) {
        return buildFromParts(mmParts)
      }
    } catch {
      // Fall through to backend endpoint.
    }
  }

  // 3) Backend fallback (deep-translator; no Gemini).
  try {
    const backendRes = await request<EvaluationTranslation>(
      `/api/sessions/${encodeURIComponent(sessionId)}/evaluation/translate?lang=${encodeURIComponent(lang)}`,
      { method: 'POST' },
    )
    return saveCache(backendRes)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404 && error.detail === 'Not Found') {
      throw new ApiError(404, 'ai_unavailable', 'Translation endpoint not available yet')
    }
    throw error
  }
}

/** Map backend error codes and network failures to i18n keys under `errors.*`. */
export function getErrorTranslationKey(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'too_few_turns':
        return 'errors.too_few_turns'
      case 'ai_rate_limited':
        return 'errors.ai_rate_limited'
      case 'ai_unavailable':
        return 'errors.ai_unavailable'
      case 'ai_bad_output':
        return 'errors.ai_bad_output'
      case 'network_error':
        return 'errors.network'
      case 'session_not_found':
        return 'errors.session_not_found'
      case 'too_many_files':
        return 'errors.too_many_files'
      case 'file_too_large':
        return 'errors.file_too_large'
      case 'unsupported_file_type':
        return 'errors.unsupported_file_type'
      case 'extraction_failed':
        return 'errors.extraction_failed'
      case 'transcription_unclear':
        return 'errors.transcription_unclear'
      default:
        return 'errors.generic'
    }
  }
  return 'errors.network'
}

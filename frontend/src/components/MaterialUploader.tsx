import { useEffect, useRef, useState, type DragEvent } from 'react'
import { useTranslation } from 'react-i18next'
import {
  deleteMaterial,
  getErrorTranslationKey,
  uploadMaterial,
  type MaterialUploadResponse,
} from '../api/client'

export const MAX_MATERIAL_FILES = 5
export const MAX_MATERIAL_BYTES = 15 * 1024 * 1024

const ACCEPTED_EXTENSIONS = new Set([
  'pdf',
  'docx',
  'pptx',
  'txt',
  'md',
  'jpg',
  'jpeg',
  'png',
  'webp',
  'mp3',
  'wav',
  'm4a',
  'ogg',
  'webm',
  'flac',
])

const ACCEPT_ATTR =
  '.pdf,.docx,.pptx,.txt,.md,.jpg,.jpeg,.png,.webp,.mp3,.wav,.m4a,.ogg,.webm,.flac'

export interface UploadedMaterialItem {
  localId: string
  file: File
  filename: string
  sizeBytes: number
  status: 'uploading' | 'ready' | 'failed'
  serverId?: string
  kind?: MaterialUploadResponse['kind']
  errorKey?: string
}

interface MaterialUploaderProps {
  items: UploadedMaterialItem[]
  onChange: React.Dispatch<React.SetStateAction<UploadedMaterialItem[]>>
}

function formatSize(bytes: number, locale: string): string {
  const fmt = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`
  }
  return `${fmt.format(bytes / (1024 * 1024))} MB`
}

function hasAcceptedExtension(filename: string): boolean {
  const ext = filename.split('.').pop()?.toLowerCase() ?? ''
  return ACCEPTED_EXTENSIONS.has(ext)
}

export default function MaterialUploader({ items, onChange }: MaterialUploaderProps) {
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage ?? 'en'
  const inputRef = useRef<HTMLInputElement>(null)
  const dragDepthRef = useRef(0)

  const [isDraggingOver, setIsDraggingOver] = useState(false)
  const [validationErrorKey, setValidationErrorKey] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')

  // Prevent browser from opening files dropped outside the dropzone.
  useEffect(() => {
    function preventWindowDrop(event: globalThis.DragEvent) {
      event.preventDefault()
    }
    window.addEventListener('dragover', preventWindowDrop)
    window.addEventListener('drop', preventWindowDrop)
    return () => {
      window.removeEventListener('dragover', preventWindowDrop)
      window.removeEventListener('drop', preventWindowDrop)
    }
  }, [])

  async function startUpload(localId: string, file: File) {
    try {
      const res = await uploadMaterial(file)
      onChange((prev) =>
        prev.map((item) =>
          item.localId === localId
            ? {
                ...item,
                status: 'ready',
                serverId: res.id,
                kind: res.kind,
                errorKey: undefined,
              }
            : item,
        ),
      )
      setAnnouncement(t('materials.announcedReady', { name: file.name }))
    } catch (error) {
      const errorKey = getErrorTranslationKey(error)
      onChange((prev) =>
        prev.map((item) =>
          item.localId === localId ? { ...item, status: 'failed', errorKey } : item,
        ),
      )
      setAnnouncement(t('materials.announcedFailed', { name: file.name }))
    }
  }

  function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return
    setValidationErrorKey(null)

    const incoming = Array.from(fileList)
    let availableSlots = MAX_MATERIAL_FILES - items.length
    const accepted: UploadedMaterialItem[] = []

    for (const file of incoming) {
      if (availableSlots <= 0) {
        setValidationErrorKey('errors.too_many_files')
        break
      }
      if (!hasAcceptedExtension(file.name)) {
        setValidationErrorKey('errors.unsupported_file_type')
        continue
      }
      if (file.size > MAX_MATERIAL_BYTES) {
        setValidationErrorKey('errors.file_too_large')
        continue
      }
      availableSlots -= 1
      accepted.push({
        localId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        filename: file.name,
        sizeBytes: file.size,
        status: 'uploading',
      })
    }

    if (accepted.length === 0) return

    onChange((prev) => [...prev, ...accepted])
    for (const item of accepted) {
      setAnnouncement(t('materials.announcedUploading', { name: item.filename }))
      void startUpload(item.localId, item.file)
    }
  }

  function handleDragEnter(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault()
    event.stopPropagation()
    dragDepthRef.current += 1
    setIsDraggingOver(true)
  }

  function handleDragOver(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault()
    event.stopPropagation()
  }

  function handleDragLeave(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault()
    event.stopPropagation()
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
    if (dragDepthRef.current === 0) {
      setIsDraggingOver(false)
    }
  }

  function handleDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault()
    event.stopPropagation()
    dragDepthRef.current = 0
    setIsDraggingOver(false)
    handleFiles(event.dataTransfer?.files ?? null)
  }

  function handleRetry(item: UploadedMaterialItem) {
    onChange((prev) =>
      prev.map((entry) =>
        entry.localId === item.localId
          ? { ...entry, status: 'uploading', errorKey: undefined }
          : entry,
      ),
    )
    setAnnouncement(t('materials.announcedUploading', { name: item.filename }))
    void startUpload(item.localId, item.file)
  }

  async function handleRemove(item: UploadedMaterialItem) {
    setValidationErrorKey(null)
    onChange((prev) => prev.filter((entry) => entry.localId !== item.localId))
    if (item.serverId) {
      try {
        await deleteMaterial(item.serverId)
      } catch {
        // Already removed from UI; stale unattached materials are cleaned up on startup.
      }
    }
  }

  return (
    <details className="group mt-6 mb-4 border-t border-[color:var(--rule)] pt-3">
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 [&::-webkit-details-marker]:hidden">
        <h2 id="materials-heading" className="text-[13.5px] font-semibold leading-snug text-ink">
          {t('materials.heading')}
        </h2>
        <span className="flex items-center gap-2">
          <span className="tnum text-[10.5px] text-[color:var(--ink-muted)]">
            {t('materials.count', { count: items.length, max: MAX_MATERIAL_FILES })}
          </span>
          <svg
            aria-hidden="true"
            width="12"
            height="8"
            viewBox="0 0 12 8"
            fill="none"
            className="shrink-0 text-[color:var(--ink-muted)] transition-transform duration-200 group-open:rotate-180"
          >
            <path
              d="M1.5 1.5 6 6l4.5-4.5"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </summary>

      <div className="mt-1">
        <input
          ref={inputRef}
          id="materials-file-input"
          type="file"
          multiple
          accept={ACCEPT_ATTR}
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            handleFiles(event.target.files)
            event.target.value = ''
          }}
          className="sr-only"
        />

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          aria-describedby="materials-helper"
          className={`flex min-h-[76px] w-full flex-col items-start justify-center px-3.5 py-3 text-left transition-colors ${
            isDraggingOver
              ? 'border-2 border-solid border-ink bg-[color:var(--highlight-wash)]'
              : 'border border-dashed border-[color:var(--ink-muted)] bg-[color:var(--paper-raised)] hover:border-ink'
          }`}
        >
          <span className="text-[13.5px] font-semibold leading-snug text-ink">
            {isDraggingOver ? t('materials.dropNow') : t('materials.dropPrompt')}
          </span>
          <span className="mt-0.5 text-[12px] leading-snug text-[color:var(--ink-muted)]">
            {t('materials.typesHint')}
          </span>
        </button>

        <p id="materials-helper" className="mt-1.5 text-[11.5px] leading-snug text-[color:var(--ink-muted)]">
          {t('materials.helper')}
        </p>

        {validationErrorKey && (
          <p role="alert" className="mt-1.5 text-[12.5px] text-[color:var(--alert)]">
            {t(validationErrorKey)}
          </p>
        )}

        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {announcement}
        </div>

        {items.length > 0 && (
          <ul className="mt-2.5 space-y-2" aria-label={t('materials.listLabel')}>
            {items.map((item) => (
              <li
                key={item.localId}
                className={`flex flex-wrap items-center justify-between gap-2 border px-3 py-2 ${
                  item.status === 'failed'
                    ? 'border-[color:var(--alert)] bg-paper'
                    : 'border-[color:var(--rule)] bg-[color:var(--paper-raised)]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[13.5px] font-medium text-ink">{item.filename}</p>
                  <p className="tnum text-[11.5px] text-[color:var(--ink-muted)]">
                    {item.kind ? `${t(`materials.kind.${item.kind}`)} · ` : ''}
                    {formatSize(item.sizeBytes, locale)} ·{' '}
                    {item.status === 'uploading' && t('materials.statusUploading')}
                    {item.status === 'ready' && t('materials.statusReady')}
                    {item.status === 'failed' && (
                      <span className="text-[color:var(--alert)]">
                        {t(item.errorKey ?? 'errors.extraction_failed')}
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-1">
                  {item.status === 'failed' && (
                    <button
                      type="button"
                      onClick={() => handleRetry(item)}
                      aria-label={t('materials.retryFile', { name: item.filename })}
                      className="inline-flex min-h-[44px] items-center px-2.5 text-[12.5px] font-semibold text-ink underline decoration-2 underline-offset-4"
                    >
                      {t('chat.retry')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleRemove(item)}
                    aria-label={t('materials.removeFile', { name: item.filename })}
                    className="inline-flex min-h-[44px] items-center px-2.5 text-[12.5px] text-[color:var(--ink-muted)] underline decoration-1 underline-offset-4 hover:text-ink"
                  >
                    {t('materials.remove')}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  )
}

const STORAGE_KEY = 'pupil_device_id'

let memoryFallbackId: string | null = null

function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  // Fallback RFC 4122 v4 generator for older contexts without crypto.randomUUID.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const rand = Math.floor(Math.random() * 16)
    const value = char === 'x' ? rand : (rand & 0x3) | 0x8
    return value.toString(16)
  })
}

/**
 * Returns the persistent anonymous device UUID for this browser.
 * Stored in localStorage (wrapped in try/catch) with an in-memory fallback.
 */
export function getDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(STORAGE_KEY)
    if (existing) return existing
    const created = generateUuidV4()
    window.localStorage.setItem(STORAGE_KEY, created)
    return created
  } catch {
    if (!memoryFallbackId) {
      memoryFallbackId = generateUuidV4()
    }
    return memoryFallbackId
  }
}

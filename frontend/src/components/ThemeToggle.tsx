import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

// One key, one class on <html>: index.html also reads this before the app paints.
const STORAGE_KEY = 'pupil.theme'

type Theme = 'dark' | 'light'

function storedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === 'dark' || value === 'light' ? value : null
  } catch {
    // Private mode: fall back to the system preference.
    return null
  }
}

function systemPrefersDark(): boolean {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  } catch {
    return false
  }
}

function initialDark(): boolean {
  // The inline script in index.html paints the class before React mounts.
  if (document.documentElement.classList.contains('dark')) return true
  const stored = storedTheme()
  return stored ? stored === 'dark' : systemPrefersDark()
}

function paint(dark: boolean) {
  const root = document.documentElement
  root.classList.toggle('dark', dark)
  root.style.colorScheme = dark ? 'dark' : 'light'
}

export default function ThemeToggle() {
  const { t } = useTranslation()
  const [dark, setDark] = useState(initialDark)

  // Follow the system while the visitor has not picked a theme themselves.
  useEffect(() => {
    let media: MediaQueryList
    try {
      media = window.matchMedia('(prefers-color-scheme: dark)')
    } catch {
      return
    }

    function onChange(event: MediaQueryListEvent) {
      if (storedTheme()) return
      paint(event.matches)
      setDark(event.matches)
    }

    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  const toggle = useCallback(() => {
    const next = !dark
    paint(next)
    try {
      localStorage.setItem(STORAGE_KEY, next ? 'dark' : 'light')
    } catch {
      // The theme still applies for this visit.
    }
    setDark(next)
  }, [dark])

  const label = dark ? t('theme.toLight') : t('theme.toDark')

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      className="-ml-3 inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[color:var(--ink-muted)] transition-colors hover:text-ink"
    >
      <svg width="19" height="19" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        {dark ? (
          // Sun: the next click returns to light paper.
          <>
            <circle cx="10" cy="10" r="3.4" stroke="currentColor" strokeWidth="1.5" />
            <path
              d="M10 1.7v2.2M10 16.1v2.2M1.7 10h2.2M16.1 10h2.2M4.1 4.1l1.6 1.6M14.3 14.3l1.6 1.6M15.9 4.1l-1.6 1.6M5.7 14.3l-1.6 1.6"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </>
        ) : (
          // Moon: the next click turns the poster over to its night side.
          <path
            d="M10 2.5a5 5 0 0 0 7.5 7.5 7.5 7.5 0 1 1-7.5-7.5Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        )}
      </svg>
    </button>
  )
}

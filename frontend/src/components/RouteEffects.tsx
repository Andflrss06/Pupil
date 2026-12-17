import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

function titleKeyFor(pathname: string): string {
  if (pathname === '/new') return 'pageTitles.new'
  if (pathname.startsWith('/chat/')) return 'pageTitles.chat'
  if (pathname.startsWith('/result/')) return 'pageTitles.result'
  return 'pageTitles.home'
}

/** Keeps document.title and keyboard focus in step with SPA route changes. */
export default function RouteEffects() {
  const location = useLocation()
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage ?? 'en'
  const previousPathRef = useRef<string | null>(null)

  useEffect(() => {
    document.title = t(titleKeyFor(location.pathname))
  }, [location.pathname, t, language])

  useEffect(() => {
    // Only move focus when the route actually changes. A refresh should not
    // steal focus (and paint a focus ring) onto the page heading.
    if (previousPathRef.current === null) {
      previousPathRef.current = location.pathname
      return
    }
    if (previousPathRef.current === location.pathname) return
    previousPathRef.current = location.pathname

    const frame = window.requestAnimationFrame(() => {
      const main = document.querySelector('main')
      if (!main) return
      const heading = main.querySelector('h1')
      const target = heading ?? main
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
      target.focus({ preventScroll: false })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [location.pathname])

  return null
}

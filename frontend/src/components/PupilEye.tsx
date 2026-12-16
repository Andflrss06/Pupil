import { useEffect, useId, useRef, useState } from 'react'

/** How far the pupil can travel from centre, in the SVG's own units. */
const LOOK_X = 9
const LOOK_Y = 6.5

/**
 * The landing-page mark: the hand-drawn Pupil eye (art: `imgs/pupil-eye.svg`).
 * The pupil follows a mouse or pen across the page, the lids blink on an
 * unhurried random beat, and the eye casts a soft shadow that leans away from
 * the pointer.
 *
 * All motion is skipped when the reader asks for reduced motion. The eye
 * inherits `currentColor`, so it is ink on paper and paper on ink at night.
 */
export default function PupilEye({ className = '' }: { className?: string }) {
  const ref = useRef<SVGSVGElement>(null)
  const frame = useRef<number | null>(null)
  const target = useRef({ x: 0, y: 0 })
  const [look, setLook] = useState({ x: 0, y: 0 })
  const [blinking, setBlinking] = useState(false)
  const shadowId = `eye-shadow-${useId().replace(/:/g, '')}`

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const reset = () => {
      target.current = { x: 0, y: 0 }
      setLook({ x: 0, y: 0 })
    }

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      const eye = ref.current
      if (!eye) return

      const rect = eye.getBoundingClientRect()
      const centreX = rect.left + rect.width / 2
      const centreY = rect.top + rect.height / 2

      target.current = {
        x: Math.max(-1, Math.min(1, (event.clientX - centreX) / (window.innerWidth / 2))),
        y: Math.max(-1, Math.min(1, (event.clientY - centreY) / (window.innerHeight / 2))),
      }

      if (frame.current === null) {
        frame.current = requestAnimationFrame(() => {
          frame.current = null
          setLook(target.current)
        })
      }
    }

    const onLeave = (event: MouseEvent) => {
      if (!event.relatedTarget) reset()
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('blur', reset)
    document.documentElement.addEventListener('mouseleave', onLeave)

    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('blur', reset)
      document.documentElement.removeEventListener('mouseleave', onLeave)
      if (frame.current !== null) cancelAnimationFrame(frame.current)
    }
  }, [])

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let blinkTimer = 0
    let openTimer = 0

    const scheduleBlink = () => {
      blinkTimer = window.setTimeout(
        () => {
          setBlinking(true)
          openTimer = window.setTimeout(() => {
            setBlinking(false)
            scheduleBlink()
          }, 90)
        },
        2600 + Math.random() * 3400,
      )
    }

    scheduleBlink()

    return () => {
      window.clearTimeout(blinkTimer)
      window.clearTimeout(openTimer)
    }
  }, [])

  const pupil = `translate(${look.x * LOOK_X}px, ${look.y * LOOK_Y}px)`
  // Day: a cast shadow that leans away from the pointer. Night: the shift
  // collapses to 0, so the same layer becomes a centred paper glow.
  const castShadow = `translate(calc(${look.x * -6}px * var(--eye-shadow-shift)), calc(${look.y * -3 + 1.5}px * var(--eye-shadow-shift)))`

  return (
    <svg
      ref={ref}
      viewBox="0 4 120 103"
      role="presentation"
      aria-hidden="true"
      focusable="false"
      className={`overflow-visible ${className}`}
    >
      <defs>
        <filter id={shadowId} x="-15%" y="-15%" width="130%" height="130%">
          <feGaussianBlur stdDeviation="4.2" />
        </filter>
      </defs>

      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
        filter={`url(#${shadowId})`}
        style={{
          color: 'var(--shadow-eye)',
          transformBox: 'view-box',
          transformOrigin: '60px 68px',
          transform: `${castShadow} scaleY(${blinking ? 0.05 : 1})`,
          transition: 'transform 120ms ease-out',
        }}
      >
        <path d="M9 72 C24 46 48 38 64 38 C88 38 104 56 111 68" />
        <path d="M8 68 C26 94 56 100 70 98 C90 96 104 82 112 68" />
        <path d="M31 49 Q27 38 22 28" />
        <path d="M64 37 Q65 25 63 13" />
        <path d="M94 47 Q100 38 108 30" />
        <ellipse
          cx="62"
          cy="67"
          rx="14"
          ry="15"
          fill="currentColor"
          stroke="none"
          style={{
            transform: pupil,
            transition: 'transform 140ms ease-out',
          }}
        />
      </g>

      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{
          transformBox: 'view-box',
          transformOrigin: '60px 68px',
          transform: `scaleY(${blinking ? 0.05 : 1})`,
          transition: 'transform 80ms ease-in-out',
        }}
      >
        <path d="M9 72 C24 46 48 38 64 38 C88 38 104 56 111 68" />
        <path d="M8 68 C26 94 56 100 70 98 C90 96 104 82 112 68" />
        <path d="M31 49 Q27 38 22 28" />
        <path d="M64 37 Q65 25 63 13" />
        <path d="M94 47 Q100 38 108 30" />
        <ellipse
          cx="62"
          cy="67"
          rx="14"
          ry="15"
          fill="currentColor"
          stroke="none"
          style={{
            transform: pupil,
            transition: 'transform 140ms ease-out',
          }}
        />
      </g>
    </svg>
  )
}

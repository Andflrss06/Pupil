/**
 * Hand-drawn doodle-style SVG icons matching the thick, rounded ink aesthetic.
 */

export function DoodleSoundOnIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M4.2 9.8c0-.6.4-1 1-1h2.7l4.6-3.7c.6-.5 1.5 0 1.5.8v12.2c0 .8-.9 1.3-1.5.8L7.9 15.2H5.2c-.6 0-1-.4-1-1V9.8Z"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M17.2 8.7c1.1 1.1 1.4 2.1 1.4 3.3s-.4 2.3-1.4 3.4"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <path
        d="M19.8 6.4c1.6 1.6 2.1 3.4 2.1 5.6s-.6 4-2.1 5.6"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function DoodleSoundOffIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M4.2 9.8c0-.6.4-1 1-1h2.7l4.6-3.7c.6-.5 1.5 0 1.5.8v12.2c0 .8-.9 1.3-1.5.8L7.9 15.2H5.2c-.6 0-1-.4-1-1V9.8Z"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M17.2 9.4l4.1 5.1M21.3 9.4l-4.1 5.1"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function DoodleMicIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M12 3.4c-1.8 0-3.1 1.3-3.1 3.2v4.9c0 1.9 1.3 3.2 3.1 3.2s3.1-1.3 3.1-3.2V6.6c0-1.9-1.3-3.2-3.1-3.2Z"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.3 11.4c0 3.2 2.4 5.5 5.7 5.5s5.7-2.3 5.7-5.5"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <path
        d="M12 17v3.6M8.7 20.6h6.6"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function DoodleMicActiveIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle
        cx="12"
        cy="12"
        r="8.8"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <rect
        x="8.7"
        y="8.7"
        width="6.6"
        height="6.6"
        rx="1.4"
        fill="currentColor"
      />
    </svg>
  )
}

export function DoodleErrorIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M12 3.6c4.8 0 8.5 3.6 8.5 8.4s-3.7 8.4-8.5 8.4-8.5-3.6-8.5-8.4 3.7-8.4 8.5-8.4Z"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <path
        d="M12 7.8v5.4"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle cx="12" cy="16.6" r="1.4" fill="currentColor" />
    </svg>
  )
}

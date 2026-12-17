import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: 'var(--paper)',
        'paper-raised': 'var(--paper-raised)',
        ink: 'var(--ink)',
        'ink-muted': 'var(--ink-muted)',
        'ink-faint': 'var(--ink-faint)',
        spine: 'var(--spine)',
        highlight: 'var(--highlight)',
        alert: 'var(--alert)',
      },
      fontFamily: {
        sans: ['Inter', '"Noto Sans Devanagari"', 'system-ui', 'sans-serif'],
        serif: ['"Tiro Devanagari Hindi"', 'Georgia', 'serif'],
        display: ['Solway', 'Georgia', 'serif'],
      },
      maxWidth: {
        sheet: '38rem',
      },
    },
  },
  plugins: [],
} satisfies Config

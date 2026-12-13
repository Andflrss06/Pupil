import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

interface ChatState {
  topic?: string
  sentence?: string | null
}

export default function Chat() {
  const { t } = useTranslation()
  const { state } = useLocation()
  const { topic, sentence } = (state ?? {}) as ChatState

  return (
    <main className="paper-grain min-h-dvh bg-paper">
      <div className="mx-auto flex min-h-dvh w-full max-w-sheet flex-col px-5 sm:px-8">
        <header className="pt-7">
          <span className="stamp">{t('chat.title')}</span>
          <h1 className="mt-4 text-[30px] font-bold leading-[1.08] tracking-[-0.02em] text-ink">
            {topic || t('new.topicPlaceholder')}
          </h1>
          <div aria-hidden="true" className="title-rule" />
        </header>

        <div className="mt-8">
          <p className="text-[9.5px] font-bold uppercase tracking-[0.17em] text-spine">
            {t('new.sayBack')}
          </p>
          <p className="mt-2 max-w-[24rem] font-serif text-[17px] leading-relaxed text-ink">
            {sentence}
          </p>
        </div>

        <div className="mt-auto pb-10 pt-12">
          <p className="max-w-[22rem] text-[13px] leading-relaxed text-[color:var(--ink-muted)]">
            {t('chat.next')}
          </p>
          <Link
            to="/new"
            className="mt-4 inline-flex min-h-[44px] items-center text-[14px] font-semibold text-ink underline decoration-2 underline-offset-4"
          >
            {t('chat.back')}
          </Link>
        </div>
      </div>
    </main>
  )
}

import { useTranslation } from 'react-i18next'
import { type Evaluation } from '../api/client'

interface ScoreCardProps {
  evaluation: Evaluation
}

export default function ScoreCard({ evaluation }: ScoreCardProps) {
  const { t } = useTranslation()

  const subScores = [
    { key: 'accuracy', label: t('result.scoreAccuracy'), value: evaluation.score_accuracy },
    { key: 'clarity', label: t('result.scoreClarity'), value: evaluation.score_clarity },
    { key: 'analogies', label: t('result.scoreAnalogies'), value: evaluation.score_analogies },
    { key: 'adaptation', label: t('result.scoreAdaptation'), value: evaluation.score_adaptation },
  ]

  return (
    <section
      aria-labelledby="result-score-heading"
      className="score-reveal relative border border-[color:var(--rule)] bg-[color:var(--paper-raised)] px-4 pb-5 pt-4 shadow-[1px_2px_6px_var(--shadow-slip)]"
    >
      <span aria-hidden="true" className="slip-tape" />

      <div className="flex items-start justify-between gap-3 border-b border-[color:var(--rule)] pb-3">
        <div className="min-w-0">
          <h2 id="result-score-heading" className="text-[16px] font-semibold leading-snug text-ink">
            {t('result.totalScore')}
          </h2>
          <p className="mt-1 text-[13px] leading-snug text-[color:var(--ink-muted)]">
            {t('result.scoreMeaning')}
          </p>
        </div>
        <p className="tnum shrink-0 text-[44px] font-bold leading-none tracking-[-0.03em] text-ink">
          {evaluation.score_total}
          <span className="ml-1 text-[16px] font-normal text-[color:var(--ink-muted)]">
            / 100
          </span>
        </p>
      </div>

      <p className="sr-only">
        {t('result.scoreAnnouncement', { score: evaluation.score_total })}
      </p>

      <div className="mt-4 space-y-3">
        {subScores.map((item) => (
          <div key={item.key}>
            <div className="flex items-baseline justify-between gap-2 text-[13.5px]">
              <span className="font-medium text-ink">{item.label}</span>
              <span className="tnum text-[13px] font-semibold text-ink">
                {item.value} / 100
              </span>
            </div>
            <div
              role="progressbar"
              aria-label={item.label}
              aria-valuenow={item.value}
              aria-valuemin={0}
              aria-valuemax={100}
              className="mt-1.5 h-2 w-full bg-[color:var(--rule-soft)]"
            >
              <div
                className="score-bar-fill h-full bg-ink"
                style={{ width: `${Math.max(0, Math.min(100, item.value))}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

import { useTranslation } from 'react-i18next'
import { useSound } from '../lib/sound'
import { DoodleSoundOffIcon, DoodleSoundOnIcon } from './DoodleIcons'

export default function MuteToggle() {
  const { t } = useTranslation()
  const { muted, toggleMute } = useSound()
  const label = muted ? t('sound.unmute') : t('sound.mute')

  return (
    <button
      type="button"
      onClick={toggleMute}
      data-sound="none"
      aria-pressed={muted}
      aria-label={label}
      title={label}
      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[color:var(--ink-muted)] transition-colors hover:text-ink"
    >
      {muted ? <DoodleSoundOffIcon /> : <DoodleSoundOnIcon />}
    </button>
  )
}

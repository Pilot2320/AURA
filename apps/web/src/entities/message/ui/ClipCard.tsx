import { formatCompact } from '@/shared/lib'
import { Icon } from '@/shared/ui'

export function ClipCard({
  title,
  durationSec,
  views,
}: {
  title: string
  durationSec: number
  views: number
}) {
  const dur = `${Math.floor(durationSec / 60)}:${String(durationSec % 60).padStart(2, '0')}`
  return (
    <div className="clip surface-soft">
      <div className="clip__thumb">
        <button type="button" className="clip__play chamfer" aria-label="Смотреть клип">
          <Icon name="play" size={18} />
        </button>
        <span className="clip__dur">{dur}</span>
      </div>
      <div className="clip__info">
        <b>{title}</b>
        <span>{formatCompact(views)} просмотров</span>
      </div>
    </div>
  )
}

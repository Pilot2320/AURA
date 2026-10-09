import { cn } from '@/shared/lib'
import { Emblem } from './Emblem'

interface LogoLoaderProps {
  /** Что грузим — для скринридера и подписи под эмблемой */
  label?: string
  size?: number
  /** На весь экран поверх всего (старт приложения, переходы) */
  fullscreen?: boolean
  className?: string
}

/**
 * Загрузка с логотипом: эмблема дышит, глаза светятся, по клинку бегает блик, под ней — стальная полоса.
 * Тот же вид у заставки в index.html, поэтому переход от неё к приложению незаметен.
 */
export function LogoLoader({
  label = 'Загрузка',
  size = 150,
  fullscreen = false,
  className,
}: LogoLoaderProps) {
  return (
    <div
      className={cn('logo-loader', fullscreen && 'logo-loader--full', className)}
      role="status"
      aria-live="polite"
    >
      <div className="logo-loader__emblem">
        <Emblem size={size} alive gleamEvery={0.9} />
      </div>
      <span className="logo-loader__bar" aria-hidden="true">
        <i className="logo-loader__glint" />
      </span>
      <span className="logo-loader__label">{label}</span>
    </div>
  )
}

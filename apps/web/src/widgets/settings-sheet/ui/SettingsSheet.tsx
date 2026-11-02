import { AnimatePresence, LayoutGroup, m as motion } from 'motion/react'
import { type ReactNode, useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { dur, ease, spring } from '@/shared/lib/motion'
import { GlassPanel, Icon, type IconName } from '@/shared/ui'
import './SettingsSheet.css'
import { useOverlay } from '@/shared/lib/overlay'

export interface SheetSection<T extends string> {
  id: T
  label: string
  icon: IconName
}

interface SettingsSheetProps<T extends string> {
  /** «Настройки» или название клана */
  title: string
  /** Строка под заголовком: ник, «клан · 12 участников» */
  subtitle?: ReactNode
  /** Знак слева от заголовка: аватар или тег клана */
  badge?: ReactNode
  sections: ReadonlyArray<SheetSection<T>>
  active: T
  onSelect: (id: T) => void
  onClose: () => void
  /** Подвал колонки разделов: версия, выход */
  footer?: ReactNode
  children: ReactNode
}

/**
 * Настройки поверх приложения: объёмная стеклянная плита, разделы слева, содержимое справа.
 * Фон и сцена клана видны сквозь стекло. Esc и клик мимо закрывают, фокус возвращается туда, откуда открыли.
 * На телефоне — во весь экран, разделы лентой сверху.
 */
export function SettingsSheet<T extends string>({
  title,
  subtitle,
  badge,
  sections,
  active,
  onSelect,
  onClose,
  footer,
  children,
}: SettingsSheetProps<T>) {
  const titleId = useId()
  const card = useRef<HTMLDivElement>(null)
  const current = sections.find((s) => s.id === active)
  const activeItem = useRef<HTMLButtonElement>(null)
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])

  // На телефоне разделы — лента с прокруткой: открытый раздел всегда в поле зрения
  // biome-ignore lint/correctness/useExhaustiveDependencies: active — прокрутить при смене раздела
  useEffect(() => {
    activeItem.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [active])

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    if (!card.current?.contains(document.activeElement)) card.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !e.defaultPrevented && closeRef.current()
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      opener?.focus?.({ preventScroll: true })
    }
  }, [])

  useOverlay()

  return createPortal(
    <div className="sheet" data-no-card>
      <motion.button
        type="button"
        tabIndex={-1}
        aria-label="Закрыть настройки"
        className="sheet__backdrop"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, transition: { duration: dur.base } }}
      />
      <motion.div
        ref={card}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="sheet__frame"
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1, transition: spring.soft }}
        exit={{ opacity: 0, y: 16, scale: 0.98, transition: { duration: dur.base, ease: ease.out } }}
      >
        {/* Без преломления: окно плотное, а карта преломления под 1040×760 и пересчёт размытия при появлении тормозили */}
        <GlassPanel corners className="sheet__card glass-volume" glass={{ refraction: 0 }}>
          <nav className="sheet__nav" aria-label="Разделы настроек">
            <header className="sheet__head">
              {badge}
              <div className="sheet__titles">
                <h2 id={titleId} className="sheet__title">
                  {title}
                </h2>
                {subtitle && <p className="sheet__subtitle">{subtitle}</p>}
              </div>
            </header>
            <LayoutGroup id="settings-nav">
              <ul className="sheet__sections">
                {sections.map((s) => {
                  const on = s.id === active
                  return (
                    <li key={s.id}>
                      <button
                        ref={on ? activeItem : undefined}
                        type="button"
                        className="sheet__section"
                        aria-current={on ? 'page' : undefined}
                        onClick={() => onSelect(s.id)}
                      >
                        {/* Подсветка одна на все разделы — переезжает пружиной, как вкладки каналов */}
                        {on && (
                          <motion.span
                            layoutId="settings-active"
                            className="sheet__plate"
                            transition={spring.snappy}
                          />
                        )}
                        <Icon name={s.icon} size={17} />
                        <span>{s.label}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </LayoutGroup>
            {footer && <footer className="sheet__foot">{footer}</footer>}
          </nav>

          <section className="sheet__content" aria-labelledby={`${titleId}-section`}>
            <header className="sheet__content-head">
              <h2 id={`${titleId}-section`} className="sheet__section-title">
                {current?.label}
              </h2>
              <button
                type="button"
                className="icon-btn sheet__close"
                aria-label="Закрыть"
                title="Закрыть (Esc)"
                onClick={onClose}
              >
                <Icon name="close" size={18} />
              </button>
            </header>
            <div className="sheet__scroll">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={active}
                  className="sheet__body"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: dur.base, ease: ease.out } }}
                  exit={{ opacity: 0, transition: { duration: dur.fast } }}
                >
                  {children}
                </motion.div>
              </AnimatePresence>
            </div>
          </section>
        </GlassPanel>
      </motion.div>
    </div>,
    document.body,
  )
}

import { AnimatePresence, LayoutGroup, m as motion } from 'motion/react'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { dur, ease, spring } from '@/shared/lib/motion'
import { matchesSettings } from '@/shared/lib/settings'
import { GlassPanel, Icon, type IconName, Select } from '@/shared/ui'
import './SettingsSheet.css'
import { useOverlay } from '@/shared/lib/overlay'
import { SettingsDraftScope } from './SettingsDraftScope'

export interface SheetSection<T extends string> {
  id: T
  label: string
  icon: IconName
  description?: string
  keywords?: string
  group?: string
  saving?: string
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
  searchable?: boolean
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
  searchable = false,
  onSelect,
  onClose,
  footer,
  children,
}: SettingsSheetProps<T>) {
  const titleId = useId()
  const card = useRef<HTMLDivElement>(null)
  const current = sections.find((s) => s.id === active)
  const [query, setQuery] = useState('')
  const filtered = sections.filter((section) => matchesSettings(section, query))
  const select = (id: T) => {
    setQuery('')
    onSelect(id)
  }
  const activeItem = useRef<HTMLButtonElement>(null)
  const contentScroll = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])

  // На телефоне разделы — лента с прокруткой: открытый раздел всегда в поле зрения
  // biome-ignore lint/correctness/useExhaustiveDependencies: active — прокрутить при смене раздела
  useEffect(() => {
    activeItem.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    if (contentScroll.current) contentScroll.current.scrollTop = 0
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
        <GlassPanel className="sheet__card glass-volume" glass={{ refraction: 0 }}>
          <nav
            className="sheet__nav"
            data-searchable={searchable || undefined}
            data-searching={!!query.trim() || undefined}
            aria-label="Разделы настроек"
          >
            <header className="sheet__head">
              {badge}
              <div className="sheet__titles">
                <h2 id={titleId} className="sheet__title">
                  {title}
                </h2>
                {subtitle && <p className="sheet__subtitle">{subtitle}</p>}
              </div>
            </header>
            {searchable && (
              <>
                <label className="sheet__search">
                  <Icon name="search" size={16} />
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Найти настройку…"
                    aria-label="Поиск настроек"
                  />
                </label>
                <div className="sheet__picker">
                  <Select
                    value={active}
                    options={sections.map((section) => ({ value: section.id, label: section.label }))}
                    onChange={select}
                    aria-label="Раздел настроек"
                  />
                </div>
              </>
            )}
            <LayoutGroup id="settings-nav">
              <ul className="sheet__sections" aria-label={query.trim() ? 'Найденные настройки' : undefined}>
                {filtered.map((s, index) => {
                  const on = s.id === active
                  return (
                    <li key={s.id}>
                      {s.group && s.group !== filtered[index - 1]?.group && (
                        <p className="sheet__group">{s.group}</p>
                      )}
                      <button
                        ref={on ? activeItem : undefined}
                        type="button"
                        className="sheet__section"
                        aria-current={on ? 'page' : undefined}
                        onClick={() => select(s.id)}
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
              {query.trim() && !filtered.length && (
                <p className="sheet__empty" role="status">
                  Ничего не найдено. Примеры поиска — «микрофон», «тема», «пароль».
                </p>
              )}
            </LayoutGroup>
            {footer && <footer className="sheet__foot">{footer}</footer>}
          </nav>

          <section className="sheet__content" aria-labelledby={`${titleId}-section`}>
            <header className="sheet__content-head">
              <div className="sheet__content-heading">
                <h2 id={`${titleId}-section`} className="sheet__section-title">
                  {current?.label}
                </h2>
                {current?.description && <p className="sheet__description">{current.description}</p>}
                {current?.saving && <p className="sheet__save-hint">{current.saving}</p>}
              </div>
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
            <div ref={contentScroll} className="sheet__scroll">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={active}
                  className="sheet__body"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: dur.base, ease: ease.out } }}
                  exit={{ opacity: 0, transition: { duration: dur.fast } }}
                >
                  <SettingsDraftScope>{children}</SettingsDraftScope>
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

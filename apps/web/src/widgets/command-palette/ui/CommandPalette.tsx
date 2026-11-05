import type { Message } from '@aura/contracts'
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { AnimatePresence, m as motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { channelQueries } from '@/entities/channel'
import { dmQueries } from '@/entities/dm'
import { guildQueries } from '@/entities/guild'
import { plainText } from '@/entities/message'
import { useSession } from '@/entities/session'
import { shopQueries } from '@/entities/shop'
import { isTeam, userQueries, useUserMap } from '@/entities/user'
import { useAppearance } from '@/features/appearance-settings'
import { spring } from '@/shared/lib/motion'
import { useOverlay } from '@/shared/lib/overlay'
import { usePalette } from '@/shared/lib/palette'
import { settingsSections, useSettingsNav } from '@/shared/lib/settings'
import { Icon, type IconName } from '@/shared/ui'
import { type PaletteGroup, type PaletteItem, rank } from '../model/rank'
import './CommandPalette.css'

const groupIcon: Record<PaletteGroup, IconName> = {
  Каналы: 'hash',
  Кланы: 'shield',
  Люди: 'user',
  Сообщения: 'chat',
  Команды: 'sliders',
  Разделы: 'grid',
  Настройки: 'settings',
}

/** Сообщения ищем, начиная с этой длины запроса — иначе совпадает почти всё */
const MESSAGE_QUERY_MIN = 3

/**
 * Палитра Ctrl K (⌘K на Mac): каналы всех кланов, кланы, люди, сообщения в уже загруженных каналах и команды
 * (тема, настройки, эфир, новый клан). Стрелки выбирают, Enter выполняет, Esc закрывает.
 */
export function CommandPalette() {
  const open = usePalette((s) => s.open)
  const { toggle, hide } = usePalette.getState()

  // Ctrl K / ⌘K — по физической клавише K: работает и в русской раскладке
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.code === 'KeyK') {
        e.preventDefault()
        toggle()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggle])

  useOverlay(open)
  return createPortal(
    <AnimatePresence>{open && <Palette key="palette" onClose={hide} />}</AnimatePresence>,
    document.body,
  )
}

function Palette({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const { data: guilds = [] } = useQuery(guildQueries.list())
  const channelLists = useQueries({ queries: guilds.map((g) => channelQueries.byGuild(g.id)) })
  const { data: dms = [] } = useQuery(dmQueries.all())
  const users = useUserMap()
  const appearance = useAppearance()
  const settings = useSettingsNav()
  const uid = useSession((s) => s.user?.id ?? '')
  const capabilities = useQuery(shopQueries.capabilities(uid))
  const me = useQuery(userQueries.me())
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)

  const go = (href: string) => () => void navigate({ href })
  const currentGuild = guilds.find((g) => pathname.startsWith(`/g/${g.id}`))

  const items: PaletteItem[] = []
  const channelInfo = new Map<string, { to: string; label: string }>()
  guilds.forEach((g, i) => {
    items.push({
      id: `guild-${g.id}`,
      group: 'Кланы',
      title: g.name,
      subtitle: g.short,
      run: go(`/g/${g.id}`),
    })
    for (const c of channelLists[i]?.data ?? []) {
      const to = c.kind === 'voice' ? `/g/${g.id}/v/${c.id}` : `/g/${g.id}/c/${c.id}`
      channelInfo.set(c.id, { to, label: `#${c.name} · ${g.name}` })
      items.push({
        id: `channel-${c.id}`,
        group: 'Каналы',
        title: c.name,
        subtitle: c.kind === 'voice' ? `голосовой · ${g.name}` : g.name,
        icon: c.kind === 'voice' ? 'volume' : undefined,
        run: go(to),
      })
    }
  })
  // Поиска по всем игрокам нет намеренно: написать или добавить в друзья можно, только зная ник.
  // Лички — только с теми, с кем переписка уже есть (ниже)
  for (const d of dms) {
    channelInfo.set(d.id, {
      to: `/home/dm/${d.userId}`,
      label: `лично · ${users.get(d.userId)?.nickname ?? ''}`,
    })
  }

  // Команды
  const command = (id: string, title: string, keywords: string, run: () => void) =>
    items.push({ id: `cmd-${id}`, group: 'Команды', title, keywords, run })
  command(
    'theme',
    appearance.theme === 'dark' ? 'Светлая тема' : 'Тёмная тема',
    'тема оформление light dark',
    appearance.toggleTheme,
  )
  command(
    'glass',
    appearance.reduceTransparency ? 'Вернуть прозрачность' : 'Уменьшить прозрачность',
    'стекло прозрачность',
    appearance.toggleTransparency,
  )
  for (const section of settingsSections) {
    if (section.id === 'moderation' && (!me.data || !isTeam(me.data))) continue
    if (section.id === 'shop-admin' && !capabilities.data?.manageShop) continue
    items.push({
      id: `settings-${section.id}`,
      group: 'Настройки',
      title: section.label,
      subtitle: section.description,
      icon: section.icon,
      keywords: `настройки ${section.keywords}`,
      run: () => settings.openUser(section.id),
    })
  }
  items.push(
    {
      id: 'section-shop',
      group: 'Разделы',
      title: 'Магазин',
      subtitle: 'Купить предмет за Ауроны',
      keywords: 'каталог покупка купить',
      icon: 'gem',
      run: go('/shop'),
    },
    {
      id: 'section-inventory',
      group: 'Разделы',
      title: 'Мои предметы · инвентарь',
      subtitle: 'Надеть предмет, сменить тему, скрыть питомца',
      keywords:
        'настройки управление питомец питомцы питомца показать скрыть отключить надеть снять купленные экипировка',
      icon: 'crown',
      run: go('/shop?tab=inventory'),
    },
    {
      id: 'section-cases',
      group: 'Разделы',
      title: 'Кейсы',
      subtitle: 'Состав и открытие кейсов',
      keywords: 'кейс награда выпадение',
      icon: 'gem',
      run: go('/shop?tab=cases'),
    },
    {
      id: 'section-appearance',
      group: 'Разделы',
      title: 'Галерея оформления',
      subtitle: 'Предпросмотр тем, рамок и аватаров',
      keywords: 'примерка темы рамки аватары рассмотреть',
      icon: 'palette',
      run: go('/shop/appearance'),
    },
    {
      id: 'section-pets',
      group: 'Разделы',
      title: 'Галерея питомцев',
      subtitle: 'Коллекции, рисунки, движения и голоса',
      keywords: 'персонажи питомец питомцы паки посмотреть',
      icon: 'heart',
      run: go('/shop/collection'),
    },
  )
  command('friends', 'Друзья и лички', 'главная домой', go('/home'))
  command('new', 'Создать клан или вступить', 'новый клан приглашение код', go('/new'))
  command('live', 'Эфиры', 'стримы трансляции twitch смотреть каталог', go('/live'))
  command('golive', 'Начать эфир', 'стрим эфир трансляция выйти в эфир', go('/live/new'))
  if (currentGuild) {
    command('clan', `Настройки клана — ${currentGuild.name}`, 'клан значок баннер название', () =>
      settings.openGuild(),
    )
  }

  // Сообщения — только в уже загруженных каналах (поиска по серверу у сервиса нет)
  const q = query.trim().toLowerCase()
  if (q.length >= MESSAGE_QUERY_MIN) {
    for (const [key, list] of qc.getQueriesData<Message[]>({ queryKey: ['messages'] })) {
      const channelId = String(key[1])
      const where = channelInfo.get(channelId)
      if (!where) continue
      for (const m of list ?? []) {
        const text = plainText(m.text)
        if (!text.toLowerCase().includes(q)) continue
        items.push({
          id: `msg-${m.id}`,
          group: 'Сообщения',
          title: text.length > 80 ? `${text.slice(0, 80)}…` : text,
          subtitle: `${users.get(m.authorId)?.nickname ?? ''} · ${where.label}`,
          keywords: text,
          run: go(where.to),
        })
      }
    }
  }

  const results = rank(items, query)
  const current = Math.min(active, results.length - 1)

  const runItem = (item: PaletteItem | undefined) => {
    if (!item) return
    onClose()
    item.run()
  }

  // Активный пункт — в видимой области списка
  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  })

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const step = e.key === 'ArrowDown' ? 1 : -1
      setActive((current + step + results.length) % Math.max(1, results.length))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      runItem(results[current])
    } else if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    }
  }

  return (
    <div className="palette">
      <motion.button
        type="button"
        tabIndex={-1}
        aria-label="Закрыть"
        className="palette__backdrop"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
      />
      <motion.div
        className="palette__panel"
        role="dialog"
        aria-modal="true"
        aria-label="Поиск и команды"
        initial={{ opacity: 0, y: -14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.98, transition: { duration: 0.12 } }}
        transition={spring.snappy}
      >
        <div className="palette__search">
          <Icon name="search" size={18} />
          <input
            // biome-ignore lint/a11y/noAutofocus: палитру открывают, чтобы сразу печатать
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActive(0)
            }}
            onKeyDown={onKeyDown}
            placeholder="Раздел, настройка, канал или сообщение"
            aria-label="Поиск"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={results[current] ? `palette-${results[current].id}` : undefined}
          />
          <kbd>Esc</kbd>
        </div>
        <div className="palette__list" id="palette-list" role="listbox" aria-label="Результаты" ref={listRef}>
          {results.length === 0 && <p className="palette__empty">Ничего не нашлось</p>}
          {results.map((item, i) => (
            <div key={item.id} role="presentation">
              {(i === 0 || results[i - 1]?.group !== item.group) && (
                <div className="palette__group caps" role="presentation">
                  {item.group}
                </div>
              )}
              <button
                type="button"
                id={`palette-${item.id}`}
                role="option"
                tabIndex={-1}
                aria-selected={i === current}
                className="palette__item"
                onMouseMove={() => i !== current && setActive(i)}
                onMouseDown={(e) => {
                  e.preventDefault()
                }}
                onClick={() => runItem(item)}
              >
                <Icon name={item.icon ?? groupIcon[item.group]} size={16} />
                <span className="palette__title">{item.title}</span>
                {item.subtitle && <span className="palette__sub">{item.subtitle}</span>}
              </button>
            </div>
          ))}
        </div>
        <div className="palette__foot">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> выбрать
          </span>
          <span>
            <kbd>Enter</kbd> открыть
          </span>
          <span>
            <kbd>Ctrl K</kbd> закрыть
          </span>
        </div>
      </motion.div>
    </div>
  )
}

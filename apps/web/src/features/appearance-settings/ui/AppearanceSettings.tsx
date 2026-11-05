import type { Message, User } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ScenePicker } from '@/entities/guild'
import { MessageItem } from '@/entities/message'
import { useSession } from '@/entities/session'
import { itemPack, knownRenderer, shopQueries } from '@/entities/shop'
import { resolveTheme } from '@/shared/themes/aura/engine.js'
import { Button, Segmented, SettingsGroup, SettingsRow, Switch } from '@/shared/ui'
import {
  type ChatDensity,
  type ChatTextSize,
  type MotionLevel,
  type Theme,
  useAppearance,
} from '../model/appearanceStore'
import { AccentPicker } from './AccentPicker'

const themes: ReadonlyArray<{ value: Theme; label: string }> = [
  { value: 'dark', label: 'Тёмная' },
  { value: 'light', label: 'Светлая' },
]
const glassOptions: ReadonlyArray<{ value: 'auto' | 'on' | 'off'; label: string }> = [
  { value: 'auto', label: 'По теме' },
  { value: 'on', label: 'Включено' },
  { value: 'off', label: 'Выключено' },
]
const motions: ReadonlyArray<{ value: MotionLevel; label: string }> = [
  { value: 'system', label: 'Как в системе' },
  { value: 'reduced', label: 'Меньше' },
  { value: 'full', label: 'Полностью' },
]
const densities: ReadonlyArray<{ value: ChatDensity; label: string }> = [
  { value: 'cozy', label: 'Просторно' },
  { value: 'compact', label: 'Компактно' },
]
const textSizes: ReadonlyArray<{ value: ChatTextSize; label: string }> = [
  { value: 'sm', label: 'Мельче' },
  { value: 'md', label: 'Обычный' },
  { value: 'lg', label: 'Крупнее' },
]

/** Образец сообщения: на нём сразу видно плотность и размер текста */
const sampleAuthor: User = {
  id: 'sample',
  nickname: 'Alexey',
  initials: 'HU',
  color: '#8B5CFF',
  presence: 'online',
}
const sample: Message = {
  id: 'sample',
  channelId: 'sample',
  authorId: 'sample',
  text: 'Встречаемся в 21:00 в голосовом канале. @Maria, подключишься?',
  createdAt: '2026-10-08T18:42:00.000Z',
}

/** Интерфейс и чат: тема, стекло, анимации, чат. Всё хранится в этом браузере. */
export function AppearanceSettings() {
  const a = useAppearance()
  const uid = useSession((s) => s.user?.id ?? '')
  const { data } = useQuery(shopQueries.appearance(uid, uid))
  const shopTheme = data?.equipped.find((item) => item.category === 'theme' && knownRenderer(item))
  const collectible = resolveTheme(shopTheme)
  const animationItem = data?.equipped.find((item) => item.category === 'animation_pack' && itemPack(item))
  return (
    <>
      <SettingsGroup
        title="Темы из магазина"
        description="Надеть или снять купленную тему и управлять питомцем можно в инвентаре."
      >
        <Link to="/shop" search={{ tab: 'inventory' }} className="btn btn--secondary btn--md">
          Мои предметы и питомец
        </Link>
      </SettingsGroup>
      <SettingsGroup title="Тема">
        <SettingsRow label="Оформление" stack>
          <Segmented label="Тема" options={themes} value={a.theme} onChange={(theme) => a.set({ theme })} />
        </SettingsRow>
        <SettingsRow
          label="Акцент"
          description={
            shopTheme
              ? `Сейчас действует тема «${shopTheme.name}» из коллекции. Базовый акцент вернётся после её снятия.`
              : 'Цвет кнопок, подсветок и вкладок — по всему приложению.'
          }
          stack
        >
          <AccentPicker value={a.accent} onChange={(accent) => a.set({ accent })} />
          {shopTheme && (
            <Link className="equipment-pack-link" to="/shop" search={{ tab: 'inventory' }}>
              Управлять темой в инвентаре
            </Link>
          )}
        </SettingsRow>
        <SettingsRow
          label="Фон главной"
          description="Сцена за друзьями и личками. У кланов — своя, её выбирает капитан."
          stack
        >
          <div className="appearance-set__scene">
            <ScenePicker value={a.homeScene ?? 'indigo'} onChange={(homeScene) => a.set({ homeScene })} />
            {a.homeScene && (
              <Button size="sm" variant="ghost" onClick={() => a.set({ homeScene: null })}>
                Как было
              </Button>
            )}
          </div>
        </SettingsRow>
        {collectible && (
          <SettingsRow
            label="Жидкое стекло"
            description={`По теме: ${collectible.defaultGlass === 'on' ? 'включено' : 'выключено'}. Ручной выбор имеет приоритет над настройкой темы.`}
            stack
          >
            <Segmented
              label="Жидкое стекло"
              options={glassOptions}
              value={a.collectibleGlass ?? 'auto'}
              onChange={(collectibleGlass) => a.set({ collectibleGlass })}
            />
          </SettingsRow>
        )}
        <SettingsRow
          label="Уменьшить прозрачность"
          description="Плотные панели вместо стекла: текст читается лучше, видеокарте легче."
        >
          {(labelId) => (
            <Switch
              labelledBy={labelId}
              checked={a.reduceTransparency}
              onChange={(v) => a.set({ reduceTransparency: v })}
            />
          )}
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title="Движение">
        {animationItem && (
          <SettingsRow
            label="Набор эффектов"
            description={`${animationItem.name}. Режим «Меньше» отключает эффекты.`}
          >
            <Link to="/shop" search={{ tab: 'inventory' }}>
              Сменить или снять в инвентаре
            </Link>
          </SettingsRow>
        )}
        <SettingsRow
          label="Анимации"
          description="«Меньше» убирает перемещения: панели и сообщения появляются без сдвига."
          stack
        >
          <Segmented
            label="Анимации"
            options={motions}
            value={a.motion}
            onChange={(motion) => a.set({ motion })}
          />
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title="Чат">
        <SettingsRow label="Плотность" stack>
          <Segmented
            label="Плотность"
            options={densities}
            value={a.density}
            onChange={(density) => a.set({ density })}
          />
        </SettingsRow>
        <SettingsRow label="Размер текста" stack>
          <Segmented
            label="Размер текста"
            options={textSizes}
            value={a.chatText}
            onChange={(chatText) => a.set({ chatText })}
          />
        </SettingsRow>
        <figure className="appearance-set__sample" aria-label="Пример сообщения">
          <MessageItem message={sample} author={sampleAuthor} />
        </figure>
      </SettingsGroup>
    </>
  )
}

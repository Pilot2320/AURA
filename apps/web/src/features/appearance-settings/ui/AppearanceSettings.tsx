import type { Message, User } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { MessageItem } from '@/entities/message'
import { useSession } from '@/entities/session'
import { itemPack, shopQueries } from '@/entities/shop'
import { useThemePreview } from '@/shared/themes/preview'
import { Segmented, SettingsGroup, SettingsRow, Switch } from '@/shared/ui'
import {
  type ChatDensity,
  type ChatTextSize,
  type MotionLevel,
  useAppearance,
} from '../model/appearanceStore'
import { setWinterSounds } from '../model/winterSound'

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

/** Читаемость и движение сохраняются в браузере. Оформление выбирается в магазине. */
export function AppearanceSettings() {
  const a = useAppearance()
  const uid = useSession((s) => s.user?.id ?? '')
  const { data } = useQuery(shopQueries.appearance(uid, uid))
  const animationItem = data?.equipped.find((item) => item.category === 'animation_pack' && itemPack(item))
  const preview = useThemePreview((s) => (s.owner === uid ? s.id : null))
  const winter = preview
    ? preview === 'winter-express'
    : data?.equipped.some(
        (item) => item.category === 'theme' && item.definition.renderer_key === 'theme-winter-express-v1',
      )
  return (
    <>
      <SettingsGroup
        title="Оформление"
        description="Базовая тема одна. Темы, аватары, рамки и питомцы из магазина доступны в инвентаре."
      >
        <Link to="/shop" search={{ tab: 'inventory' }} className="btn btn--secondary btn--md">
          Мои предметы и питомец
        </Link>
      </SettingsGroup>
      <SettingsGroup title="Читаемость">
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

      {winter && (
        <SettingsGroup title="Новогодний экспресс">
          <SettingsRow
            label="Движение фона"
            description="Снег, поезд и мишура. Режим «Меньше» оставляет статичный фон."
          >
            {(labelId) => (
              <Switch
                labelledBy={labelId}
                checked={a.sceneMotion}
                onChange={(sceneMotion) => a.set({ sceneMotion })}
              />
            )}
          </SettingsRow>
          <SettingsRow label="Колокольчики" description="Тихая мелодия при появлении поезда.">
            {(labelId) => <Switch labelledBy={labelId} checked={a.winterSounds} onChange={setWinterSounds} />}
          </SettingsRow>
        </SettingsGroup>
      )}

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

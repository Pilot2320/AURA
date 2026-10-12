import type { Message, User } from '@aura/contracts'
import { ScenePicker } from '@/entities/guild'
import { MessageItem } from '@/entities/message'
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

/** Раздел «Внешний вид»: тема, стекло, анимации, чат. Всё хранится в этом браузере. */
export function AppearanceSettings() {
  const a = useAppearance()
  return (
    <>
      <SettingsGroup title="Тема">
        <SettingsRow label="Оформление" stack>
          <Segmented label="Тема" options={themes} value={a.theme} onChange={(theme) => a.set({ theme })} />
        </SettingsRow>
        <SettingsRow
          label="Акцент"
          description="Цвет кнопок, подсветок и вкладок — по всему приложению."
          stack
        >
          <AccentPicker value={a.accent} onChange={(accent) => a.set({ accent })} />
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
        <SettingsRow label="Фигуры на фоне плывут" description="Выключите, если движение за чатом отвлекает.">
          {(labelId) => (
            <Switch
              labelledBy={labelId}
              checked={a.sceneMotion}
              onChange={(v) => a.set({ sceneMotion: v })}
            />
          )}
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

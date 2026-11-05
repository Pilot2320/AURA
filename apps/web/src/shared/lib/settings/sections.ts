import type { IconName } from '@/shared/ui'
import type { UserSettingsSection } from './settingsNav'

export interface SettingsSection {
  id: UserSettingsSection
  label: string
  description: string
  keywords: string
  icon: IconName
  group: string
  saving?: string
}

/** Shared names keep settings navigation and global search consistent. */
export const settingsSections: readonly SettingsSection[] = [
  {
    id: 'profile',
    saving: 'Внешность сохраняется кнопкой внизу. Смена ника подтверждается отдельно за Ауроны.',
    label: 'Данные профиля',
    description: 'Ник, аватар, баннер и информация о себе.',
    keywords: 'изменить имя фотография фото',
    icon: 'user',
    group: 'Профиль',
  },
  {
    id: 'look',
    saving: 'Изменения применяются после нажатия «Сохранить оформление».',
    label: 'Оформление профиля',
    description: 'Цвет и шрифт ника, рамка, статус и страница профиля.',
    keywords: 'значок эмблема любимые игры ссылки галерея',
    icon: 'crown',
    group: 'Профиль',
  },
  {
    id: 'steam',
    saving: 'Ссылка и видимость применяются после нажатия «Сохранить Steam».',
    label: 'Steam',
    description: 'Привязка Steam и видимость игровой статистики.',
    keywords: 'стим аккаунт игры связать отвязать',
    icon: 'grid',
    group: 'Профиль',
  },
  {
    id: 'account',
    saving: 'Каждое действие подтверждается отдельно. Код при входе сохраняется при переключении.',
    label: 'Аккаунт и безопасность',
    description: 'Почта, пароль и способы входа.',
    keywords: 'email google подтвердить почту сменить пароль',
    icon: 'lock',
    group: 'Профиль',
  },
  {
    id: 'appearance',
    saving: 'Изменения применяются сразу и сохраняются в этом браузере.',
    label: 'Интерфейс и чат',
    description: 'Тема приложения, фон, анимации и размер текста в чате.',
    keywords:
      'внешний вид оформление светлая темная стекло прозрачность акцент плотность шрифт движение увеличить уменьшить размер шрифта текста',
    icon: 'palette',
    group: 'Приложение',
  },
  {
    id: 'voice',
    saving: 'Настройки применяются сразу и сохраняются в этом браузере.',
    label: 'Звук и видео',
    description: 'Микрофон, наушники, камера и настройки разговора.',
    keywords: 'звука микрофона громкость устройства рация push-to-talk динамики',
    icon: 'mic',
    group: 'Приложение',
  },
  {
    id: 'notifications',
    saving: 'Настройки применяются сразу и сохраняются в этом браузере.',
    label: 'Уведомления',
    description: 'Сообщения, упоминания и звуковые сигналы.',
    keywords: 'уведомлений уведомления звук отключить оповещения',
    icon: 'bell',
    group: 'Приложение',
  },
  {
    id: 'app',
    label: 'Скачать приложение',
    description: 'Установка AURA на компьютер.',
    keywords: 'windows mac linux desktop клиент',
    icon: 'download',
    group: 'Приложение',
  },
  {
    id: 'wallet',
    label: 'Кошелёк и Ауроны',
    description: 'Баланс, ежедневные задания, подарки и история операций.',
    keywords: 'кошелек ауронов заработать награда перевод подарить валюта реферал',
    icon: 'gem',
    group: 'Коллекция',
  },
  {
    id: 'moderation',
    label: 'Модерация',
    description: 'Инструменты команды AURA для модерации.',
    keywords: 'жалобы блокировки',
    icon: 'shield',
    group: 'Управление',
  },
  {
    id: 'shop-admin',
    label: 'Управление магазином',
    description: 'Товары, цены, состав кейсов и журнал изменений.',
    keywords: 'публикация выдать предметы администратор',
    icon: 'gem',
    group: 'Управление',
  },
]

export function matchesSettings(
  section: { label: string; description?: string; keywords?: string; group?: string },
  query: string,
) {
  const normalize = (value: string) => value.toLocaleLowerCase('ru').replaceAll('ё', 'е')
  const text = normalize(
    `${section.label} ${section.description ?? ''} ${section.keywords ?? ''} ${section.group ?? ''}`,
  )
  return normalize(query)
    .trim()
    .split(/\s+/)
    .every((word) => text.includes(word))
}

import { useQuery } from '@tanstack/react-query'
import { Avatar, isTeam, userQueries } from '@/entities/user'
import { AppearanceSettings } from '@/features/appearance-settings'
import { AccountSettings } from '@/features/auth'
import { DesktopDownload } from '@/features/desktop-download'
import { WalletSettings } from '@/features/economy'
import { LookSettings, ProfileSettings } from '@/features/edit-profile'
import { ModerationSettings } from '@/features/moderation'
import { NotificationSettings } from '@/features/notification-settings'
import { useVoicePrefs, VoiceSettings } from '@/features/voice-settings'
import { type UserSettingsSection, useSettingsNav } from '@/shared/lib/settings'
import { LogoLoader } from '@/shared/ui'
import { SettingsSheet, type SheetSection } from './SettingsSheet'

const sections: ReadonlyArray<SheetSection<UserSettingsSection>> = [
  { id: 'profile', label: 'Профиль', icon: 'user' },
  { id: 'wallet', label: 'Ауроны', icon: 'gem' },
  { id: 'look', label: 'Оформление', icon: 'crown' },
  { id: 'account', label: 'Аккаунт', icon: 'lock' },
  { id: 'appearance', label: 'Внешний вид', icon: 'palette' },
  { id: 'voice', label: 'Звук и видео', icon: 'mic' },
  { id: 'notifications', label: 'Уведомления', icon: 'bell' },
  { id: 'app', label: 'Приложение', icon: 'download' },
]
/** Модерация — только разработчикам AURA (отметка DEV) */
const moderation: SheetSection<UserSettingsSection> = { id: 'moderation', label: 'Модерация', icon: 'shield' }

/** Настройки профиля и приложения: ?settings=<раздел> */
export function UserSettings({ section }: { section: UserSettingsSection }) {
  const nav = useSettingsNav()
  const { data: me } = useQuery(userQueries.me())
  const outputId = useVoicePrefs((s) => s.outputId)

  return (
    <SettingsSheet
      title="Настройки"
      subtitle={me?.nickname}
      badge={me && <Avatar user={me} size={40} ring="accent" />}
      sections={me && isTeam(me) ? [...sections, moderation] : sections}
      active={section}
      onSelect={(id) => nav.switchTo({ settings: id })}
      onClose={nav.close}
      footer={`AURA ${__APP_VERSION__}`}
    >
      {section === 'profile' && (me ? <ProfileSettings me={me} /> : <LogoLoader />)}
      {section === 'wallet' && <WalletSettings key={me?.id} />}
      {section === 'look' && (me ? <LookSettings me={me} /> : <LogoLoader />)}
      {section === 'account' && <AccountSettings />}
      {section === 'appearance' && <AppearanceSettings />}
      {section === 'voice' && <VoiceSettings />}
      {section === 'notifications' && <NotificationSettings sinkId={outputId} />}
      {section === 'app' && <DesktopDownload />}
      {section === 'moderation' && me && isTeam(me) && <ModerationSettings />}
    </SettingsSheet>
  )
}

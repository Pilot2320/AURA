import { useQuery } from '@tanstack/react-query'
import { Avatar, userQueries } from '@/entities/user'
import { AppearanceSettings } from '@/features/appearance-settings'
import { AccountSettings } from '@/features/auth'
import { DesktopDownload } from '@/features/desktop-download'
import { ProfileSettings } from '@/features/edit-profile'
import { NotificationSettings } from '@/features/notification-settings'
import { useVoicePrefs, VoiceSettings } from '@/features/voice-settings'
import { type UserSettingsSection, useSettingsNav } from '@/shared/lib/settings'
import { LogoLoader } from '@/shared/ui'
import { SettingsSheet, type SheetSection } from './SettingsSheet'

const sections: ReadonlyArray<SheetSection<UserSettingsSection>> = [
  { id: 'profile', label: 'Профиль', icon: 'user' },
  { id: 'account', label: 'Аккаунт', icon: 'lock' },
  { id: 'appearance', label: 'Внешний вид', icon: 'palette' },
  { id: 'voice', label: 'Звук и голос', icon: 'mic' },
  { id: 'notifications', label: 'Уведомления', icon: 'bell' },
  { id: 'app', label: 'Приложение', icon: 'download' },
]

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
      sections={sections}
      active={section}
      onSelect={(id) => nav.switchTo({ settings: id })}
      onClose={nav.close}
      footer={`AURA ${__APP_VERSION__}`}
    >
      {section === 'profile' && (me ? <ProfileSettings me={me} /> : <LogoLoader />)}
      {section === 'account' && <AccountSettings />}
      {section === 'appearance' && <AppearanceSettings />}
      {section === 'voice' && <VoiceSettings />}
      {section === 'notifications' && <NotificationSettings sinkId={outputId} />}
      {section === 'app' && <DesktopDownload />}
    </SettingsSheet>
  )
}

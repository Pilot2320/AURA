import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useSession } from '@/entities/session'
import { shopQueries } from '@/entities/shop'
import { Avatar, isTeam, userQueries } from '@/entities/user'
import { AppearanceSettings } from '@/features/appearance-settings'
import { AccountSettings } from '@/features/auth'
import { DesktopDownload } from '@/features/desktop-download'
import { WalletSettings } from '@/features/economy'
import { ProfileDetails, ProfileSettings } from '@/features/edit-profile'
import { ModerationSettings } from '@/features/moderation'
import { NotificationSettings } from '@/features/notification-settings'
import { PrivacySettings } from '@/features/privacy/ui/PrivacySettings'
import { SteamSettings } from '@/features/steam'
import { useVoicePrefs, VoiceSettings } from '@/features/voice-settings'
import { settingsSections, type UserSettingsSection, useSettingsNav } from '@/shared/lib/settings'
import { Button, LogoLoader, SettingsGroup } from '@/shared/ui'
import { SettingsSheet } from './SettingsSheet'

/** Настройки профиля и приложения: ?settings=<раздел> */
export function UserSettings({ section }: { section: UserSettingsSection }) {
  const nav = useSettingsNav()
  const { data: me } = useQuery(userQueries.me())
  const outputId = useVoicePrefs((s) => s.outputId)
  const uid = useSession((s) => s.user?.id ?? '')
  const cap = useQuery(shopQueries.capabilities(uid))
  const available = settingsSections.filter((item) =>
    item.id === 'moderation' ? !!me && isTeam(me) : item.id !== 'shop-admin' || !!cap.data?.manageShop,
  )

  return (
    <SettingsSheet
      title="Настройки"
      subtitle={me?.nickname}
      badge={me && <Avatar user={me} size={40} ring="accent" />}
      sections={available}
      searchable
      active={section}
      onSelect={(id) => nav.switchTo({ settings: id })}
      onClose={nav.close}
      footer={`AURA ${__APP_VERSION__}`}
    >
      {section === 'profile' &&
        (me ? (
          <>
            <ProfileSettings key={me.id} me={me} />
            <ProfileDetails key={`details-${me.id}`} me={me} />
          </>
        ) : (
          <LogoLoader />
        ))}
      {section === 'wallet' && <WalletSettings key={me?.id} />}
      {section === 'steam' && <SteamSettings key={uid} />}
      {section === 'shop-admin' && (
        <SettingsGroup title="Управление магазином" description="Каталог, состав кейсов и журнал изменений.">
          {cap.isPending ? (
            <LogoLoader />
          ) : cap.isError ? (
            <>
              <p>Не удалось проверить доступ.</p>
              <Button onClick={() => void cap.refetch()}>Повторить</Button>
            </>
          ) : cap.data?.manageShop ? (
            <Link to="/shop/manage" search={{}} className="btn btn--primary btn--md">
              Открыть управление
            </Link>
          ) : (
            <p>Управление магазином недоступно этому аккаунту.</p>
          )}
        </SettingsGroup>
      )}
      {section === 'account' && <AccountSettings />}
      {section === 'privacy' && <PrivacySettings />}
      {section === 'appearance' && <AppearanceSettings />}
      {section === 'voice' && <VoiceSettings />}
      {section === 'notifications' && <NotificationSettings sinkId={outputId} />}
      {section === 'app' && <DesktopDownload />}
      {section === 'moderation' && me && isTeam(me) && <ModerationSettings />}
    </SettingsSheet>
  )
}

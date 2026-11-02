import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useSession } from '@/entities/session'
import { itemPack, shopQueries } from '@/entities/shop'
import { playSound } from '@/shared/lib/audio'
import { Button, SettingsGroup, SettingsRow, Switch, toast } from '@/shared/ui'
import { useNotifyPrefs } from '../model/notifyPrefsStore'

const supported = typeof Notification !== 'undefined'
const permissionNow = () => (supported ? Notification.permission : 'denied')

/** Раздел «Уведомления»: рабочий стол, звук, личные сообщения. sinkId — динамики из «Звук и голос». */
export function NotificationSettings({ sinkId = '' }: { sinkId?: string }) {
  const uid = useSession((s) => s.user?.id ?? '')
  const { data } = useQuery(shopQueries.appearance(uid, uid))
  const soundItem = data?.equipped.find((item) => item.category === 'sound_pack' && itemPack(item))
  const prefs = useNotifyPrefs()
  const [permission, setPermission] = useState(permissionNow)

  const toggleDesktop = async (on: boolean) => {
    if (!on) return prefs.set({ desktop: false })
    const result = permission === 'default' ? await Notification.requestPermission() : permission
    setPermission(result)
    if (result === 'granted') prefs.set({ desktop: true })
    else
      toast({
        tone: 'error',
        title: 'Браузер не разрешил уведомления',
        description: 'Разрешите их в настройках сайта (значок слева от адреса) и попробуйте ещё раз.',
      })
  }

  const test = () => {
    if (prefs.sound) void playSound('mention', { sinkId })
    if (prefs.desktop && permission === 'granted') {
      new Notification('AURA', {
        body: 'Так будут выглядеть уведомления.',
        icon: '/favicon.svg',
        tag: 'aura-test',
      })
    } else {
      toast({
        tone: 'info',
        title: 'Так будут выглядеть уведомления',
        description: 'Включите «На рабочем столе», чтобы видеть их поверх других окон.',
      })
    }
  }

  const desktopNote = !supported
    ? 'Этот браузер не умеет системные уведомления.'
    : permission === 'denied'
      ? 'Браузер запретил уведомления для AURA — разрешите их в настройках сайта.'
      : 'Покажем новое сообщение, даже если AURA свёрнута.'

  return (
    <>
      <SettingsGroup
        title="Как уведомлять"
        description="Пока AURA на экране и открыт тот же канал, уведомлений нет — сообщение и так видно."
      >
        <SettingsRow label="На рабочем столе" description={desktopNote}>
          {(labelId) => (
            <Switch
              labelledBy={labelId}
              checked={prefs.desktop && permission === 'granted'}
              disabled={!supported || permission === 'denied'}
              onChange={(v) => void toggleDesktop(v)}
            />
          )}
        </SettingsRow>
        <SettingsRow
          label="Звук"
          description={
            soundItem
              ? `Сигналы из набора «${soundItem.name}» в выбранные динамики.`
              : 'Короткий сигнал в выбранные динамики.'
          }
        >
          {(labelId) => (
            <Switch labelledBy={labelId} checked={prefs.sound} onChange={(v) => prefs.set({ sound: v })} />
          )}
        </SettingsRow>
        <SettingsRow label="Проверить" description="Пришлём пробное уведомление.">
          <Button size="sm" icon="bell" onClick={test}>
            Проверить
          </Button>
        </SettingsRow>
        {soundItem && (
          <SettingsRow label="Набор сигналов" description={soundItem.name}>
            <Link className="equipment-pack-link" to="/shop" search={{ tab: 'inventory' }}>
              Сменить или снять в инвентаре
            </Link>
          </SettingsRow>
        )}
      </SettingsGroup>

      <SettingsGroup
        title="О чём"
        description="Для каждого клана уровень свой: настройки клана → «Мои настройки». По умолчанию — все сообщения."
      >
        <SettingsRow label="Личные сообщения" description="Каждое новое сообщение в личке.">
          {(labelId) => (
            <Switch labelledBy={labelId} checked={prefs.dms} onChange={(v) => prefs.set({ dms: v })} />
          )}
        </SettingsRow>
      </SettingsGroup>
    </>
  )
}

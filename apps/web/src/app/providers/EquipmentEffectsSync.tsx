import { useQuery } from '@tanstack/react-query'
import { useLayoutEffect } from 'react'
import { useSession } from '@/entities/session'
import { itemPack, shopQueries } from '@/entities/shop'
import { useNotifyPrefs } from '@/features/notification-settings'
import { configureInterfaceSounds } from '@/shared/lib/audio'
import './equipmentEffects.css'
export function EquipmentEffectsSync() {
  const uid = useSession((s) => s.user?.id ?? '')
  const soundEnabled = useNotifyPrefs((s) => s.sound)
  const { data } = useQuery(shopQueries.appearance(uid, uid))
  const sound = itemPack(data?.equipped.find((item) => item.category === 'sound_pack'))
  const animation = itemPack(data?.equipped.find((item) => item.category === 'animation_pack'))
  useLayoutEffect(() => {
    const root = document.documentElement
    configureInterfaceSounds(sound, !!uid && soundEnabled)
    if (uid && sound) root.dataset.soundPack = sound
    else delete root.dataset.soundPack
    if (uid && animation) root.dataset.animationPack = animation
    else delete root.dataset.animationPack
    const clearBursts = () => {
      document.querySelectorAll('.burst').forEach((node) => {
        node.remove()
      })
    }
    const onVisibility = () => {
      if (document.hidden) clearBursts()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      configureInterfaceSounds(null, false)
      delete root.dataset.soundPack
      delete root.dataset.animationPack
      clearBursts()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [uid, sound, animation, soundEnabled])
  return null
}

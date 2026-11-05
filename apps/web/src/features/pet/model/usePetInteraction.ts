import type { EquippedItem, ShopItem } from '@aura/contracts'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { type MouseEvent, type PointerEvent, useEffect, useRef, useState } from 'react'
import { collectionSkin, collectionUrl, knownRenderer, type PetMood } from '@/entities/shop'
import type { validCollectionRig } from '@/entities/shop/lib/collectionRig'
import { voiceQueries } from '@/entities/voice'
import { useAppearance } from '@/features/appearance-settings'
import { useNotifyPrefs } from '@/features/notification-settings'
import { useVoiceControls } from '@/features/voice-session'
import { type PetVoice, petClips, playPetVoice } from '@/shared/lib/audio'
import { useMediaQuery } from '@/shared/lib/useMediaQuery'
import { usePageVisible } from './usePetEnvironment'

type PetItem = Pick<ShopItem | EquippedItem, 'category' | 'rarity' | 'definition'>
export function usePetInteraction(item: PetItem, active = true) {
  const queryClient = useQueryClient()
  const renderer = knownRenderer(item)
  const mode = useAppearance((s) => s.motion)
  const systemReduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  const visible = usePageVisible()
  const sound = useNotifyPrefs((s) => s.sound)
  const deafened = useVoiceControls((s) => s.deafened)
  const call = useQuery(voiceQueries.current())
  const animate =
    active && visible && !!renderer?.animated && mode !== 'reduced' && !(mode === 'system' && systemReduced)
  const [mood, setMood] = useState<PetMood>('idle')
  const [reaction, setReaction] = useState(0)
  const [notice, setNotice] = useState('')
  const [loadingVoice, setLoadingVoice] = useState(false)
  const eyesRef = useRef<SVGGElement>(null)
  const clickTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const moodTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const audio = useRef<AbortController | null>(null)
  const customVoiceKey = item.definition.sound_key as PetVoice | undefined
  const customVoice: PetVoice | null =
    renderer?.species === 'custom'
      ? customVoiceKey && customVoiceKey in petClips
        ? customVoiceKey
        : 'whale'
      : null
  const supportedVoice =
    renderer?.species &&
    (customVoice !== null ||
      (renderer.species !== 'custom' &&
        (renderer.collection ||
          item.definition.sound_key === `pet-${renderer.species}-${renderer.rarity}-voice`)))
  const blocked =
    typeof AudioContext === 'undefined'
      ? 'В этом браузере звук питомца недоступен.'
      : !sound
        ? 'Звуки выключены в настройках уведомлений.'
        : call.isPending || call.isError
          ? 'Состояние звонка пока недоступно. Питомец остаётся без звука.'
          : call.data || deafened
            ? 'Во время звонка и при выключенном звуке питомец молчит.'
            : !supportedVoice
              ? 'Голос этого питомца пока недоступен.'
              : ''
  const cancelClick = () => {
    clearTimeout(clickTimer.current)
    clickTimer.current = undefined
  }
  useEffect(() => {
    // Visibility boundaries reset the gesture and release any playing audio.
    if (!active || !visible) audio.current?.abort()
    clearTimeout(clickTimer.current)
    clickTimer.current = undefined
    clearTimeout(moodTimer.current)
    setMood('idle')
    setLoadingVoice(false)
    return () => {
      clearTimeout(clickTimer.current)
      clickTimer.current = undefined
      clearTimeout(moodTimer.current)
      audio.current?.abort()
    }
  }, [active, visible])
  useEffect(() => {
    if (!blocked) return
    audio.current?.abort()
    setLoadingVoice(false)
    setMood((current) => (current === 'voice' ? 'idle' : current))
  }, [blocked])
  const react = (next: PetMood) => {
    if (!active || !visible) return
    cancelClick()
    clearTimeout(moodTimer.current)
    setMood(next)
    setReaction((value) => value + 1)
    const rig = renderer?.collection
      ? queryClient.getQueryData<ReturnType<typeof validCollectionRig>>(['pet-art', renderer.collection])
      : undefined
    const action = next === 'jump' || next === 'land' ? next : 'pet'
    const duration = Math.max(900, (rig?.motion.actions[action].duration ?? 0) * 1000)
    moodTimer.current = setTimeout(() => setMood('idle'), duration)
  }
  const pet = () => {
    setNotice('')
    react('pet')
  }
  const voice = (action: 'pet' | 'jump' | 'land' = 'pet') => {
    cancelClick()
    if (!active || !visible) return
    if (document.querySelector('.noterec')) {
      setNotice('Во время записи сообщения питомец остаётся без звука.')
      return
    }
    if (blocked || !renderer?.species) {
      setNotice(blocked)
      return
    }
    setNotice('')
    audio.current?.abort()
    const controller = new AbortController()
    audio.current = controller
    setLoadingVoice(true)
    const skin = collectionSkin(renderer.collection)
    const targetVoice: PetVoice = customVoice ?? (renderer.species as PetVoice)
    void playPetVoice(
      targetVoice,
      1,
      controller.signal,
      skin ? collectionUrl(skin, `audio/${action}.wav`) : undefined,
    )
      .then((started) => {
        if (!controller.signal.aborted && started) react(action === 'pet' ? 'voice' : action)
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setNotice('Не удалось загрузить или включить звук. Попробуйте кнопку «Голос» ещё раз.')
      })
      .finally(() => {
        if (audio.current === controller) setLoadingVoice(false)
      })
  }
  const click = (event: MouseEvent) => {
    if (event.detail === 0) return pet()
    // Native click count survives a delayed main thread; timer-only recognition missed WebKit double clicks.
    if (event.detail === 2 || clickTimer.current !== undefined) return voice()
    if (event.detail > 2) return cancelClick()
    clickTimer.current = setTimeout(() => {
      clickTimer.current = undefined
      pet()
    }, 500)
  }
  const gaze = (event: PointerEvent<HTMLElement>) => {
    if (!animate || event.pointerType !== 'mouse' || !eyesRef.current) return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = Math.round(
      Math.max(-1, Math.min(1, ((event.clientX - rect.x - rect.width / 2) / rect.width) * 2)),
    )
    const y = Math.round(
      Math.max(-1, Math.min(1, ((event.clientY - rect.y - rect.height / 2) / rect.height) * 2)),
    )
    eyesRef.current.setAttribute('transform', `translate(${x} ${y})`)
  }
  return {
    renderer,
    animate,
    mood,
    reaction,
    notice,
    loadingVoice,
    eyesRef,
    pet,
    voice,
    react,
    click,
    gaze,
    cancelClick,
    blocked,
    resetGaze: () => eyesRef.current?.removeAttribute('transform'),
  }
}

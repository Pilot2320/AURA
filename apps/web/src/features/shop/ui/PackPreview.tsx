import type { EquippedItem, ShopItem } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { type CSSProperties, useEffect, useRef, useState } from 'react'
import { ItemArt, itemPack } from '@/entities/shop'
import { voiceQueries } from '@/entities/voice'
import { useAppearance } from '@/features/appearance-settings'
import { useNotifyPrefs } from '@/features/notification-settings'
import { usePageVisible } from '@/features/pet/model/usePetEnvironment'
import { useVoiceControls } from '@/features/voice-session'
import { useVoicePrefs } from '@/features/voice-settings'
import { playSound, type SoundKind } from '@/shared/lib/audio'
import { animationNames, type InterfacePack } from '@/shared/lib/interfacePacks'
import { useMediaQuery } from '@/shared/lib/useMediaQuery'
import { Button, Segmented } from '@/shared/ui'
import './PackPreview.css'

type PackItem = Pick<ShopItem | EquippedItem, 'category' | 'definition' | 'name' | 'rarity'>
export function PackPreview({ item }: { item: PackItem }) {
  const pack = itemPack(item)
  if (!pack)
    return (
      <>
        <ItemArt item={item} />
        <p className="shop-note">Предпросмотр этого набора пока недоступен.</p>
      </>
    )
  return item.category === 'sound_pack' ? (
    <SoundPreview key={pack} pack={pack} />
  ) : (
    <AnimationPreview key={pack} item={item} pack={pack} />
  )
}
function SoundPreview({ pack }: { pack: InterfacePack }) {
  const enabled = useNotifyPrefs((s) => s.sound)
  const sinkId = useVoicePrefs((s) => s.outputId)
  const deafened = useVoiceControls((s) => s.deafened)
  const call = useQuery(voiceQueries.current())
  const visible = usePageVisible()
  const [kind, setKind] = useState<'message' | 'mention' | 'dm'>('mention')
  const [playing, setPlaying] = useState(false)
  const [status, setStatus] = useState('')
  const controller = useRef<AbortController | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const blocked =
    typeof AudioContext === 'undefined'
      ? 'В этом браузере звуковой предпросмотр недоступен.'
      : !enabled
        ? 'Для прослушивания нужен звук в настройках уведомлений.'
        : call.isError
          ? 'Не удалось проверить доступность звука.'
          : call.isPending
            ? 'Проверка доступности звука…'
            : call.data || deafened
              ? 'Предпросмотр звука приостановлен на время звонка или отключения звука.'
              : ''
  useEffect(
    () => () => {
      controller.current?.abort()
      clearTimeout(timer.current)
    },
    [],
  )
  useEffect(() => {
    if (!enabled || !visible) {
      controller.current?.abort()
      clearTimeout(timer.current)
      setPlaying(false)
    }
  }, [enabled, visible])
  useEffect(() => {
    if (blocked) {
      controller.current?.abort()
      clearTimeout(timer.current)
      setPlaying(false)
    }
  }, [blocked])
  const play = async () => {
    if (blocked || !visible || playing || document.querySelector('.noterec')) return
    controller.current?.abort()
    const current = new AbortController()
    controller.current = current
    setStatus('')
    setPlaying(true)
    try {
      const started = await playSound(kind as SoundKind, {
        pack,
        sinkId,
        volume: 0.12,
        signal: current.signal,
      })
      if (current.signal.aborted) return
      if (!started) {
        setStatus('Звук заблокирован браузером. Повторный запуск — кнопкой «Послушать».')
        setPlaying(false)
        return
      }
      timer.current = setTimeout(() => {
        setPlaying(false)
      }, 1000)
    } catch {
      if (!current.signal.aborted) {
        setStatus('Не удалось включить звук в этом браузере.')
        setPlaying(false)
      }
    }
  }
  return (
    <div className="pack-preview" data-pack-preview="sound">
      <h4>Сигналы сообщений</h4>
      <Segmented
        label="Сигнал для предпросмотра"
        value={kind}
        options={[
          { value: 'message', label: 'Сообщение' },
          { value: 'mention', label: 'Упоминание' },
          { value: 'dm', label: 'Личка' },
        ]}
        onChange={(value) => {
          controller.current?.abort()
          clearTimeout(timer.current)
          setPlaying(false)
          setKind(value)
        }}
      />
      <Button
        icon="headphones"
        loading={playing}
        disabled={!!blocked || !visible}
        onClick={() => void play()}
      >
        Послушать
      </Button>
      <p role="status">
        {blocked ||
          status ||
          (playing
            ? 'Играет выбранный сигнал…'
            : 'Звук воспроизводится только по нажатию. Экипировка не меняется.')}
      </p>
      {call.isError && (
        <Button variant="ghost" size="sm" loading={call.isFetching} onClick={() => void call.refetch()}>
          Повторить проверку звука
        </Button>
      )}
    </div>
  )
}
function AnimationPreview({ item, pack }: { item: PackItem; pack: InterfacePack }) {
  const motion = useAppearance((s) => s.motion)
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  const visible = usePageVisible()
  const allowed = motion !== 'reduced' && !reduced && visible
  const [run, setRun] = useState(0)
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    if (!allowed) setPlaying(false)
  }, [allowed])
  return (
    <div className="pack-preview" data-pack-preview="animation">
      <div
        key={run}
        className="pack-reward-preview"
        data-playing={(playing && allowed) || undefined}
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget) setPlaying(false)
        }}
        style={{ '--preview-animation': animationNames[pack] } as CSSProperties}
      >
        <ItemArt item={item} />
      </div>
      <Button
        burst={pack}
        disabled={!allowed}
        onClick={() => {
          setPlaying(true)
          setRun((value) => value + 1)
        }}
      >
        Проверить эффект
      </Button>
      <p>
        {!allowed
          ? 'Движение отключено настройками или вкладка скрыта.'
          : 'Отклик кнопок и появление награды кейса. Предпросмотр не надевает набор.'}
      </p>
    </div>
  )
}

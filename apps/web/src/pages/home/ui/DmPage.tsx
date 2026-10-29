import type { DirectChannel } from '@aura/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import { dmChannelIdFor, dmKeys, dmQueries } from '@/entities/dm'
import { Avatar, Nick, presenceLabel, useUserMap } from '@/entities/user'
import { voiceQueries } from '@/entities/voice'
import { useVoiceSession } from '@/features/voice-session'
import { useMicConstraints } from '@/features/voice-settings'
import { ApiError, http } from '@/shared/api'
import { Button, Icon, LogoLoader, toast } from '@/shared/ui'
import { ChatPanel } from '@/widgets/chat-panel'
import { MiniAppsButton } from '@/widgets/mini-apps'
import { usePlayerCard } from '@/widgets/player-card'
import { CallStage } from '@/widgets/voice-stage'

/** Личная переписка: тот же чат, что в каналах, но в шапке — собеседник и его статус */
export function DmPage() {
  const { userId } = useParams({ from: '/_app/home/dm/$userId' })
  const { data: dms = [], isSuccess, isError: listFailed, refetch } = useQuery(dmQueries.all())
  const user = useUserMap([userId]).get(userId)
  const qc = useQueryClient()
  const tried = useRef('')
  const openDm = useMutation({
    mutationFn: (id: string) =>
      http<DirectChannel>('/dms', { method: 'POST', body: JSON.stringify({ userId: id }) }),
    onSuccess: (dm) => {
      qc.setQueryData<DirectChannel[]>(dmKeys.all, (old = []) =>
        old.some((d) => d.id === dm.id) ? old : [dm, ...old],
      )
    },
  })
  const { mutate } = openDm
  useEffect(() => {
    if (!isSuccess || dms.some((d) => d.userId === userId) || tried.current === userId) return
    tried.current = userId
    mutate(userId)
  }, [dms, isSuccess, mutate, userId])
  const channelId = dmChannelIdFor(userId, dms)
  const openCard = usePlayerCard((s) => s.open)
  // Звонок в личке — тот же голос, что в каналах клана: комната LiveKit на эту переписку
  const { data: voice } = useQuery(voiceQueries.current())
  const { data: calls = [] } = useQuery(voiceQueries.dmRooms())
  const ongoing = !!channelId && calls.some((r) => r.channelId === channelId && r.participantIds.length > 0)
  const { join, leave } = useVoiceSession(useMicConstraints())
  const inCall = !!channelId && voice?.channelId === channelId

  // Пришли из списка друзей по «Позвонить» (?call=1): как только переписка готова — звоним, параметр убираем
  const { call } = useSearch({ from: '/_app/home/dm/$userId' })
  const navigate = useNavigate()
  const startCall = join.mutate
  useEffect(() => {
    if (!call || !channelId || !user) return
    void navigate({ to: '/home/dm/$userId', params: { userId }, search: {}, replace: true })
    if (!inCall) startCall({ channelId, channelName: user.nickname })
  }, [call, channelId, user, inCall, userId, navigate, startCall])

  // Сервис личек ответил ошибкой — не крутим загрузку вечно, а говорим об этом и даём повторить
  // Незнакомому написать нельзя (#41): сервер открывает личку только с другом или участником общего клана
  const notRelated = openDm.error instanceof ApiError && openDm.error.code === 'not_related'
  if (!channelId && notRelated) {
    return (
      <main className="chat glass glass--dense chat--failed">
        <div className="chat__empty">
          <Icon name="userPlus" size={28} />
          <b>Сначала добавьте игрока в друзья</b>
          <p>Писать можно друзьям и участникам ваших кланов. Отправьте заявку по нику во вкладке «Друзья».</p>
          <Button size="sm" variant="secondary" onClick={() => void navigate({ to: '/home' })}>
            К друзьям
          </Button>
        </div>
      </main>
    )
  }

  if (!channelId && (listFailed || openDm.isError)) {
    return (
      <main className="chat glass glass--dense chat--failed">
        <div className="chat__empty">
          <Icon name="chat" size={28} />
          <b>Не удалось открыть переписку</b>
          <p>Сервис личных сообщений сейчас не отвечает. Попробуйте ещё раз чуть позже.</p>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              tried.current = ''
              openDm.reset()
              void refetch()
            }}
          >
            Повторить
          </Button>
        </div>
      </main>
    )
  }

  // Переписку с этим игроком только что создали на бэке — ждём её id
  if (!channelId) {
    return (
      <main className="chat glass glass--dense" aria-busy="true">
        <LogoLoader label="Открываем переписку" size={120} className="chat__loader" />
      </main>
    )
  }

  return (
    <ChatPanel
      channelId={channelId}
      onAuthorClick={openCard}
      placeholder={`Сообщение для @${user?.nickname ?? ''}`}
      top={inCall ? <CallStage /> : undefined}
      head={
        user && (
          <>
            <Avatar user={user} size={32} presence={user.presence} />
            <h1 className="chat__title">
              <Nick user={user} />
            </h1>
            <span className="chat__topic">{user.activity ?? presenceLabel[user.presence]}</span>
            <span className="chat__head-actions">
              <MiniAppsButton chatId={channelId} />
              <button
                type="button"
                className="icon-btn"
                data-call={inCall || undefined}
                data-ongoing={(!inCall && ongoing) || undefined}
                aria-label={
                  inCall
                    ? 'Завершить звонок'
                    : ongoing
                      ? 'Присоединиться к звонку'
                      : `Позвонить ${user.nickname}`
                }
                title={inCall ? 'Завершить звонок' : ongoing ? 'Присоединиться к звонку' : 'Позвонить'}
                disabled={join.isPending || leave.isPending}
                onClick={() =>
                  inCall
                    ? leave.mutate()
                    : join.mutate(
                        { channelId, channelName: user.nickname },
                        {
                          // Сигнала «входящий звонок» у сервера пока нет — собеседник подключается сам
                          onSuccess: () =>
                            toast({
                              tone: 'success',
                              title: `Вы в звонке с ${user.nickname}`,
                              description:
                                'Собеседнику пришёл входящий звонок — он подключится, когда ответит.',
                            }),
                        },
                      )
                }
              >
                <Icon name={inCall ? 'leave' : 'phone'} size={17} />
              </button>
            </span>
          </>
        )
      }
    />
  )
}

import type { VoiceJoinResponse, VoiceSession } from '@aura/contracts'
import type { QueryClient } from '@tanstack/react-query'
import { voiceKeys } from '@/entities/voice'
import { ApiError, http, type MicOptions, type ScreenShareOptions, voiceEngine } from '@/shared/api'
import { toast } from '@/shared/ui'
import { useVoiceControls } from './voiceControlsStore'

/**
 * Звонок в голосовом канале: сервис media + LiveKit, в порядке из docs/team/frontend-handoff.md.
 * Вход: POST /voice/join → connect(url, token) → микрофон. Выход: disconnect() → POST /voice/leave.
 * Микрофон, звук, экран — и в LiveKit (иначе остальные продолжат слышать), и в media (значки в списке клана).
 */

/** Токен LiveKit живёт 6 часов — за 10 минут до конца берём новый и переподключаемся */
const REFRESH_MS = (6 * 60 - 10) * 60_000
let refreshTimer: ReturnType<typeof setTimeout> | undefined

const post = <T = void>(path: string, body?: object) =>
  http<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined })
const quietly = (p: Promise<unknown>) => void p.catch(() => undefined)

/** Голоса на сервере ещё нет (старый бэкенд) — показываем «скоро», а не ошибку */
export const voiceNotReady = (err: unknown) =>
  err instanceof ApiError && (err.status === 404 || err.status === 501)

function micProblem(err: unknown) {
  const name = err instanceof DOMException ? err.name : ''
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return {
      title: 'Микрофон не найден',
      description: 'Подключите его или выберите другой в «Настройки → Звук и видео».',
    }
  }
  return {
    title: 'Нет доступа к микрофону',
    description: 'Разрешите микрофон для сайта в настройках браузера — пока вы в канале с выключенным.',
  }
}

async function connect(qc: QueryClient, res: VoiceJoinResponse, mic: MicOptions) {
  // Новая комната — камера и экран выключены (из звонка с камерой в канал клана она не переезжает)
  useVoiceControls.getState().set({ cameraOn: false, sharingScreen: false })
  const controls = useVoiceControls.getState()
  qc.setQueryData(voiceKeys.current, res.session)
  const { micError } = await voiceEngine.connect(res.url, res.token, {
    micOn: !controls.micMuted,
    mic,
    hooks: {
      // «Прекратить показ» в панели браузера — сервису тоже говорим, что экрана больше нет
      onLocalScreenEnded: () => {
        useVoiceControls.getState().set({ sharingScreen: false })
        quietly(post('/voice/screen', { active: false }))
      },
      onLost: () => {
        clearTimeout(refreshTimer)
        useVoiceControls.getState().set({ sharingScreen: false, cameraOn: false })
        qc.setQueryData(voiceKeys.current, null)
        quietly(post('/voice/leave'))
        toast({
          tone: 'error',
          title: 'Связь с голосовым каналом потеряна',
          description: 'Зайдите в канал ещё раз.',
        })
      },
    },
  })
  voiceEngine.setDeafened(controls.deafened)
  let muted = controls.micMuted
  if (micError) {
    muted = true
    useVoiceControls.getState().set({ micMuted: true })
    toast({ tone: 'error', ...micProblem(micError) })
  }
  // Сервис по умолчанию считает микрофон и звук включёнными — если нет, сообщаем сразу
  if (muted || controls.deafened) quietly(post('/voice/state', { muted, deafened: controls.deafened }))
  if (res.session.guildId) void qc.invalidateQueries({ queryKey: voiceKeys.rooms(res.session.guildId) })
  clearTimeout(refreshTimer)
  refreshTimer = setTimeout(() => void rejoinVoice(qc, res.session.channelId, mic), REFRESH_MS)
}

/** Войти в голосовой канал (из другого — сначала выходим из старой комнаты LiveKit) */
export async function joinVoice(
  qc: QueryClient,
  target: { channelId: string; channelName?: string },
  mic: MicOptions,
): Promise<VoiceSession> {
  await voiceEngine.disconnect()
  const res = await post<VoiceJoinResponse>('/voice/join', target)
  try {
    await connect(qc, res, mic)
  } catch (err) {
    // До LiveKit не достучались — в списке канала нас быть не должно
    quietly(post('/voice/leave'))
    qc.setQueryData(voiceKeys.current, null)
    throw err
  }
  return res.session
}

/** Тот же канал с новым токеном: после перезагрузки страницы и перед истечением токена */
export async function rejoinVoice(qc: QueryClient, channelId: string, mic: MicOptions) {
  try {
    const res = await post<VoiceJoinResponse>('/voice/token', { channelId })
    await connect(qc, res, mic)
  } catch {
    qc.setQueryData(voiceKeys.current, null)
  }
}

/**
 * Выйти: сначала LiveKit (иначе микрофон остался бы в комнате), потом media. Интерфейс выходит сразу —
 * раньше HUD и кнопка «Завершить» ждали, пока LiveKit и сервер ответят, и при плохой связи звонок «зависал»
 */
export async function leaveVoice(qc: QueryClient) {
  clearTimeout(refreshTimer)
  const guildId = qc.getQueryData<VoiceSession | null>(voiceKeys.current)?.guildId
  qc.setQueryData(voiceKeys.current, null)
  useVoiceControls.getState().set({ sharingScreen: false, cameraOn: false })
  await voiceEngine.disconnect()
  await post('/voice/leave').catch(() => undefined)
  if (guildId) void qc.invalidateQueries({ queryKey: voiceKeys.rooms(guildId) })
  void qc.invalidateQueries({ queryKey: voiceKeys.dmRooms })
}

export async function toggleMic(mic: MicOptions) {
  const muted = !useVoiceControls.getState().micMuted
  if (voiceEngine.connected) {
    try {
      await voiceEngine.setMic(!muted, mic)
    } catch (err) {
      toast({ tone: 'error', ...micProblem(err) })
      return
    }
    quietly(post('/voice/state', { muted }))
  }
  useVoiceControls.getState().set({ micMuted: muted })
}

export function toggleDeafen() {
  const deafened = !useVoiceControls.getState().deafened
  voiceEngine.setDeafened(deafened)
  if (voiceEngine.connected) quietly(post('/voice/state', { deafened }))
  useVoiceControls.getState().set({ deafened })
}

/** Показать экран (opts — что и как, из меню «Экран») или остановить показ (без opts, когда экран уже идёт) */
export async function toggleScreen(opts?: ScreenShareOptions) {
  if (!voiceEngine.connected) return
  const active = !useVoiceControls.getState().sharingScreen
  // false — закрыли окно выбора экрана или браузер не дал доступ: ничего не меняем
  if (!(await voiceEngine.setScreenShare(active, opts))) return
  useVoiceControls.getState().set({ sharingScreen: active })
  quietly(post('/voice/screen', { active }))
}

function cameraProblem(err: unknown) {
  const name = err instanceof DOMException ? err.name : ''
  if (name === 'NotFoundError' || name === 'OverconstrainedError')
    return {
      title: 'Камера не найдена',
      description:
        'Подключите её или выберите другую: меню у кнопки «Камера» или «Настройки → Звук и видео».',
    }
  if (name === 'NotReadableError')
    return {
      title: 'Камера занята',
      description: 'Её использует другая программа — закройте её и попробуйте снова.',
    }
  return {
    title: 'Нет доступа к камере',
    description: 'Разрешите камеру для сайта в настройках браузера.',
  }
}

/** Камера в звонке — только LiveKit: сервис media о камере не знает, видео видят те, кто в комнате */
export async function toggleCamera(cameraId: string) {
  if (!voiceEngine.connected) return
  const on = !useVoiceControls.getState().cameraOn
  try {
    await voiceEngine.setCamera(on, cameraId)
  } catch (err) {
    toast({ tone: 'error', ...cameraProblem(err) })
    return
  }
  useVoiceControls.getState().set({ cameraOn: on })
}

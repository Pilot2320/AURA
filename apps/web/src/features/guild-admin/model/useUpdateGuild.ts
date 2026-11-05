import type { Guild, UpdateGuildRequest } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { guildQueries, useLocalScenes } from '@/entities/guild'
import { useSession } from '@/entities/session'
import { ApiError, http, uploadMedia } from '@/shared/api'
import type { ImageDraft } from '@/shared/lib/image/draft'

export interface GuildDraftChanges {
  name?: string
  short?: string
  kind?: Guild['kind']
  scene?: Guild['scene']
  icon: ImageDraft
  banner: ImageDraft
}

export type GuildSaveResult =
  | { ok: true }
  /** Сервис принял запрос, но этих полей не сохранил */
  | { ok: false; missing: string[] }
  /** Ручки PATCH /guilds/:id ещё нет (бэкенд #22) */
  | { ok: false; notReady: true }

/** Что из отправленного сервис действительно сохранил — по ответу */
export function missingGuildFields(sent: UpdateGuildRequest, g: Guild) {
  const missing: string[] = []
  if (sent.name && g.name !== sent.name) missing.push('название')
  if (sent.short && g.short !== sent.short) missing.push('тег')
  if (sent.kind && g.kind !== sent.kind) missing.push('тип')
  if (sent.iconFileId && !g.iconUrl) missing.push('значок')
  if (sent.bannerFileId && !g.bannerUrl) missing.push('баннер')
  return missing
}

/**
 * Сохранить настройки клана (core: PATCH /guilds/:id, бэкенд #22): картинки — в media, затем один PATCH.
 * Сцена дополнительно запоминается в браузере, пока сервис её не хранит. Ответ сразу кладём в список кланов —
 * колонка серверов и шапка обновляются без перезагрузки.
 */
export function useUpdateGuild(guildId: string) {
  const qc = useQueryClient()
  const accountId = useSession((state) => state.user?.id)
  const assertAccount = () => {
    if (!accountId || useSession.getState().user?.id !== accountId)
      throw new ApiError(401, 'Аккаунт изменился. Открой настройки нужного аккаунта.', 'account_changed')
  }
  return useMutation({
    mutationFn: async (changes: GuildDraftChanges): Promise<GuildSaveResult> => {
      assertAccount()
      const upload = async (img: ImageDraft) => {
        assertAccount()
        return img === undefined ? undefined : 'remove' in img ? null : (await uploadMedia(img.file)).fileId
      }
      if (changes.scene) useLocalScenes.getState().remember(guildId, changes.scene)
      const body: UpdateGuildRequest = {
        name: changes.name,
        short: changes.short,
        kind: changes.kind,
        scene: changes.scene,
      }
      try {
        const iconFileId = await upload(changes.icon)
        const bannerFileId = await upload(changes.banner)
        if (iconFileId !== undefined) body.iconFileId = iconFileId
        if (bannerFileId !== undefined) body.bannerFileId = bannerFileId
        assertAccount()
        const saved = await http<Guild>(`/guilds/${guildId}`, { method: 'PATCH', body: JSON.stringify(body) })
        assertAccount()
        qc.setQueryData<Guild[]>(guildQueries.list().queryKey, (old) =>
          old?.map((g) =>
            g.id === guildId ? { ...g, ...saved, scene: changes.scene ?? saved.scene ?? g.scene } : g,
          ),
        )
        const missing = missingGuildFields(body, saved)
        return missing.length ? { ok: false, missing } : { ok: true }
      } catch (err) {
        if (err instanceof ApiError && (err.status === 404 || err.status === 405 || err.status === 501)) {
          // Сервис клан менять ещё не умеет — сцена всё равно применяется (запомнена в браузере)
          if (changes.scene) {
            qc.setQueryData<Guild[]>(guildQueries.list().queryKey, (old) =>
              old?.map((g) => (g.id === guildId ? { ...g, scene: changes.scene } : g)),
            )
          }
          return { ok: false, notReady: true }
        }
        throw err
      }
    },
  })
}

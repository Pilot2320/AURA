import { m as motion } from 'motion/react'
import { type FormEvent, useState } from 'react'
import { ScenePicker } from '@/entities/guild'
import { fadeUp } from '@/shared/lib/motion'
import { Button, Field, Segmented, toast } from '@/shared/ui'
import {
  channelOptions,
  type GuildDraft,
  suggestTag,
  validateGuildName,
  validateTag,
} from '../lib/guildDraft'
import { useCreateGuild } from '../model/useCreateGuild'
import './CreateGuildForm.css'

const kinds = [
  { value: 'clan', label: 'Клан' },
  { value: 'community', label: 'Сообщество' },
] as const

interface CreateGuildFormProps {
  /** Черновик живёт у страницы: по нему же рисуется предпросмотр */
  draft: GuildDraft
  /** Обновление функцией от текущего черновика — быстрые клики подряд не затирают друг друга */
  onChange: (update: (draft: GuildDraft) => GuildDraft) => void
  /** Клан создан — страница решает, куда перейти */
  onCreated: (guildId: string, firstChannelId: string) => void
}

/** Создание клана: название, тег, тип, сцена фона, стартовые каналы. Поля появляются каскадом. */
export function CreateGuildForm({ draft, onChange, onCreated }: CreateGuildFormProps) {
  const [errors, setErrors] = useState<{ name?: string; short?: string }>({})
  const [attempt, setAttempt] = useState(0)
  const create = useCreateGuild()

  const patch = (next: Partial<GuildDraft>) => onChange((d) => ({ ...d, ...next }))

  const setName = (name: string) =>
    onChange((d) => (d.shortTouched ? { ...d, name } : { ...d, name, short: suggestTag(name) }))

  const toggleChannel = (name: string) =>
    onChange((d) => ({
      ...d,
      channels: d.channels.includes(name)
        ? d.channels.filter((c) => c !== name)
        : channelOptions.filter((c) => c === name || d.channels.includes(c)),
    }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const next = { name: validateGuildName(draft.name), short: validateTag(draft.short) }
    setAttempt((a) => a + 1)
    setErrors(next)
    if (next.name || next.short) return
    create.mutate(
      {
        name: draft.name.trim(),
        short: draft.short,
        kind: draft.kind,
        scene: draft.scene,
        channels: draft.channels,
      },
      {
        onSuccess: ({ guild, channels }) => {
          toast({
            tone: 'success',
            title: `${guild.name} создан`,
            description: 'Приглашения доступны в настройках клана.',
          })
          onCreated(guild.id, channels[0]?.id ?? '')
        },
        onError: () =>
          toast({ tone: 'error', title: 'Не удалось создать клан', description: 'Можно повторить попытку.' }),
      },
    )
  }

  return (
    <form className="create-guild" onSubmit={submit} noValidate>
      <motion.div variants={fadeUp} className="create-guild__row">
        <Field
          label="Название"
          placeholder="Название клана"
          maxLength={32}
          value={draft.name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
          attempt={attempt}
          autoComplete="off"
        />
        <Field
          label="Тег"
          placeholder="AB"
          maxLength={4}
          className="create-guild__tag"
          value={draft.short}
          onChange={(e) => patch({ short: e.target.value.toUpperCase(), shortTouched: true })}
          error={errors.short}
          attempt={attempt}
          autoComplete="off"
        />
      </motion.div>

      <motion.div variants={fadeUp} className="create-guild__group">
        <span className="caps">Тип</span>
        <Segmented
          label="Тип клана"
          options={kinds}
          value={draft.kind}
          onChange={(kind) => patch({ kind })}
        />
      </motion.div>

      <motion.div variants={fadeUp} className="create-guild__group">
        <span className="caps">Сцена фона</span>
        <ScenePicker value={draft.scene} onChange={(scene) => patch({ scene })} />
      </motion.div>

      <motion.div variants={fadeUp} className="create-guild__group">
        <span className="caps">Стартовые каналы</span>
        <div className="channel-chips">
          {channelOptions.map((name) => {
            const on = draft.channels.includes(name)
            const fixed = name === 'общий'
            return (
              <button
                key={name}
                type="button"
                className="channel-chip"
                aria-pressed={on}
                disabled={fixed}
                title={fixed ? 'Общий канал есть всегда' : undefined}
                onClick={() => toggleChannel(name)}
              >
                <span aria-hidden="true">#</span>
                {name}
              </button>
            )
          })}
        </div>
      </motion.div>

      <motion.div variants={fadeUp}>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={create.isPending}
          className="create-guild__submit"
        >
          Создать {draft.kind === 'clan' ? 'клан' : 'сообщество'}
        </Button>
      </motion.div>
    </form>
  )
}

import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, m as motion } from 'motion/react'
import { swatchFor } from '@/entities/guild'
import { Avatar, Nick, userQueries } from '@/entities/user'
import type { GuildDraft } from '@/features/create-guild'
import { spring } from '@/shared/lib/motion'
import { GlassPanel } from '@/shared/ui'

/** Живой предпросмотр клана: обновляется на каждое нажатие клавиши в форме */
export function ClanPreview({ draft }: { draft: GuildDraft }) {
  const { data: me } = useQuery(userQueries.me())
  const [c1, c2] = swatchFor(draft.scene)?.colors ?? ['#8B5CFF', '#3A1FA8']
  const name = draft.name.trim() || 'Название клана'
  const tag = draft.short || '··'

  return (
    <GlassPanel as="section" corners className="clan-preview glass-volume" aria-label="Предпросмотр клана">
      <span className="caps clan-preview__caption">Так увидят ваш клан</span>

      <div className="clan-preview__head">
        {/* Гранёный ромб с тегом — цвета сцены перетекают при выборе */}
        <div className="clan-preview__badge" style={{ '--c1': c1, '--c2': c2 } as React.CSSProperties}>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={tag}
              initial={{ opacity: 0, scale: 0.6, rotate: -12 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 1.3 }}
              transition={spring.snappy}
            >
              {tag}
            </motion.span>
          </AnimatePresence>
        </div>
        <div className="clan-preview__title">
          <h2 data-empty={!draft.name.trim() || undefined}>{name}</h2>
          <span>
            {draft.kind === 'clan' ? 'клан' : 'сообщество'} · <b>1 в сети</b> · вы капитан
          </span>
        </div>
      </div>

      <div className="clan-preview__tabs">
        <AnimatePresence initial={false} mode="popLayout">
          {draft.channels.map((ch, i) => (
            <motion.span
              key={ch}
              layout
              className="clan-preview__tab"
              data-active={i === 0 || undefined}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={spring.snappy}
            >
              #{ch}
            </motion.span>
          ))}
        </AnimatePresence>
      </div>

      <div className="clan-preview__chat">
        {me && <Avatar user={me} size={34} />}
        <div>
          <b>{me && <Nick user={me} />}</b>
          <p>
            Добро пожаловать в <span className="clan-preview__name">{name}</span>! Знакомьтесь в #общий и
            заходите в голосовой канал.
          </p>
        </div>
      </div>

      <div className="clan-preview__rail">
        <span className="clan-preview__rail-icon" style={{ '--c1': c1, '--c2': c2 } as React.CSSProperties}>
          {tag}
        </span>
        <span>Так клан будет выглядеть в колонке серверов</span>
      </div>
    </GlassPanel>
  )
}

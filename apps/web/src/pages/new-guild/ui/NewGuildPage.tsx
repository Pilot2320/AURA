import { Link, useNavigate } from '@tanstack/react-router'
import { AnimatePresence, m as motion, type Variants } from 'motion/react'
import { useEffect, useState } from 'react'
import { CreateGuildForm, emptyDraft, type GuildDraft } from '@/features/create-guild'
import { JoinByInviteForm } from '@/features/join-guild'
import { dur, ease, spring } from '@/shared/lib/motion'
import { GlassPanel, Icon, Segmented } from '@/shared/ui'
import { useScenePreview } from '@/widgets/background-scene'
import { ClanPreview } from './ClanPreview'
import './NewGuildPage.css'

type Mode = 'create' | 'join'

const modes = [
  { value: 'create', label: 'Создать клан' },
  { value: 'join', label: 'Вступить по приглашению' },
] as const

const formSwap: Variants = {
  hidden: (dir: number) => ({ opacity: 0, x: 48 * dir, filter: 'blur(6px)' }),
  visible: {
    opacity: 1,
    x: 0,
    filter: 'blur(0px)',
    transition: { ...spring.soft, staggerChildren: 0.05, delayChildren: 0.04 },
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: -48 * dir,
    filter: 'blur(6px)',
    transition: { duration: dur.fast, ease: ease.out },
  }),
}

/**
 * Новый сервер: создать свой клан (с живым предпросмотром и выбором сцены — фон приложения
 * перетекает в неё сразу) или вступить по приглашению.
 */
export function NewGuildPage() {
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>('create')
  const [draft, setDraft] = useState<GuildDraft>(emptyDraft)
  const setPreview = useScenePreview((s) => s.set)

  // Предпросмотр сцены — только во вкладке «Создать»; при уходе со страницы сбрасываем
  useEffect(() => {
    setPreview(mode === 'create' ? draft.scene : null)
  }, [mode, draft.scene, setPreview])
  useEffect(() => () => setPreview(null), [setPreview])

  const dir = mode === 'join' ? 1 : -1

  return (
    <main className="newg">
      <Link to="/home" className="newg__back">
        <Icon name="leave" size={16} style={{ rotate: '180deg' }} />
        Назад
      </Link>

      <motion.div
        className="newg__preview"
        initial={{ opacity: 0, x: -40 }}
        animate={{ opacity: mode === 'create' ? 1 : 0.35, x: 0, scale: mode === 'create' ? 1 : 0.96 }}
        transition={spring.soft}
      >
        <ClanPreview draft={draft} />
      </motion.div>

      <motion.div
        className="newg__card-wrap"
        initial={{ opacity: 0, y: 32, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ ...spring.soft, delay: 0.1 }}
      >
        <GlassPanel
          as="section"
          corners
          className="newg__card glass-volume"
          aria-label="Новый сервер"
          glass={{ frostVar: '--glass-frost-card', refraction: 110, bezel: 40 }}
        >
          <h1 className="newg__title">{mode === 'create' ? 'Свой клан' : 'К друзьям в клан'}</h1>
          <Segmented label="Создать или вступить" options={modes} value={mode} onChange={setMode} />
          <motion.div layout transition={spring.soft} className="newg__forms">
            <AnimatePresence mode="popLayout" initial={false} custom={dir}>
              <motion.div
                key={mode}
                custom={dir}
                variants={formSwap}
                initial="hidden"
                animate="visible"
                exit="exit"
              >
                {mode === 'create' ? (
                  <CreateGuildForm
                    draft={draft}
                    onChange={setDraft}
                    onCreated={(guildId, channelId) =>
                      navigate({ to: '/g/$guildId/c/$channelId', params: { guildId, channelId } })
                    }
                  />
                ) : (
                  <JoinByInviteForm />
                )}
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </GlassPanel>
      </motion.div>
    </main>
  )
}

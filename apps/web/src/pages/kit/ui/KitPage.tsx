import { m as motion } from 'motion/react'
import type { ComponentType } from 'react'
import { fadeUp } from '@/shared/lib/motion'
import { Field, GlassPanel } from '@/shared/ui'
import { BackgroundScene } from '@/widgets/background-scene'
import { BladeButton, FacetButton, HudButton } from './concepts'
import { EmailPreview } from './EmailPreview'
import './KitPage.css'

type Concept = ComponentType<{
  tone?: 'primary' | 'secondary' | 'danger'
  disabled?: boolean
  loading?: boolean
  children: React.ReactNode
}>

const concepts: Array<{ id: string; title: string; text: string; Button: Concept }> = [
  {
    id: 'A',
    title: 'Клинок',
    text: 'Наклон как у букв AURA. При наведении по плашке пробегает стальной блик и выезжает шеврон, при нажатии — вдавливается.',
    Button: BladeButton,
  },
  {
    id: 'B',
    title: 'HUD-прицел',
    text: 'Стекло с уголками-скобками. При наведении скобки дотягиваются до полной рамки, заливка раскрывается ромбом из центра.',
    Button: HudButton,
  },
  {
    id: 'C',
    title: 'Грань',
    text: 'Две грани разного тона, как на воронах эмблемы. При наведении грань проезжает, кнопка приподнимается, ромб проворачивается.',
    Button: FacetButton,
  },
]

/** Витрина: концепты кнопок для выбора фирменного стиля. Наведите, нажмите — у всех ромб-вспышка из точки клика. */
export function KitPage() {
  return (
    <>
      <BackgroundScene />
      <main className="kit">
        <header className="kit__head">
          <h1>Кнопки AURA — выбор стиля</h1>
          <p>Наведите и нажмите. Общая фирменная деталь — ромб-вспышка из точки нажатия.</p>
        </header>
        <motion.div
          className="kit__grid"
          initial="hidden"
          animate="visible"
          variants={{ visible: { transition: { staggerChildren: 0.08 } } }}
        >
          {concepts.map(({ id, title, text, Button }) => (
            <motion.div key={id} variants={fadeUp}>
              <GlassPanel as="section" corners className="kit__card glass-volume">
                <div className="kit__title">
                  <span className="kit__letter">{id}</span>
                  <h2>{title}</h2>
                </div>
                <p className="kit__text">{text}</p>

                <div className="kit__row">
                  <Button>Войти</Button>
                  <Button tone="secondary">Отмена</Button>
                  <Button tone="danger">Выйти</Button>
                </div>
                <div className="kit__row">
                  <Button loading>Входим</Button>
                  <Button disabled>Недоступно</Button>
                </div>

                <div className="kit__context">
                  <span className="caps">В интерфейсе</span>
                  <Field label="Ник игрока" placeholder="Ваш ник в AURA" />
                  <div className="kit__row kit__row--end">
                    <Button tone="secondary">Отмена</Button>
                    <Button>Отправить заявку</Button>
                  </div>
                </div>
              </GlassPanel>
            </motion.div>
          ))}
        </motion.div>
        <EmailPreview />
      </main>
    </>
  )
}

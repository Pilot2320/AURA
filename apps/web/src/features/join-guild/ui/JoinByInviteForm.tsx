import { useRouter } from '@tanstack/react-router'
import { m as motion } from 'motion/react'
import { type FormEvent, useState } from 'react'
import { fadeUp } from '@/shared/lib/motion'
import { Button, Field } from '@/shared/ui'
import { parseInvite } from '../lib/parseInvite'
import './JoinByInviteForm.css'

/** Вступить по приглашению: принимает ссылку или код и открывает страницу приглашения с превью клана */
export function JoinByInviteForm() {
  const router = useRouter()
  const [value, setValue] = useState('')
  const [error, setError] = useState<string>()
  const [attempt, setAttempt] = useState(0)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const code = parseInvite(value)
    if (!code) {
      setError('Нужна полная ссылка или код приглашения')
      setAttempt((a) => a + 1)
      return
    }
    router.history.push(`/invite/${code}`)
  }

  return (
    <form className="join-guild" onSubmit={submit} noValidate>
      <motion.p variants={fadeUp} className="join-guild__text">
        Ссылку или код приглашения выдаёт капитан. Перед вступлением откроется карточка клана.
      </motion.p>
      <motion.div variants={fadeUp}>
        <Field
          label="Ссылка или код приглашения"
          placeholder="Код или ссылка приглашения"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          error={error}
          attempt={attempt}
          autoComplete="off"
        />
      </motion.div>
      <motion.p variants={fadeUp} className="join-guild__hint">
        Подойдёт полная ссылка или код приглашения.
      </motion.p>
      <motion.div variants={fadeUp}>
        <Button type="submit" variant="primary" size="lg" className="join-guild__submit">
          Найти клан
        </Button>
      </motion.div>
    </form>
  )
}

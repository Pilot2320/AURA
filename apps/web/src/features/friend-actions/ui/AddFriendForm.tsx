import { type FormEvent, useState } from 'react'
import { ApiError } from '@/shared/api'
import { Button, Field, toast } from '@/shared/ui'
import { useFriendActions } from '../model/useFriendActions'

/** Заявка в друзья по нику. Ошибки (нет такого игрока, уже в списке) — под полем. */
export function AddFriendForm() {
  const [nickname, setNickname] = useState('')
  const [error, setError] = useState<string>()
  const [attempt, setAttempt] = useState(0)
  const { add } = useFriendActions()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const value = nickname.trim()
    if (!value) {
      setError('Введите ник игрока')
      setAttempt((a) => a + 1)
      return
    }
    setError(undefined)
    add.mutate(value, {
      onSuccess: () => {
        setNickname('')
        toast({ tone: 'success', title: 'Заявка отправлена', description: `Ждём ответа от ${value}` })
      },
      onError: (err) => {
        setError(err instanceof ApiError ? err.message : 'Не удалось отправить заявку')
        setAttempt((a) => a + 1)
      },
    })
  }

  return (
    <form className="add-friend" onSubmit={submit} noValidate>
      <Field
        label="Добавить в друзья"
        placeholder="Ник игрока, например hugin"
        value={nickname}
        onChange={(e) => setNickname(e.target.value)}
        error={error}
        attempt={attempt}
        autoComplete="off"
      />
      <Button type="submit" variant="primary" chamfer loading={add.isPending} className="add-friend__submit">
        Отправить заявку
      </Button>
    </form>
  )
}

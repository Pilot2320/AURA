import { type FormEvent, useState } from 'react'
import { Icon } from '@/shared/ui'
import { useSendMessage } from '../model/useSendMessage'

export function MessageComposer({ channelId, channelName }: { channelId: string; channelName: string }) {
  const [text, setText] = useState('')
  const send = useSendMessage(channelId)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const value = text.trim()
    if (!value) return
    send.mutate(value)
    setText('')
  }
  return (
    <form className="composer surface-soft" onSubmit={submit} autoComplete="off">
      <button type="button" className="icon-btn" aria-label="Прикрепить">
        <Icon name="plus" size={18} />
      </button>
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={`Сообщение в #${channelName}`}
        aria-label="Сообщение"
      />
      <button type="button" className="icon-btn" aria-label="GIF">
        <Icon name="gif" size={19} />
      </button>
      <button type="submit" className="composer__send chamfer" aria-label="Отправить">
        <Icon name="send" />
      </button>
    </form>
  )
}

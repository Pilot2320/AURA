import type { Message } from '@aura/contracts'
import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { parseReply, useComposer } from '@/entities/message'
import { keepReply, useEditMessage } from '../model/useMessageActions'
import './MessageActions.css'

/**
 * Правка прямо в сообщении. Enter — сохранить, Shift+Enter — новая строка, Esc — отменить.
 * Пустой текст не сохраняем (messaging его не примет) — для этого есть «Удалить».
 */
export function MessageEditor({ message }: { message: Message }) {
  const original = parseReply(message.text).body
  const [text, setText] = useState(original)
  const stop = useComposer((s) => s.stopEdit)
  const edit = useEditMessage(message.channelId)
  const ref = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.focus()
    el.setSelectionRange(el.value.length, el.value.length)
  }, [])

  const save = () => {
    const value = text.trim()
    if (value && value !== original) edit.mutate({ id: message.id, text: keepReply(message.text, value) })
    stop()
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      stop()
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      save()
    }
  }

  return (
    <div className="msg-edit">
      <textarea
        ref={ref}
        className="msg-edit__field"
        value={text}
        rows={Math.min(8, text.split('\n').length)}
        aria-label="Изменить сообщение"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
      />
      <p className="msg-edit__hint">
        Enter —{' '}
        <button type="button" onClick={save}>
          сохранить
        </button>
        , Esc —{' '}
        <button type="button" onClick={stop}>
          отменить
        </button>
      </p>
    </div>
  )
}

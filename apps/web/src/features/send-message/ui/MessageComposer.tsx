import type { Attachment } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { messageQueries, plainText, useComposer, withReply } from '@/entities/message'
import { useSession } from '@/entities/session'
import { useUserMap } from '@/entities/user'
import { ApiError, realtime, uploadMedia } from '@/shared/api'
import { Button, Icon, toast } from '@/shared/ui'
import { useSendMessage } from '../model/useSendMessage'

/** Не чаще раза в 3 секунды, как ждёт сервер. */
const TYPING_EVERY_MS = 3000

export function MessageComposer({ channelId, placeholder }: { channelId: string; placeholder: string }) {
  const [text, setText] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  /** Фокус всегда возвращается в поле: иначе Enter нажимал бы «+» (выбор файла) или «Отправить» */
  const textRef = useRef<HTMLInputElement>(null)
  const typedAt = useRef(0)
  const meId = useSession((s) => s.user?.id ?? '')
  const send = useSendMessage(channelId)
  const { data: messages = [] } = useQuery(messageQueries.byChannel(channelId))
  const users = useUserMap()
  const replyToId = useComposer((s) => s.replyTo[channelId])
  const { cancelReply, startEdit } = useComposer()
  const replyTarget = replyToId ? messages.find((m) => m.id === replyToId) : undefined

  // Нажали «Ответить» — сразу печатаем ответ
  useEffect(() => {
    if (replyToId) textRef.current?.focus()
  }, [replyToId])

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // Esc — передумали отвечать
    if (e.key === 'Escape' && replyToId) {
      e.preventDefault()
      cancelReply(channelId)
    }
    // Стрелка вверх в пустом поле — изменить своё последнее сообщение, как в Discord и Telegram
    if (e.key === 'ArrowUp' && !text) {
      const mine = messages.findLast((m) => m.authorId === meId && !m.pending && plainText(m.text))
      if (mine) {
        e.preventDefault()
        startEdit(mine.id)
      }
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const value = text.trim()
    if ((!value && files.length === 0) || busy) return
    setBusy(true)
    try {
      const attachments: Attachment[] = []
      for (const file of files) {
        attachments.push(await uploadMedia(file))
      }
      send.mutate({ text: replyToId ? withReply(replyToId, value) : value, attachments })
      if (replyToId) cancelReply(channelId)
      setText('')
      setFiles([])
      textRef.current?.focus()
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Не удалось прикрепить файл',
        description: err instanceof ApiError ? err.message : 'Попробуйте ещё раз',
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="composer surface-soft" onSubmit={submit} autoComplete="off">
      {replyToId && (
        <div className="composer__reply">
          <Icon name="reply" size={14} />
          <span className="composer__reply-to">
            Ответ для <b>{users.get(replyTarget?.authorId ?? '')?.nickname ?? 'сообщения'}</b>
          </span>
          <span className="composer__reply-text">
            {replyTarget ? plainText(replyTarget.text) || 'Вложение' : ''}
          </span>
          <button type="button" aria-label="Отменить ответ" onClick={() => cancelReply(channelId)}>
            <Icon name="close" size={14} />
          </button>
        </div>
      )}
      {files.length > 0 && (
        <div className="composer__files">
          {files.map((file) => (
            <span key={`${file.name}-${file.size}`} className="composer__file">
              {file.name}
              <button
                type="button"
                aria-label={`Убрать ${file.name}`}
                onClick={() => setFiles((list) => list.filter((item) => item !== file))}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="composer__row">
        <button
          type="button"
          className="icon-btn"
          aria-label="Прикрепить фото или видео"
          onClick={() => fileRef.current?.click()}
        >
          <Icon name="plus" size={18} />
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
          multiple
          hidden
          onChange={(e) => {
            const picked = [...(e.target.files ?? [])]
            if (picked.length) setFiles((list) => [...list, ...picked])
            e.target.value = ''
            textRef.current?.focus()
          }}
        />
        <input
          ref={textRef}
          value={text}
          onKeyDown={onKeyDown}
          onChange={(e) => {
            const value = e.target.value
            setText(value)
            if (value.trim()) {
              const now = Date.now()
              if (now - typedAt.current > TYPING_EVERY_MS) {
                typedAt.current = now
                realtime.emit('typing:started', { channelId, userId: meId })
              }
            }
          }}
          placeholder={placeholder}
          aria-label="Сообщение"
        />
        <Button
          type="submit"
          variant="primary"
          size="sm"
          icon="send"
          aria-label="Отправить"
          loading={busy}
          disabled={busy}
        />
      </div>
    </form>
  )
}

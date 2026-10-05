import type { Attachment } from '@aura/contracts'
import { type FormEvent, useRef, useState } from 'react'
import { useSession } from '@/entities/session'
import { ApiError, realtime, uploadMedia } from '@/shared/api'
import { env } from '@/shared/config'
import { Button, Icon, toast } from '@/shared/ui'
import { useSendMessage } from '../model/useSendMessage'

/** Не чаще раза в 3 секунды, как ждёт сервер. */
const TYPING_EVERY_MS = 3000

export function MessageComposer({ channelId, placeholder }: { channelId: string; placeholder: string }) {
  const [text, setText] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const typedAt = useRef(0)
  const meId = useSession((s) => s.user?.id ?? '')
  const send = useSendMessage(channelId)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const value = text.trim()
    if ((!value && files.length === 0) || busy) return
    setBusy(true)
    try {
      const attachments: Attachment[] = []
      for (const file of files) {
        if (env.mocks('media')) {
          attachments.push({
            kind: file.type.startsWith('video/') ? 'video' : 'image',
            fileId: crypto.randomUUID(),
            name: file.name,
            url: URL.createObjectURL(file),
            sizeBytes: file.size,
            contentType: file.type,
          })
        } else {
          attachments.push(await uploadMedia(file))
        }
      }
      send.mutate({ text: value, attachments })
      setText('')
      setFiles([])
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
          }}
        />
        <input
          value={text}
          onChange={(e) => {
            const value = e.target.value
            setText(value)
            if (!env.mocks('messaging') && value.trim()) {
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

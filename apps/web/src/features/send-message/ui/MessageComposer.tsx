import type { Attachment } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import {
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { messageQueries, type NoteKind, plainText, useComposer } from '@/entities/message'
import { useSession } from '@/entities/session'
import { mentionAt, useUserMap } from '@/entities/user'
import { ApiError, realtime, uploadMedia } from '@/shared/api'
import { TOUCH_QUERY, useMediaQuery } from '@/shared/lib'
import { Button, Icon, toast } from '@/shared/ui'
import { candidateNick, mentionCandidates } from '../model/mentionCandidates'
import { useSendMessage } from '../model/useSendMessage'
import { AttachmentChip } from './AttachmentChip'
import { MentionSuggest, mentionOptionId } from './MentionSuggest'
import { NoteRecorder } from './NoteRecorder'

/** Что принимает media (POST /media/uploads): фото и видео */
const ACCEPT = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
]

/** У скриншота из буфера имя всегда «image.png» — даём своё, чтобы несколько вставок не сливались */
function named(file: File, i: number) {
  if (!/^image\.(png|jpe?g|gif|webp)$/i.test(file.name)) return file
  const time = new Date().toTimeString().slice(0, 8).replaceAll(':', '-')
  const ext = file.name.split('.').pop()
  return new File([file], `скриншот-${time}-${i + 1}.${ext}`, { type: file.type })
}

/** Подогнать высоту поля под текст; потолок задаёт max-height в CSS, дальше — прокрутка внутри */
function fitHeight(el: HTMLTextAreaElement | null) {
  if (!el) return
  el.style.height = 'auto'
  const height = el.scrollHeight
  el.style.height = `${height}px`
}

/** Не чаще раза в 3 секунды, как ждёт сервер. */
const TYPING_EVERY_MS = 3000

export function MessageComposer({ channelId, placeholder }: { channelId: string; placeholder: string }) {
  const [text, setText] = useState('')
  const [files, setFiles] = useState<File[]>([])
  // Идёт запись голосового или кружка — она стоит вместо строки ввода
  const [note, setNote] = useState<NoteKind | null>(null)
  const [busy, setBusy] = useState(false)
  const sending = useRef(false)
  const uploaded = useRef(new Map<File, Attachment>())
  const fileRef = useRef<HTMLInputElement>(null)
  /** Фокус всегда возвращается в поле: иначе Enter нажимал бы «+» (выбор файла) или «Отправить» */
  const textRef = useRef<HTMLTextAreaElement>(null)
  const typedAt = useRef(0)
  const formRef = useRef<HTMLFormElement>(null)
  const [dropping, setDropping] = useState(false)

  /** Добавить файлы из любого источника: кнопка «+», вставка Ctrl+V, перетаскивание в чат */
  const addFiles = (list: File[]) => {
    const ok = list.filter((f) => ACCEPT.includes(f.type))
    if (ok.length < list.length) {
      toast({
        tone: 'error',
        title: 'Можно прикрепить только фото и видео',
        description: 'JPG, PNG, WebP, GIF, MP4, WebM, MOV',
      })
    }
    if (ok.length) setFiles((cur) => [...cur, ...ok.map(named)])
    if (!touch) textRef.current?.focus({ preventScroll: true })
  }
  const addFilesRef = useRef(addFiles)
  addFilesRef.current = addFiles

  // Картинка из буфера (скриншот, «Копировать изображение») — прямо в сообщение по Ctrl+V
  const onPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = [...e.clipboardData.files]
    if (pasted.length === 0) return
    e.preventDefault()
    addFiles(pasted)
  }

  // Перетаскивание файлов на весь чат, а не только на поле: чат подсвечивается, пока файл над ним
  useEffect(() => {
    const zone = formRef.current?.closest('.chat')
    if (!(zone instanceof HTMLElement)) return
    const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files')
    const over = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      setDropping(true)
    }
    const leave = (e: DragEvent) => {
      if (!zone.contains(e.relatedTarget as Node | null)) setDropping(false)
    }
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      setDropping(false)
      addFilesRef.current([...(e.dataTransfer?.files ?? [])])
    }
    zone.addEventListener('dragover', over)
    zone.addEventListener('dragleave', leave)
    zone.addEventListener('drop', drop)
    return () => {
      zone.removeEventListener('dragover', over)
      zone.removeEventListener('dragleave', leave)
      zone.removeEventListener('drop', drop)
    }
  }, [])

  useEffect(() => {
    formRef.current?.closest('.chat')?.toggleAttribute('data-dropping', dropping)
  }, [dropping])
  const meId = useSession((s) => s.user?.id ?? '')
  const send = useSendMessage(channelId)
  const { data: messages = [] } = useQuery(messageQueries.byChannel(channelId))
  const users = useUserMap()
  const replyToId = useComposer((s) => s.replyTo[channelId])
  const cancelReply = useComposer((s) => s.cancelReply)
  const startEdit = useComposer((s) => s.startEdit)
  const replyTarget = replyToId ? messages.find((m) => m.id === replyToId) : undefined

  // Нажали «Ответить» — сразу печатаем ответ
  useEffect(() => {
    if (replyToId) textRef.current?.focus()
  }, [replyToId])

  // На телефоне Enter — новая строка, отправка кнопкой (как в Telegram); с клавиатурой Enter — отправить
  const touch = useMediaQuery(TOUCH_QUERY)

  // Поле растёт вместе с текстом и сжимается обратно после отправки
  // biome-ignore lint/correctness/useExhaustiveDependencies: высоту пересчитываем при каждой смене текста
  useLayoutEffect(() => fitHeight(textRef.current), [text])

  // Подсказка @ника: что набирают перед курсором, кого предложить; Esc прячет её до следующего «@»
  const [caret, setCaret] = useState(0)
  const [mentionActive, setMentionActive] = useState(0)
  const [dismissedAt, setDismissedAt] = useState<number>()
  const token = mentionAt(text, caret)
  const suggestions =
    token && token.start !== dismissedAt ? mentionCandidates(token.query, messages, users, meId) : []
  const suggesting = suggestions.length > 0
  const active = Math.min(mentionActive, suggestions.length - 1)

  const insertMention = (nick: string) => {
    if (!token) return
    const before = `${text.slice(0, token.start)}@${nick} `
    setText(before + text.slice(caret))
    setMentionActive(0)
    // Курсор — сразу после вставленного ника
    requestAnimationFrame(() => {
      textRef.current?.setSelectionRange(before.length, before.length)
      setCaret(before.length)
    })
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (suggesting) {
      const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
      if (step) {
        e.preventDefault()
        setMentionActive((active + step + suggestions.length) % suggestions.length)
        return
      }
      if ((e.key === 'Enter' || e.key === 'Tab') && !e.shiftKey && !e.nativeEvent.isComposing) {
        e.preventDefault()
        const pick = suggestions[active]
        if (pick) insertMention(candidateNick(pick))
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        setDismissedAt(token?.start)
        return
      }
    }
    // Enter — отправить, Shift+Enter — новая строка; при наборе через IME Enter подтверждает слово
    if (e.key === 'Enter' && !e.shiftKey && !touch && !e.nativeEvent.isComposing) {
      e.preventDefault()
      formRef.current?.requestSubmit()
      return
    }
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

  const upload = async (file: File) => {
    const saved = uploaded.current.get(file)
    if (saved) return saved
    const attachment = await uploadMedia(file)
    uploaded.current.set(file, attachment)
    return attachment
  }

  const sendNote = async (file: File) => {
    if (sending.current) return
    sending.current = true
    setNote(null)
    setBusy(true)
    try {
      const attachment = await upload(file)
      await send.mutateAsync({ text: '', attachments: [attachment], replyToId })
      if (replyToId) cancelReply(channelId)
      uploaded.current.clear()
    } catch (err) {
      setFiles((list) => [...list, file])
      toast({
        tone: 'error',
        title: file.name.includes('voice') ? 'Голосовое не отправилось' : 'Кружок не отправился',
        description: `${err instanceof ApiError ? err.message : 'Можно повторить попытку.'} Запись сохранена во вложениях.`,
      })
    } finally {
      sending.current = false
      setBusy(false)
    }
  }
  const empty = !text.trim() && files.length === 0

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const value = text.trim()
    if ((!value && files.length === 0) || sending.current) return
    sending.current = true
    setBusy(true)
    try {
      const attachments: Attachment[] = []
      for (const file of files) {
        attachments.push(await upload(file))
      }
      await send.mutateAsync({ text: value, attachments, replyToId })
      if (replyToId) cancelReply(channelId)
      setText((current) => (current.trim() === value ? '' : current))
      setFiles((current) => current.filter((file) => !files.includes(file)))
      uploaded.current.clear()
      if (!touch) textRef.current?.focus({ preventScroll: true })
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Сообщение не отправилось',
        description: err instanceof ApiError ? err.message : 'Повторить попытку',
      })
    } finally {
      sending.current = false
      setBusy(false)
    }
  }

  return (
    <form
      ref={formRef}
      className="composer surface-soft"
      onSubmit={submit}
      autoComplete="off"
      aria-busy={busy}
    >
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
            <AttachmentChip
              key={`${file.name}-${file.size}-${file.lastModified}`}
              file={file}
              onRemove={() => {
                if (busy) return
                uploaded.current.delete(file)
                setFiles((list) => list.filter((item) => item !== file))
              }}
            />
          ))}
        </div>
      )}
      {suggesting && (
        <MentionSuggest
          items={suggestions}
          active={active}
          onHover={setMentionActive}
          onPick={insertMention}
        />
      )}
      <div className="composer__row">
        {note ? (
          <NoteRecorder kind={note} onSend={(f) => void sendNote(f)} onCancel={() => setNote(null)} />
        ) : (
          <>
            <button
              type="button"
              className="icon-btn"
              aria-label="Прикрепить фото или видео"
              disabled={busy}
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
                addFiles([...(e.target.files ?? [])])
                e.target.value = ''
              }}
            />
            <textarea
              ref={textRef}
              className="composer__field"
              rows={1}
              value={text}
              onKeyDown={onKeyDown}
              onPaste={onPaste}
              onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
              onChange={(e) => {
                const value = e.target.value
                setText(value)
                setCaret(e.target.selectionStart)
                setMentionActive(0)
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
              aria-autocomplete="list"
              aria-controls={suggesting ? 'mention-list' : undefined}
              aria-activedescendant={suggesting ? mentionOptionId(active) : undefined}
            />
            {empty && !busy ? (
              <>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Записать голосовое"
                  title="Голосовое"
                  onClick={() => {
                    textRef.current?.blur()
                    setNote('voice')
                  }}
                >
                  <Icon name="mic" size={18} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Записать кружок"
                  title="Кружок"
                  onClick={() => {
                    textRef.current?.blur()
                    setNote('circle')
                  }}
                >
                  <Icon name="camera" size={18} />
                </button>
              </>
            ) : (
              <Button
                type="submit"
                variant="primary"
                size="sm"
                icon="send"
                aria-label="Отправить"
                onPointerDown={(e) => {
                  if (touch) e.preventDefault()
                }}
                loading={busy}
                disabled={busy}
              />
            )}
          </>
        )}
      </div>
    </form>
  )
}

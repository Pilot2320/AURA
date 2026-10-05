import type { Guild } from '@aura/contracts'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import type { FormEvent } from 'react'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { ApiError, http } from '@/shared/api'
import { env } from '@/shared/config'
import { Button, Field, Icon, toast } from '@/shared/ui'

/** Создать сервер или вступить по коду приглашения. */
export function GuildSetup() {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [short, setShort] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const qc = useQueryClient()
  const navigate = useNavigate()

  if (env.mocks('core')) {
    return (
      <button type="button" className="rail__srv rail__add" aria-label="Добавить сервер" disabled>
        <span className="rail__label">
          <Icon name="plus" size={18} />
        </span>
      </button>
    )
  }

  const go = (guild: Guild) => {
    setOpen(false)
    void qc.invalidateQueries({ queryKey: ['guilds'] })
    if (guild.defaultChannelId) {
      void navigate({
        to: '/g/$guildId/c/$channelId',
        params: { guildId: guild.id, channelId: guild.defaultChannelId },
      })
    }
  }

  const create = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const guild = await http<Guild>('/guilds', {
        method: 'POST',
        body: JSON.stringify({ name, short, kind: 'clan' }),
      })
      setName('')
      setShort('')
      go(guild)
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Не удалось создать сервер',
        description: err instanceof ApiError ? err.message : '',
      })
    } finally {
      setBusy(false)
    }
  }

  const join = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const guild = await http<Guild>(`/invites/${code.trim()}/accept`, { method: 'POST' })
      setCode('')
      go(guild)
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Приглашение не сработало',
        description: err instanceof ApiError ? err.message : '',
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        className="rail__srv rail__add"
        aria-label="Добавить сервер"
        onClick={() => setOpen(true)}
      >
        <span className="rail__label">
          <Icon name="plus" size={18} />
        </span>
      </button>
      {open &&
        createPortal(
          <div className="modal">
            <button
              type="button"
              className="modal__backdrop"
              aria-label="Закрыть"
              onClick={() => setOpen(false)}
            />
            <div className="modal__card surface-soft">
              <h2>Новый сервер</h2>
              <form onSubmit={create} className="modal__form">
                <Field label="Название" value={name} onChange={(e) => setName(e.target.value)} required />
                <Field
                  label="Коротко"
                  value={short}
                  onChange={(e) => setShort(e.target.value)}
                  maxLength={4}
                  required
                />
                <Button type="submit" variant="primary" loading={busy}>
                  Создать
                </Button>
              </form>
              <form onSubmit={join} className="modal__form">
                <Field label="Код приглашения" value={code} onChange={(e) => setCode(e.target.value)} />
                <Button type="submit" variant="secondary" loading={busy}>
                  Вступить
                </Button>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}

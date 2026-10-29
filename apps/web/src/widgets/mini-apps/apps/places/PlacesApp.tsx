import type { Place, PlaceInput, PlaceStatus } from '@aura/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import {
  categoryOf,
  filterPlaces,
  mapEmbed,
  mapLink,
  PLACES_SERVER_READY,
  placeApi,
  placeKeys,
  placeMessage,
  placeQueries,
  placeStatuses,
  safeLink,
  splitPlans,
  statusLabel,
} from '@/entities/place'
import { useSession } from '@/entities/session'
import { useSendMessage } from '@/features/send-message'
import { Button, Emblem, Icon, Segmented, toast } from '@/shared/ui'
import type { MiniAppProps } from '../../model/registry'
import { PlaceForm, Stars } from './PlaceForm'
import './Places.css'

type View = { kind: 'list' } | { kind: 'form'; place?: Place } | { kind: 'detail'; id: string }

const when = (iso: string) =>
  new Date(iso).toLocaleString('ru', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  })

function PlaceRow({ place, onOpen, past }: { place: Place; onOpen: () => void; past?: boolean }) {
  const cat = categoryOf(place.category)
  return (
    <button type="button" className="prow" onClick={onOpen}>
      {place.photos[0] ? (
        <img className="prow__thumb" src={place.photos[0].url} alt="" />
      ) : (
        <span className="prow__thumb prow__thumb--emoji" aria-hidden="true">
          {cat.emoji}
        </span>
      )}
      <span className="prow__text">
        <b>{place.title}</b>
        <small>
          {[place.address, place.plannedAt && place.status === 'planned' ? when(place.plannedAt) : '']
            .filter(Boolean)
            .join(' · ') || cat.label}
        </small>
      </span>
      <span className="prow__side">
        <span className="pbadge" data-status={past ? 'past' : place.status}>
          {past ? 'Прошло' : statusLabel(place.status)}
        </span>
        {place.rating ? <Stars value={place.rating} /> : null}
      </span>
    </button>
  )
}

/**
 * «Места» — бывший Telegram-бот внутри чата: общий список мест у этой лички или канала, фото, статусы,
 * оценки, планы с датой, отправка карточки в чат и открытие на карте
 */
export default function PlacesApp({ chatId, onClose }: MiniAppProps) {
  const qc = useQueryClient()
  const meId = useSession((s) => s.user?.id ?? '')
  const { data: places = [], isPending } = useQuery(placeQueries.byChat(chatId))
  const send = useSendMessage(chatId)
  const [view, setView] = useState<View>({ kind: 'list' })
  const [tab, setTab] = useState<'list' | 'plans'>('list')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<PlaceStatus | 'all'>('all')

  const refresh = () => qc.invalidateQueries({ queryKey: placeKeys.byChat(chatId) })
  const save = useMutation({
    mutationFn: ({ place, input }: { place?: Place; input: PlaceInput }) =>
      place ? placeApi.update(place, input) : placeApi.create(chatId, input, meId),
    onSuccess: (p) => {
      void refresh()
      setView({ kind: 'detail', id: p.id })
    },
    onError: () => toast({ tone: 'error', title: 'Не удалось сохранить место' }),
  })
  const remove = useMutation({
    mutationFn: placeApi.remove,
    onSuccess: () => {
      void refresh()
      setView({ kind: 'list' })
    },
  })

  const share = (p: Place) => {
    send.mutate({ text: placeMessage(p), attachments: p.photos.slice(0, 1) })
    toast({ tone: 'success', title: 'Отправили в чат' })
    onClose()
  }

  const head = (title: string, back?: () => void) => (
    <header className="miniapp__head">
      {back && (
        <button type="button" className="icon-btn" aria-label="Назад" onClick={back}>
          <Icon name="back" size={18} />
        </button>
      )}
      <h2>{title}</h2>
      <button type="button" className="icon-btn" aria-label="Закрыть" onClick={onClose}>
        <Icon name="close" size={18} />
      </button>
    </header>
  )

  if (view.kind === 'form') {
    return (
      <>
        {head(view.place ? 'Изменить место' : 'Новое место', () =>
          setView(view.place ? { kind: 'detail', id: view.place.id } : { kind: 'list' }),
        )}
        <div className="miniapp__scroll">
          <PlaceForm
            place={view.place}
            busy={save.isPending}
            onCancel={() => setView({ kind: 'list' })}
            onSubmit={(input) => save.mutate({ place: view.place, input })}
          />
        </div>
      </>
    )
  }

  const opened = view.kind === 'detail' ? places.find((p) => p.id === view.id) : undefined
  if (opened) {
    const cat = categoryOf(opened.category)
    return (
      <>
        {head(opened.title, () => setView({ kind: 'list' }))}
        <div className="miniapp__scroll pdetail">
          {opened.photos.length > 0 && (
            <div className="pdetail__photos">
              {opened.photos.map((p) => (
                <img key={p.fileId} src={p.url} alt="" />
              ))}
            </div>
          )}
          <p className="pdetail__meta">
            <span>
              {cat.emoji} {cat.label}
            </span>
            <span className="pbadge" data-status={opened.status}>
              {statusLabel(opened.status)}
            </span>
            {opened.rating ? <Stars value={opened.rating} /> : null}
          </p>
          {opened.plannedAt && opened.status === 'planned' && (
            <p className="pdetail__when">
              <Icon name="calendar" size={16} /> {when(opened.plannedAt)}
            </p>
          )}
          {opened.address && <p>{opened.address}</p>}
          {/* Карта сразу в карточке; «В Картах» — открыть полноценно, например для маршрута */}
          <iframe
            className="pdetail__map"
            src={mapEmbed(opened)}
            title={`Карта: ${opened.address || opened.title}`}
            loading="lazy"
            /* Яндексу — ни адреса нашей страницы (в нём id чата), ни доступа к ней: только карта и её скрипты */
            referrerPolicy="no-referrer"
            sandbox="allow-scripts allow-same-origin allow-popups"
          />
          {opened.note && <p className="pdetail__note">{opened.note}</p>}
          {safeLink(opened.link) && (
            <a
              href={safeLink(opened.link)}
              target="_blank"
              rel="noreferrer noopener"
              className="pdetail__link"
            >
              <Icon name="link" size={14} /> {opened.link}
            </a>
          )}
          <div className="pdetail__actions">
            <Button size="sm" variant="primary" icon="send" onClick={() => share(opened)}>
              В чат
            </Button>
            <a
              className="btn btn--ghost btn--sm"
              href={mapLink(opened)}
              target="_blank"
              rel="noreferrer noopener"
            >
              <span className="btn__label">
                <span className="btn__text">В Картах</span>
              </span>
            </a>
            <Button
              size="sm"
              variant="ghost"
              icon="pencil"
              onClick={() => setView({ kind: 'form', place: opened })}
            >
              Изменить
            </Button>
            <Button
              size="sm"
              variant="danger"
              icon="trash"
              aria-label="Удалить место"
              loading={remove.isPending}
              onClick={() => remove.mutate(opened)}
            />
          </div>
        </div>
      </>
    )
  }

  const shown = filterPlaces(places, query, status)
  const plans = splitPlans(places)
  return (
    <>
      {head('Места')}
      <div className="places__bar">
        <Segmented
          label="Раздел"
          options={[
            { value: 'list', label: `Список · ${places.length}` },
            { value: 'plans', label: `Планы · ${plans.upcoming.length}` },
          ]}
          value={tab}
          onChange={setTab}
        />
        {!PLACES_SERVER_READY && (
          <p className="places__note">
            Пока список хранится на этом устройстве — общим он станет с обновлением сервера.
          </p>
        )}
      </div>
      <div className="miniapp__scroll">
        {tab === 'list' ? (
          <>
            <div className="places__filters">
              <input
                className="input"
                type="search"
                placeholder="Найти место"
                aria-label="Поиск мест"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <div className="pform__chips">
                {[{ value: 'all' as const, label: 'Все' }, ...placeStatuses].map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    className="pchip"
                    aria-pressed={status === s.value}
                    onClick={() => setStatus(s.value)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
            {shown.map((p) => (
              <PlaceRow key={p.id} place={p} onOpen={() => setView({ kind: 'detail', id: p.id })} />
            ))}
            {!isPending && shown.length === 0 && (
              <div className="places__empty">
                <Emblem size={84} className="empty-emblem" />
                <b>{places.length ? 'Ничего не нашлось' : 'Список пуст'}</b>
                <p>
                  {places.length
                    ? 'Измените поиск или фильтр.'
                    : 'Добавьте первое место, куда хочется сходить.'}
                </p>
              </div>
            )}
          </>
        ) : (
          <>
            {plans.upcoming.map((p) => (
              <PlaceRow key={p.id} place={p} onOpen={() => setView({ kind: 'detail', id: p.id })} />
            ))}
            {plans.upcoming.length === 0 && plans.past.length > 0 && (
              <p className="places__note">Впереди планов нет.</p>
            )}
            {plans.upcoming.length === 0 && plans.past.length === 0 && (
              <div className="places__empty">
                <b>Планов нет</b>
                <p>Отметьте место «Запланировали» и укажите дату — оно появится здесь.</p>
              </div>
            )}
            {plans.past.length > 0 && <h3 className="caps places__sub">Прошедшие</h3>}
            {plans.past.map((p) => (
              <div key={p.id} className="places__past">
                <PlaceRow place={p} past onOpen={() => setView({ kind: 'detail', id: p.id })} />
                <Button
                  size="sm"
                  variant="ghost"
                  icon="check"
                  onClick={() => save.mutate({ place: p, input: { ...p, status: 'visited' } })}
                >
                  Сходили
                </Button>
              </div>
            ))}
          </>
        )}
      </div>
      <footer className="places__foot">
        <Button variant="primary" size="sm" icon="plus" onClick={() => setView({ kind: 'form' })}>
          Добавить место
        </Button>
      </footer>
    </>
  )
}

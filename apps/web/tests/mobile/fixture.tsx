/** Изолированные браузерные проверки настоящих компонентов. В production-сборку эта страница не входит. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { domAnimation, LazyMotion } from 'motion/react'
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ViewportSync } from '../../src/app/providers/ViewportSync'
import { MessageItem, messageKeys, useComposer } from '../../src/entities/message'
import { NoteView } from '../../src/entities/message/ui/Notes'
import { useSession } from '../../src/entities/session'
import { MessageComposer } from '../../src/features/send-message'
import { NoteRecorder } from '../../src/features/send-message/ui/NoteRecorder'
import { ColorPicker, GlassPanel, Select, Toaster } from '../../src/shared/ui'
import { SettingsSheet } from '../../src/widgets/settings-sheet/ui/SettingsSheet'
import '../../src/app/styles/index.css'
import '../../src/pages/home/ui/HomeLayout.css'
import '../../src/widgets/chat-panel/ui/ChatPanel.css'
import '../../src/widgets/mobile-tabs/ui/MobileTabs.css'
import '../../src/widgets/voice-hud/ui/VoiceHud.css'

const me = {
  id: 'tester',
  nickname: 'ОченьДлинныйНикДляПроверкиПереноса',
  color: '#8b5cff',
  initials: 'ТЕ',
  rank: 'Очень длинное название ранга',
  role: 'captain' as const,
  presence: 'online' as const,
}
useSession.setState({ user: me, status: 'authenticated' })
const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
client.setQueryData(['users'], [me])
client.setQueryData(messageKeys.byChannel('mobile'), [])
useComposer.getState().reply('mobile', 'original')

function RecorderCase() {
  const [url, setUrl] = useState('')
  const [cancelled, setCancelled] = useState(false)
  return url ? (
    <NoteView
      kind="circle"
      file={{
        kind: 'video',
        fileId: 'recorded',
        name: window.__recordedFile?.name ?? 'aura-circle-recorded.mp4',
        url,
        sizeBytes: window.__recordedFile?.size ?? 0,
        contentType: window.__recordedFile?.type ?? 'video/mp4',
      }}
    />
  ) : cancelled ? (
    <p>Запись отменена</p>
  ) : (
    <NoteRecorder
      kind="circle"
      onCancel={() => setCancelled(true)}
      onSend={(file) => {
        window.__recordedFile = file
        window.__recordingSends = (window.__recordingSends ?? 0) + 1
        setUrl(URL.createObjectURL(file))
      }}
    />
  )
}

function SettingsCase() {
  const [bio, setBio] = useState('')
  const [active, setActive] = useState('profile')
  const [closed, setClosed] = useState(false)
  const [color, setColor] = useState('#8b5cff')
  const [option, setOption] = useState('0')
  if (closed) return <p>Настройки закрыты</p>
  return (
    <SettingsSheet
      title="Настройки"
      sections={[
        { id: 'profile', label: 'Профиль', icon: 'user' },
        { id: 'voice', label: 'Звук и видео', icon: 'mic' },
      ]}
      active={active}
      onSelect={setActive}
      onClose={() => setClosed(true)}
    >
      {new URLSearchParams(location.search).has('controls') && (
        <div style={{ display: 'grid', justifyItems: 'start', gap: 12, overflow: 'hidden' }}>
          <ColorPicker label="Цвет ника" value={color} onChange={setColor} />
          <Select
            aria-label="Тестовый список"
            value={option}
            onChange={setOption}
            options={Array.from({ length: 20 }, (_, i) => ({ value: String(i), label: `Вариант ${i + 1}` }))}
          />
        </div>
      )}
      <label className="field">
        Подпись профиля
        <input
          className="field__input"
          aria-label="Подпись профиля"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
        />
      </label>
      <p style={{ minHeight: 300 }}>Длинный раздел настроек с прокруткой.</p>
      <button type="button" className="btn">
        Сохранить пример
      </button>
    </SettingsSheet>
  )
}

function Fixture() {
  const recorder = new URLSearchParams(location.search).has('recorder')
  const hud = new URLSearchParams(location.search).has('hud')
  return (
    <QueryClientProvider client={client}>
      <LazyMotion features={domAnimation}>
        <ViewportSync />
        <div className="home">
          <header className="home__bar">Мобильный чат</header>
          <GlassPanel as="main" variant="dense" className="chat">
            <div className="chat__head">
              <h2 className="chat__title">Очень длинное название чата для проверки узкого экрана</h2>
              <div className="chat__head-actions">
                <button type="button" className="icon-btn" aria-label="Позвонить">
                  ☎
                </button>
              </div>
            </div>
            <div className="chat__feed">
              <div className="chat__list">
                <MessageItem
                  author={me}
                  message={{
                    id: 'original',
                    channelId: 'mobile',
                    authorId: me.id,
                    text: 'Длинное сообщение с длинным ником и плашками не должно выходить за края телефона.',
                    createdAt: '2026-10-30T12:00:00Z',
                  }}
                />
              </div>
            </div>
            {recorder ? <RecorderCase /> : <MessageComposer channelId="mobile" placeholder="Сообщение" />}
          </GlassPanel>
          {hud && (
            <div className="hud-slot">
              <div className="hud">
                <div className="hud__people">
                  <span>Я</span>
                </div>
                <div className="voice-controls">
                  {['Микрофон', 'Звук', 'Камера', 'Экран', 'Выйти'].map((name) => (
                    <button key={name} type="button" className="btn hud-btn" aria-label={name}>
                      ●
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
        <nav className="mtabs" aria-label="Разделы">
          {['Главная', 'Лички', 'Кланы', 'Эфиры'].map((label) => (
            <button type="button" className="mtabs__tab" key={label}>
              {label}
            </button>
          ))}
        </nav>
        {new URLSearchParams(location.search).has('settings') && <SettingsCase />}
        <Toaster />
      </LazyMotion>
    </QueryClientProvider>
  )
}

const root = document.getElementById('root')
if (root)
  createRoot(root).render(
    <StrictMode>
      <Fixture />
    </StrictMode>,
  )

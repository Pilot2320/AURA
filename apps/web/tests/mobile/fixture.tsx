/** Изолированные браузерные проверки настоящих компонентов. В production-сборку эта страница не входит. */

import type { DirectChannel, EquippedItem, User, VoiceRoom } from '@aura/contracts'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
  useRouterState,
} from '@tanstack/react-router'
import { domAnimation, LazyMotion } from 'motion/react'
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { AppearanceSync } from '../../src/app/providers/AppearanceSync'
import { ViewportSync } from '../../src/app/providers/ViewportSync'
import { dmQueries } from '../../src/entities/dm'
import { friendQueries } from '../../src/entities/friend'
import { guildQueries } from '../../src/entities/guild'
import { MessageItem, messageKeys, useComposer } from '../../src/entities/message'
import { NoteView } from '../../src/entities/message/ui/Notes'
import { useSession } from '../../src/entities/session'
import { shopQueries } from '../../src/entities/shop'
import { designItems } from '../../src/entities/shop/lib/designs'
import { useUnread } from '../../src/entities/unread'
import { Avatar, Nick, PlayerCardView, userQueries } from '../../src/entities/user'
import { voiceQueries } from '../../src/entities/voice'
import { DesktopAppPrompt, DesktopDownload } from '../../src/features/desktop-download'
import { CookieNotice } from '../../src/features/privacy/ui/CookieNotice'
import { MessageComposer } from '../../src/features/send-message'
import { NoteRecorder } from '../../src/features/send-message/ui/NoteRecorder'
import { MyLook } from '../../src/features/shop/ui/MyLook'
import { ShopDialog } from '../../src/features/shop/ui/ShopDialog'
import { PetEditorWorkspace } from '../../src/pages/pet-editor/ui/PetEditorPage'
import { parseSettingsSearch, useSettingsNav } from '../../src/shared/lib/settings'
import { Button, ColorPicker, GlassPanel, Select, Toaster } from '../../src/shared/ui'
import { DmList } from '../../src/widgets/dm-list'
import { FriendsPanel } from '../../src/widgets/friends-panel'
import { ClanOnlineTile } from '../../src/widgets/live-tiles/ui/ClanOnlineTile'
import { SettingsHost } from '../../src/widgets/settings-sheet'
import { SettingsSheet } from '../../src/widgets/settings-sheet/ui/SettingsSheet'
import { VoiceTile } from '../../src/widgets/voice-stage/ui/VoiceTile'
import '../../src/app/styles/index.css'
import '../../src/pages/home/ui/HomeLayout.css'
import '../../src/widgets/chat-panel/ui/ChatPanel.css'
import '../../src/widgets/live-tiles/ui/LiveTiles.css'
import '../../src/widgets/mobile-tabs/ui/MobileTabs.css'
import '../../src/widgets/voice-hud/ui/VoiceHud.css'
import '../../src/widgets/voice-stage/ui/VoiceStage.css'
import '../../src/pages/shop/ui/ShopPage.css'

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

const profile: User = {
  ...me,
  avatarUrl: '/favicon.svg',
  bannerUrl: '/favicon.svg',
  look: {
    nick: { style: 'glow', colors: ['#ff0000', '#00ff00'] },
    frame: 'ice',
    card: { pattern: 'stripes', colors: ['#ff0000', '#00ff00'] },
    status: { text: 'Проверка профиля' },
    page: { scene: 'pink', accent: '#00ff00', games: ['CS2'] },
  },
}
if (
  new URLSearchParams(location.search).has('personalization') ||
  new URLSearchParams(location.search).has('my-look') ||
  new URLSearchParams(location.search).has('privacy')
) {
  client.setQueryData(userQueries.me().queryKey, profile)
  client.setQueryData(userQueries.all().queryKey, [profile])
  client.setQueryData(shopQueries.appearance(me.id, me.id).queryKey, { equipped: [] })
}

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

function ControlsCase() {
  const [open, setOpen] = useState(false)
  return (
    <main id="quality-controls" style={{ height: '100%', overflow: 'auto', padding: 16 }}>
      <div style={{ display: 'grid', gap: 16, maxWidth: 560 }}>
        {(['sm', 'md', 'lg'] as const).map((size) => (
          <div key={size} data-size={size} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <Button size={size} variant="primary">
              Основная
            </Button>
            <Button size={size} icon="settings">
              Настройки
            </Button>
            <Button size={size} icon="close" aria-label={`Закрыть ${size}`} />
            <Button size={size} loading>
              Загрузка
            </Button>
            <Button size={size} disabled>
              Недоступно
            </Button>
          </div>
        ))}
        <Button variant="primary" onClick={() => setOpen(true)}>
          Состав и подтверждение
        </Button>
        <Button>Очень длинная подпись кнопки для узкого экрана и проверки переноса текста</Button>
      </div>
      {open && (
        <ShopDialog title="Состав коллекции" onClose={() => setOpen(false)}>
          <div className="shop-odds-list">
            {Array.from({ length: 30 }, (_, i) => `Тестовый предмет ${i + 1}`).map((name) => (
              <div key={name}>
                <span>{name}</span>
                <b>3,33%</b>
              </div>
            ))}
          </div>
          <div className="shop-actions">
            <Button onClick={() => setOpen(false)}>Подтвердить выбор</Button>
          </div>
        </ShopDialog>
      )}
    </main>
  )
}

function DesktopPromptCase() {
  const app = useRouterState({ select: (state) => state.location.search.settings === 'app' })
  return (
    <main style={{ height: '100%', overflow: 'auto', padding: 24 }}>
      <h1>Приложение AURA</h1>
      <DesktopAppPrompt />
      {app && <DesktopDownload />}
    </main>
  )
}

function PersonalizationCase() {
  const nav = useSettingsNav()
  const equip = (renderer: string | null) => {
    const equipped: EquippedItem[] = renderer
      ? [
          {
            inventoryId: '00000000-0000-4000-8000-000000000001',
            itemId: renderer,
            name: 'Предмет для проверки',
            category: renderer.startsWith('theme-') ? 'theme' : 'avatar_frame',
            rarity: 'blue',
            definition: { renderer_key: renderer },
          },
        ]
      : []
    client.setQueryData(shopQueries.appearance(me.id, me.id).queryKey, { equipped })
  }
  return (
    <main style={{ height: '100%', overflow: 'auto', padding: 24 }}>
      <AppearanceSync />
      <Button onClick={() => nav.openUser('profile')}>Открыть данные профиля</Button>
      <Button onClick={() => nav.openUser('appearance')}>Открыть параметры интерфейса</Button>
      <Button onClick={() => equip('theme-graphite-still-v1')}>Надеть тёмную тему</Button>
      <Button onClick={() => equip('theme-polar-porcelain-v1')}>Надеть светлую тему</Button>
      <Button onClick={() => equip('avatar_frame-classic-blue')}>Надеть рамку</Button>
      <Button onClick={() => equip(null)}>Снять предметы</Button>
      <div style={{ maxWidth: 340 }}>
        <PlayerCardView user={profile} />
      </div>
      <SettingsHost />
    </main>
  )
}

function MyLookCase() {
  const nav = useSettingsNav()
  const [equipped, setEquipped] = useState<EquippedItem[]>([])
  const [disabled, setDisabled] = useState(false)
  const [choice, setChoice] = useState('')
  const original = designItems.find((item) => item.kind === 'avatar')
  if (!original) throw new Error('Avatar asset missing')
  const avatar: EquippedItem = {
    inventoryId: '00000000-0000-4000-8000-000000000001',
    itemId: original.id,
    name: original.name,
    category: 'avatar',
    rarity: original.rarity,
    definition: original.definition,
  }
  const frame: EquippedItem = {
    inventoryId: '00000000-0000-4000-8000-000000000002',
    itemId: 'avatar_frame-classic-blue',
    name: 'Рамка для проверки',
    category: 'avatar_frame',
    rarity: 'blue',
    definition: { renderer_key: 'avatar_frame-classic-blue' },
  }
  const sound: EquippedItem = {
    inventoryId: '00000000-0000-4000-8000-000000000003',
    itemId: 'sound_pack-classic-blue',
    name: 'Набор звуков прежнего каталога',
    category: 'sound_pack',
    rarity: 'blue',
    definition: { renderer_key: 'sound_pack-classic-blue' },
  }
  useEffect(() => {
    client.setQueryData(shopQueries.appearance(me.id, me.id).queryKey, { equipped })
  }, [equipped])
  const wear = (item: EquippedItem) =>
    setEquipped((previous) => [...previous.filter((entry) => entry.category !== item.category), item])
  return (
    <main style={{ height: '100%', overflow: 'auto', padding: 24 }}>
      <AppearanceSync />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
        <Button onClick={() => wear(avatar)}>Надеть тестовый аватар</Button>
        <Button onClick={() => wear(frame)}>Надеть тестовую рамку</Button>
        <Button onClick={() => wear(sound)}>Надеть тестовый звук</Button>
        <Button onClick={() => setDisabled((value) => !value)}>Переключить блокировку</Button>
      </div>
      <MyLook
        uid={me.id}
        equipped={equipped}
        disabled={disabled}
        petsEnabled={false}
        onChoose={setChoice}
        onBrowse={() => setChoice('all')}
        onEditProfile={() => nav.openUser('profile')}
        onRemove={(item) =>
          setEquipped((previous) => previous.filter((entry) => entry.inventoryId !== item.inventoryId))
        }
      />
      <output data-look-choice>{choice}</output>
      <SettingsHost />
    </main>
  )
}

const nicknameStyle: EquippedItem = {
  itemId: 'nickname-lab',
  inventoryId: '00000000-0000-4000-8000-000000000001',
  name: 'Оформление ника',
  category: 'nickname_style',
  rarity: 'gold',
  definition: { renderer_key: 'nickname_style-classic-gold' },
}

if (new URLSearchParams(location.search).has('dm-grid')) {
  const avatar = designItems.find((item) => item.kind === 'avatar')
  const frame = designItems.find((item) => item.kind === 'frame')
  if (!avatar || !frame) throw new Error('Profile artwork missing')
  const names = [
    'БезРамки',
    'ЗагруженноеФото',
    'МагазинныйАватар',
    'ФотоСрамкой',
    'АватарСрамкой',
    'ОченьДлинныйНикДляПроверкиКолонки',
  ]
  const users: User[] = names.map((nickname, index) => ({
    id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    nickname,
    initials: 'ТЕ',
    color: '#8b5cff',
    presence: index % 2 ? 'online' : 'offline',
    ...(index > 0 ? { avatarUrl: '/favicon.svg' } : {}),
    ...(index === 5 ? { team: ['frontend'] as const } : {}),
  }))
  users.forEach((user, index) => {
    const assets = index === 2 ? [avatar] : index === 3 ? [frame] : index >= 4 ? [avatar, frame] : []
    const equipped: EquippedItem[] = assets.map((item, assetIndex) => ({
      itemId: item.id,
      inventoryId: `10000000-0000-4000-8000-${String(index * 2 + assetIndex).padStart(12, '0')}`,
      category: item.kind === 'frame' ? 'avatar_frame' : 'avatar',
      rarity: item.rarity,
      name: item.name,
      definition: item.definition,
    }))
    if (index === 5) equipped.push(nicknameStyle)
    client.setQueryData(shopQueries.appearance(me.id, user.id).queryKey, { equipped })
  })
  const dms: DirectChannel[] = users.map((user, index) => ({
    id: `dm-grid-${index}`,
    userId: user.id,
    lastMessage: `Сообщение от ${user.nickname} — длинный текст для проверки обрезки`,
    ...(index !== 4 ? { lastMessageAt: new Date(Date.now() - index * 3600_000).toISOString() } : {}),
  }))
  const calls: VoiceRoom[] = [0, 2, 5].map((index) => ({
    channelId: dms[index]?.id ?? '',
    participantIds: [me.id],
    mutedIds: [],
    deafenedIds: [],
  }))
  client.setQueryData(userQueries.all().queryKey, users)
  client.setQueryData(dmQueries.all().queryKey, dms)
  client.setQueryData(friendQueries.all().queryKey, [])
  client.setQueryData(voiceQueries.dmRooms().queryKey, calls)
  useUnread.getState().replace({
    'dm-grid-0': { count: 2, mentions: 0, guildId: null },
    'dm-grid-5': { count: 145, mentions: 0, guildId: null },
  })
}

const styledUser: User = { ...me, id: 'nickname-player', team: ['frontend'], activity: 'Играет в AURA' }
if (new URLSearchParams(location.search).has('nicknames')) {
  client.setQueryData(shopQueries.appearance(me.id, styledUser.id).queryKey, { equipped: [nicknameStyle] })
  client.setQueryData(userQueries.all().queryKey, [styledUser])
  client.setQueryData(friendQueries.all().queryKey, [
    { userId: styledUser.id, status: 'friend', since: '2026-11-26T12:00:00Z' },
  ])
  client.setQueryData(guildQueries.members('nickname-clan').queryKey, [
    { ...styledUser, role: 'captain', guildNickname: 'ДругойДлинныйНикВнутриКлана2026' },
  ])
}

function NicknamesCase() {
  return (
    <div
      style={{
        height: '100%',
        overflowY: 'auto',
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr)',
        gridAutoRows: 'max-content',
        alignContent: 'start',
        gap: 12,
        padding: 8,
      }}
    >
      <div className="chat">
        <header className="chat__head">
          <Avatar user={styledUser} size={32} />
          <h1 className="chat__title">
            <Nick user={styledUser} />
          </h1>
          <span className="chat__head-actions">
            <button type="button" className="icon-btn" aria-label="Приложения">
              +
            </button>
            <button type="button" className="icon-btn" aria-label="Позвонить">
              ☎
            </button>
          </span>
        </header>
        <MessageItem
          author={styledUser}
          onAuthorClick={() => undefined}
          message={{
            id: 'nickname-message',
            channelId: 'mobile',
            authorId: styledUser.id,
            text: 'Ответ на сообщение',
            createdAt: '2026-11-26T12:00:00Z',
          }}
          quote={{ author: styledUser, text: 'Текст цитаты должен остаться видимым' }}
        />
      </div>
      <FriendsPanel />
      <ClanOnlineTile guildId="nickname-clan" />
      <ul className="voice__grid">
        <VoiceTile user={styledUser} speaking={false} muted={false} deafened={false} streaming={false} isMe />
      </ul>
      <div style={{ width: 230, maxWidth: '100%' }}>
        <PlayerCardView user={styledUser} />
      </div>
    </div>
  )
}

function Fixture() {
  const recorder = new URLSearchParams(location.search).has('recorder')
  const hud = new URLSearchParams(location.search).has('hud')
  return (
    <QueryClientProvider client={client}>
      <LazyMotion features={domAnimation}>
        <ViewportSync />
        {new URLSearchParams(location.search).has('privacy') ? (
          <>
            <SettingsHost />
            <CookieNotice />
          </>
        ) : new URLSearchParams(location.search).has('nicknames') ? (
          <NicknamesCase />
        ) : new URLSearchParams(location.search).has('dm-grid') ? (
          <main
            data-dm-grid
            style={{
              display: 'grid',
              gridTemplateRows: 'minmax(0, 1fr)',
              width: 280,
              maxWidth: '100%',
              height: '100%',
            }}
          >
            <DmList />
          </main>
        ) : new URLSearchParams(location.search).has('my-look') ? (
          <MyLookCase />
        ) : new URLSearchParams(location.search).has('personalization') ? (
          <PersonalizationCase />
        ) : new URLSearchParams(location.search).has('desktop-prompt') ? (
          <DesktopPromptCase />
        ) : new URLSearchParams(location.search).has('pet-editor') ? (
          <main style={{ height: '100%', overflow: 'auto' }}>
            <PetEditorWorkspace uid="fixture" />
          </main>
        ) : new URLSearchParams(location.search).has('quality') ? (
          <ControlsCase />
        ) : (
          <>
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
          </>
        )}
      </LazyMotion>
    </QueryClientProvider>
  )
}

const fixtureRoute = createRootRoute({ component: Fixture, validateSearch: parseSettingsSearch })
const router = createRouter({
  routeTree: fixtureRoute.addChildren([
    createRoute({ getParentRoute: () => fixtureRoute, path: '/home' }),
    createRoute({ getParentRoute: () => fixtureRoute, path: '/home/dm/$userId' }),
  ]),
  history: createMemoryHistory({ initialEntries: [`/${location.search}`] }),
})

const root = document.getElementById('root')
if (root)
  createRoot(root).render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  )

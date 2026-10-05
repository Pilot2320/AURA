import type {
  Channel,
  DirectChannel,
  Guild,
  LiveStream,
  Message,
  Relationship,
  Tournament,
  User,
  VoiceRoom,
  VoiceSession,
} from '@aura/contracts'

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString()

export const me: User = {
  id: 'u-max',
  nickname: 'maxwell',
  initials: 'MX',
  color: '#2E9F8F',
  presence: 'online',
}

export const users: User[] = [
  me,
  {
    id: 'u-lizzy',
    nickname: 'lizzy',
    initials: 'LZ',
    color: '#E0569A',
    rank: 'Золото II',
    presence: 'online',
    activity: 'Ищет пати',
  },
  {
    id: 'u-den',
    nickname: 'denchik',
    initials: 'DN',
    color: '#3A7BDB',
    rank: 'Платина I',
    presence: 'online',
    activity: 'В лобби',
  },
  {
    id: 'u-anya',
    nickname: 'anyaGG',
    initials: 'AG',
    color: '#7B4DFF',
    role: 'captain',
    presence: 'streaming',
    activity: 'Стримит · 128 зрителей',
  },
  {
    id: 'u-kirito',
    nickname: 'kirito',
    initials: 'KR',
    color: '#0E7490',
    presence: 'in-game',
    activity: 'Ранкед · 24 мин',
  },
  {
    id: 'u-iris',
    nickname: 'iris',
    initials: 'IR',
    color: '#F08A3C',
    presence: 'in-game',
    activity: 'Тренировка · 1 ч',
  },
  {
    id: 'u-hugin',
    nickname: 'hugin',
    initials: 'HG',
    color: '#5B6BE0',
    rank: 'Алмаз III',
    presence: 'online',
    activity: 'Ищет клан',
  },
  {
    id: 'u-vex',
    nickname: 'vex',
    initials: 'VX',
    color: '#C2410C',
    presence: 'offline',
  },
  {
    id: 'u-nova',
    nickname: 'nova',
    initials: 'NV',
    color: '#0F9D7A',
    rank: 'Серебро I',
    presence: 'offline',
  },
]

export const guilds: Guild[] = [
  {
    id: 'night-raid',
    name: 'Night Raid',
    short: 'NR',
    kind: 'clan',
    scene: 'violet',
    membersTotal: 48,
    membersOnline: 14,
  },
  {
    id: 'pixel-party',
    name: 'Pixel Party',
    short: 'PX',
    kind: 'community',
    scene: 'pink',
    membersTotal: 320,
    membersOnline: 41,
    unread: 5,
  },
  {
    id: 'indie',
    name: 'Инди-клуб',
    short: 'ИН',
    kind: 'community',
    scene: 'teal',
    membersTotal: 90,
    membersOnline: 7,
  },
  {
    id: 'speedrun',
    name: 'Speedrun',
    short: 'SR',
    kind: 'community',
    scene: 'gold',
    membersTotal: 56,
    membersOnline: 3,
  },
]

export const channels: Channel[] = [
  { id: 'general', guildId: 'night-raid', name: 'общий', kind: 'text' },
  {
    id: 'lfg',
    guildId: 'night-raid',
    name: 'поиск-тиммейтов',
    topic: 'Собираем пати и ищем людей в команду',
    kind: 'text',
  },
  { id: 'clips', guildId: 'night-raid', name: 'клипы', kind: 'text', unread: 7 },
  { id: 'tournaments', guildId: 'night-raid', name: 'турниры', kind: 'text' },
  { id: 'memes', guildId: 'night-raid', name: 'мемы', kind: 'text' },
  { id: 'lobby', guildId: 'night-raid', name: 'Лобби', kind: 'voice' },
  { id: 'ranked', guildId: 'night-raid', name: 'Ранкед 5×5', kind: 'voice' },
  { id: 'afk', guildId: 'night-raid', name: 'AFK', kind: 'voice' },
  {
    id: 'px-general',
    guildId: 'pixel-party',
    name: 'общий',
    topic: 'Пиксель-арт, инди и всё вокруг',
    kind: 'text',
  },
  { id: 'px-art', guildId: 'pixel-party', name: 'арт', kind: 'text', unread: 5 },
  {
    id: 'indie-general',
    guildId: 'indie',
    name: 'общий',
    topic: 'Во что играем на этой неделе',
    kind: 'text',
  },
  { id: 'indie-devlog', guildId: 'indie', name: 'девлоги', kind: 'text' },
  { id: 'sr-general', guildId: 'speedrun', name: 'общий', topic: 'Рекорды, роуты и сплиты', kind: 'text' },
  { id: 'sr-routes', guildId: 'speedrun', name: 'роуты', kind: 'text' },
]

export const messages: Message[] = [
  {
    id: 'm1',
    channelId: 'lfg',
    authorId: 'u-lizzy',
    createdAt: minutesAgo(12),
    text: 'Кто на ранкед вечером? Нужны двое в пати, ранг от золота.',
  },
  {
    id: 'm2',
    channelId: 'lfg',
    authorId: 'u-den',
    createdAt: minutesAgo(9),
    text: 'Я в деле после 20:00. Беру саппорта.',
    reactions: [
      { key: 'fire', count: 5, reactedByMe: true },
      { key: 'thumbs-up', count: 2, reactedByMe: false },
    ],
  },
  {
    id: 'm3',
    channelId: 'lfg',
    authorId: 'u-anya',
    createdAt: minutesAgo(3),
    text: 'Залила вчерашний клатч 1 на 3, оцените',
    attachments: [{ kind: 'clip', title: 'Клатч 1v3 · Ранкед', durationSec: 42, views: 1200 }],
  },
  {
    id: 'm4',
    channelId: 'lfg',
    authorId: 'u-max',
    createdAt: minutesAgo(0),
    text: '@denchik го, собираю лобби. Залетайте!',
  },
]

/** Кто в каких голосовых каналах Night Raid */
export const voiceRooms: VoiceRoom[] = [
  {
    channelId: 'lobby',
    participantIds: ['u-anya', 'u-den', 'u-lizzy', 'u-max'],
    mutedIds: ['u-lizzy'],
    deafenedIds: [],
    streamerId: 'u-anya',
    activity: 'Ранкед 5×5 · счёт 9:7 · 24 мин',
  },
  { channelId: 'ranked', participantIds: ['u-kirito', 'u-iris'], mutedIds: [], deafenedIds: ['u-iris'] },
  { channelId: 'afk', participantIds: [], mutedIds: [], deafenedIds: [] },
]

/** Вы сейчас в лобби Night Raid */
export const voiceSession: VoiceSession = {
  ...(voiceRooms[0] as VoiceRoom),
  guildId: 'night-raid',
  channelName: 'Лобби',
  speakingIds: [],
  pingMs: 24,
}

export const tournament: Tournament = {
  id: 't1',
  guildId: 'night-raid',
  title: 'Турнир клана',
  startsAt: new Date(Date.now() + (2 * 3600 + 14 * 60 + 33) * 1000).toISOString(),
  teamsRegistered: 12,
  teamsMax: 16,
  prize: 'роль «Чемпион»',
  joined: false,
}

export const liveStream: LiveStream = { id: 's1', hostId: 'u-anya', title: 'Ранкед 5×5', viewers: 128 }

/** Друзья и заявки текущего пользователя */
export const relationships: Relationship[] = [
  { userId: 'u-lizzy', status: 'friend', since: minutesAgo(60 * 24 * 40) },
  { userId: 'u-den', status: 'friend', since: minutesAgo(60 * 24 * 21) },
  { userId: 'u-anya', status: 'friend', since: minutesAgo(60 * 24 * 90) },
  { userId: 'u-kirito', status: 'friend', since: minutesAgo(60 * 24 * 7) },
  { userId: 'u-iris', status: 'friend', since: minutesAgo(60 * 24 * 3) },
  { userId: 'u-nova', status: 'friend', since: minutesAgo(60 * 24 * 120) },
  { userId: 'u-hugin', status: 'incoming', since: minutesAgo(35) },
  { userId: 'u-vex', status: 'outgoing', since: minutesAgo(60 * 5) },
]

export const directChannels: DirectChannel[] = [
  {
    id: 'dm-lizzy',
    userId: 'u-lizzy',
    lastMessage: 'Ок, тогда в 20:00 в лобби',
    lastMessageAt: minutesAgo(4),
    unread: 2,
  },
  { id: 'dm-anya', userId: 'u-anya', lastMessage: 'Глянь клип, там жесть 😄', lastMessageAt: minutesAgo(48) },
  { id: 'dm-den', userId: 'u-den', lastMessage: 'gg', lastMessageAt: minutesAgo(60 * 26) },
]

messages.push(
  {
    id: 'px1',
    channelId: 'px-general',
    authorId: 'u-iris',
    createdAt: minutesAgo(30),
    text: 'Закончила спрайты для джема, кто глянет анимацию?',
  },
  {
    id: 'px2',
    channelId: 'px-general',
    authorId: 'u-lizzy',
    createdAt: minutesAgo(22),
    text: 'Кидай, посмотрю 👀',
  },
  {
    id: 'in1',
    channelId: 'indie-general',
    authorId: 'u-kirito',
    createdAt: minutesAgo(64),
    text: 'Кто прошёл новую метроидванию? Стоит своих денег?',
  },
  {
    id: 'in2',
    channelId: 'indie-general',
    authorId: 'u-den',
    createdAt: minutesAgo(50),
    text: 'Стоит. Босс на втором биоме — боль',
  },
  {
    id: 'sr1',
    channelId: 'sr-general',
    authorId: 'u-anya',
    createdAt: minutesAgo(15),
    text: 'Новый PB: 23:41 в any%. Скип на втором уровне наконец получился',
    reactions: [{ key: 'fire', count: 9, reactedByMe: false }],
  },
  {
    id: 'dm1',
    channelId: 'dm-lizzy',
    authorId: 'u-lizzy',
    createdAt: minutesAgo(9),
    text: 'Привет! Сегодня катаем ранкед?',
  },
  {
    id: 'dm2',
    channelId: 'dm-lizzy',
    authorId: 'u-max',
    createdAt: minutesAgo(7),
    text: 'Да, только после восьми. Возьмём ещё denchik',
  },
  { id: 'dm3', channelId: 'dm-lizzy', authorId: 'u-lizzy', createdAt: minutesAgo(5), text: 'Отлично' },
  {
    id: 'dm4',
    channelId: 'dm-lizzy',
    authorId: 'u-lizzy',
    createdAt: minutesAgo(4),
    text: 'Ок, тогда в 20:00 в лобби',
  },
  {
    id: 'dm5',
    channelId: 'dm-anya',
    authorId: 'u-anya',
    createdAt: minutesAgo(48),
    text: 'Глянь клип, там жесть 😄',
    attachments: [{ kind: 'clip', title: 'Эйс на последней секунде', durationSec: 27, views: 840 }],
  },
  { id: 'dm6', channelId: 'dm-den', authorId: 'u-den', createdAt: minutesAgo(60 * 26), text: 'gg' },
)

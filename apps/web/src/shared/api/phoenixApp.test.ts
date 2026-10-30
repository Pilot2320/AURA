import { afterEach, expect, it, vi } from 'vitest'
import {
  configureRealtimeToken,
  createAppTransport,
  refreshRealtimeAuthentication,
  resetRealtime,
} from './phoenixApp'

const mock = vi.hoisted(() => {
  const channel = () => ({
    on: vi.fn(() => 1),
    off: vi.fn(),
    leave: vi.fn(),
    push: vi.fn(),
    join: vi.fn(() => ({ receive: vi.fn() })),
  })
  const channels: ReturnType<typeof channel>[] = []
  const socket = {
    isConnected: vi.fn(() => false),
    connect: vi.fn(),
    disconnect: vi.fn((done?: () => void) => done?.()),
    onOpen: vi.fn(),
    onError: vi.fn(),
    onClose: vi.fn(),
    channel: vi.fn(() => {
      const ch = channel()
      channels.push(ch)
      return ch
    }),
  }
  return { channels, socket }
})
vi.mock('phoenix', () => ({
  Socket: class {
    constructor() {
      Object.assign(this, mock.socket)
    }
  },
}))
afterEach(() => {
  resetRealtime()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
  mock.channels.length = 0
})

it('logout закрывает сокет, покидает личные топики и снимает привязки прежнего аккаунта', () => {
  vi.stubGlobal('window', { addEventListener: vi.fn(), matchMedia: () => ({ matches: false }) })
  vi.stubGlobal('document', { addEventListener: vi.fn() })
  configureRealtimeToken(() => 'token')
  const transport = createAppTransport()
  transport.subscribe('message:created', vi.fn())
  transport.join('user:first')
  const first = mock.channels[0]
  resetRealtime()
  expect(mock.socket.disconnect).toHaveBeenCalled()
  expect(first?.leave).toHaveBeenCalledOnce()
  expect(first?.off).toHaveBeenCalled()
  transport.join('user:second')
  expect(mock.socket.channel).toHaveBeenLastCalledWith('user:second', {})
  expect(mock.channels).toHaveLength(2)
})

it('обновление access-токена переподключает сокет с сохранением подписок', () => {
  vi.stubGlobal('window', { addEventListener: vi.fn(), matchMedia: () => ({ matches: false }) })
  vi.stubGlobal('document', { addEventListener: vi.fn() })
  configureRealtimeToken(() => 'new-token')
  const transport = createAppTransport()
  transport.join('user:current')
  refreshRealtimeAuthentication()
  expect(mock.socket.connect).toHaveBeenCalledTimes(2)
  expect(mock.channels[0]?.leave).not.toHaveBeenCalled()
})

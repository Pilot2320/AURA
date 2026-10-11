export { type ConnectionStatus, connection, useConnectionStatus } from './connection'
export { ApiError, configureAuth, http, uploadMedia } from './http'
export type { RealtimeTransport } from './realtime'
export { type StreamSource, streamEngine, useStreamRuntime } from './stream/streamEngine'
export * from './voice'

import { createAppTransport } from './phoenixApp'
/** Единый real-time транспорт приложения: Phoenix Channels сервиса messaging */
export const realtime = createAppTransport()

export { ApiError, configureAuth, http, uploadMedia } from './http'
export { createPhoenixTransport } from './phoenixTransport'
export { createLocalTransport, type RealtimeTransport } from './realtime'

import { createAppTransport } from './phoenixApp'
/** Локальная шина на моках, Phoenix Channels — когда messaging настоящий. */
export const realtime = createAppTransport()

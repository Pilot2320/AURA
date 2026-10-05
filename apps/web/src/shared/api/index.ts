export { ApiError, configureAuth, http } from './http'
export { createPhoenixTransport } from './phoenixTransport'
export { createLocalTransport, type RealtimeTransport } from './realtime'

import { createLocalTransport } from './realtime'
/** Единый экземпляр транспорта на приложение. Замена на Phoenix — в одной строке. */
export const realtime = createLocalTransport()

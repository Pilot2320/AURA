/** Все переменные окружения читаются только здесь — остальной код импортирует `env`. */

export type Service = 'auth' | 'core' | 'messaging' | 'media'

/** VITE_REAL_API=auth,core — эти сервисы ходят в настоящий API, остальные на моках */
const realServices = new Set(
  (import.meta.env.VITE_REAL_API ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
)
/** VITE_USE_MOCKS=false — все сервисы настоящие (короткая запись для полной интеграции) */
const allReal = import.meta.env.VITE_USE_MOCKS === 'false'

export const env = {
  /** Сервис работает на моках? Переключение на настоящий API — по одному сервису */
  mocks: (service: Service) => !allReal && !realServices.has(service),
  /** Относительные пути: в dev их проксирует Vite на gateway :8080, на staging Caddy раздаёт фронт сам */
  apiUrl: import.meta.env.VITE_API_URL ?? '/api',
  socketUrl: import.meta.env.VITE_SOCKET_URL ?? '/socket',
} as const

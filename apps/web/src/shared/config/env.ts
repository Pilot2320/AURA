/** Все переменные окружения читаются только здесь — остальной код импортирует `env`. */

export const env = {
  /** Относительные пути: в dev их проксирует Vite на сервисы, в проде Caddy раздаёт фронт и API с одного домена */
  apiUrl: import.meta.env.VITE_API_URL ?? '/api',
  socketUrl: import.meta.env.VITE_SOCKET_URL ?? '/socket',
} as const

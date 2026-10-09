/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_API_URL?: string
  readonly VITE_SOCKET_URL?: string
}

/** Версия фронтенда из package.json (vite.config.ts → define) */
declare const __APP_VERSION__: string

import { fileURLToPath, URL } from 'node:url'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import { defineConfig, type ProxyOptions } from 'vite'
import pkg from './package.json' with { type: 'json' }

const stripApi: ProxyOptions['rewrite'] = (path) => path.replace(/^\/api/, '')

export default defineConfig({
  // Версия фронтенда из package.json — видна в подвале настроек (правила нумерации — CHANGELOG.md)
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [react(), babel({ presets: [reactCompilerPreset()] }), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port: 5173,
    // Один origin с API. В dev Vite сам разводит пути по сервисам, CORS не нужен.
    proxy: {
      // Прямо в сервисы на хосте, теми же правилами, что шлюз на проде (infra/gateway.caddy).
      // Ключ с «^» — регулярное выражение; порядок важен, последним — core
      '/api/auth': { target: 'http://127.0.0.1:4001', rewrite: stripApi },
      '^/api/(channels/[^/]+/(messages|read)|messages|dms|me/unread)(/|\\?|$)': {
        target: 'http://127.0.0.1:4003',
        rewrite: stripApi,
      },
      '^/api/(media|voice|streams|me/following|guilds/[^/]+/(voice|streams))(/|\\?|$)': {
        target: 'http://127.0.0.1:4004',
        rewrite: stripApi,
      },
      '/api': { target: 'http://127.0.0.1:4002', rewrite: stripApi },
      '/socket': { target: 'ws://127.0.0.1:4003', ws: true },
      '/desktop': { target: 'http://127.0.0.1:4005' },
    },
  },
})

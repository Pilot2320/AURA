import { createHash } from 'node:crypto'
import { fileURLToPath, URL } from 'node:url'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import { defineConfig, type Plugin, type ProxyOptions } from 'vite'
import pkg from './package.json' with { type: 'json' }

const stripApi: ProxyOptions['rewrite'] = (path) => path.replace(/^\/api/, '')

/**
 * Content-Security-Policy в <meta> собранного index.html: браузер выполняет только наши файлы и единственный
 * встроенный скрипт (тема до отрисовки — по хешу), даже если где-то проскочит внедрённый HTML. Только для сборки:
 * dev-сервер Vite живёт на встроенных скриптах. frame-ancestors в <meta> не работает — это заголовок шлюза (#50)
 */
function contentSecurityPolicy(): Plugin {
  return {
    name: 'aura-csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(
          (m) =>
            `'sha256-${createHash('sha256')
              .update(m[1] ?? '')
              .digest('base64')}'`,
        )
        const policy = [
          "default-src 'self'",
          `script-src 'self' ${inline.join(' ')}`,
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' data: https://fonts.gstatic.com",
          "img-src 'self' data: blob: https:",
          "media-src 'self' blob: https:",
          // API и сокет — свой адрес; LiveKit (голос, эфиры) — адрес из ответа сервера, поэтому https:/wss:
          "connect-src 'self' https: wss:",
          'frame-src https://yandex.ru',
          "worker-src 'self' blob:",
          "object-src 'none'",
          "base-uri 'self'",
          "form-action 'self'",
        ].join('; ')
        return html.replace(
          '<head>',
          `<head>
    <meta http-equiv="Content-Security-Policy" content="${policy}" />`,
        )
      },
    },
  }
}

export default defineConfig({
  // Версия фронтенда из package.json — видна в подвале настроек (правила нумерации — CHANGELOG.md)
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [react(), babel({ presets: [reactCompilerPreset()] }), tailwindcss(), contentSecurityPolicy()],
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
      '^/api/(channels/[^/]+/(messages|read)|messages|dms|me/unread|chats/[^/]+/places|places)(/|\\?|$)': {
        target: 'http://127.0.0.1:4003',
        rewrite: stripApi,
      },
      '^/api/(media|voice|streams|me/following|guilds/[^/]+/(voice|streams)|users/[^/]+/(follow|followers|stream-channel))(/|\\?|$)':
        {
          target: 'http://127.0.0.1:4004',
          rewrite: stripApi,
        },
      '/api': { target: 'http://127.0.0.1:4002', rewrite: stripApi },
      '/socket': { target: 'ws://127.0.0.1:4003', ws: true },
      '/desktop': { target: 'http://127.0.0.1:4005' },
    },
  },
})

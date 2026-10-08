import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { router } from './app/router/router'

const root = document.getElementById('root')
if (!root) throw new Error('#root не найден')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Заставка из index.html держится, пока роутер не откроет первую страницу (сессия восстановлена) — потом тает
const splash = document.getElementById('splash')
if (splash) {
  const unsubscribe = router.subscribe('onResolved', () => {
    unsubscribe()
    splash.classList.add('splash--hide')
    splash.addEventListener('transitionend', () => splash.remove(), { once: true })
  })
}

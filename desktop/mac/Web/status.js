(() => {
  const desktop = window.auraDesktop
  let previous
  let timer
  const control = names => [...document.querySelectorAll('button[aria-label]')].find(button =>
    !button.disabled && button.getClientRects().length && names.includes(button.getAttribute('aria-label')))
  const pressed = button => button?.getAttribute('aria-pressed') === 'true'

  function update() {
    timer = undefined
    const mic = control(['Микрофон', 'Выключить микрофон', 'Включить микрофон'])
    const sound = control(['Звук', 'Выключить звук', 'Включить звук'])
    const screen = control(['Экран', 'Демонстрация экрана', 'Показать экран', 'Остановить демонстрацию', 'Остановить показ экрана'])
    const leave = control(['Выйти', 'Отключиться', 'Покинуть звонок'])
    const engine = window.__auraVoice
    let snapshot
    try { snapshot = engine?.snapshot?.() } catch {}
    const state = {
      active: snapshot?.connected ?? engine?.connected ?? !!(leave && (mic || sound || screen)),
      mic: snapshot?.micMuted ?? (pressed(mic) || mic?.getAttribute('aria-label') === 'Включить микрофон'),
      sound: snapshot?.deafened ?? (pressed(sound) || sound?.getAttribute('aria-label') === 'Включить звук'),
      screen: !!screen,
      leave: !!leave || !!engine?.command,
    }
    const next = JSON.stringify(state)
    if (previous !== next) {
      previous = next
      desktop.invoke('callStatus', state).catch(() => {})
    }
  }

  function schedule() { if (timer == null) timer = setTimeout(update, 120) }
  function start() {
    new MutationObserver(schedule).observe(document.body, {
      subtree: true, childList: true, attributes: true,
      attributeFilter: ['aria-pressed', 'aria-label', 'hidden', 'disabled'],
    })
    update()
  }
  desktop.on('hotkey', schedule)
  if (document.body) start()
  else document.addEventListener('DOMContentLoaded', start, { once: true })
})()

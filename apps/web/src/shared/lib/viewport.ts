/** Подгоняет приложение под видимую область: iOS-клавиатура не уменьшает 100dvh. */
export function trackViewport() {
  const root = document.documentElement
  const viewport = window.visualViewport
  const mobile = window.matchMedia('(max-width: 820px), (pointer: coarse)')
  let frame = 0

  const reset = () => {
    root.style.removeProperty('--app-height')
    root.style.removeProperty('--app-top')
    delete root.dataset.keyboardOpen
  }
  const update = () => {
    frame = 0
    if (!mobile.matches) return reset()
    // Масштабирование пальцами остаётся браузерным: не перестраиваем страницу при pinch-to-zoom.
    if (viewport && Math.abs(viewport.scale - 1) > 0.05) return
    const height = Math.round(viewport?.height ?? window.innerHeight)
    const top = Math.max(0, Math.round(viewport?.offsetTop ?? 0))
    const layoutHeight = Math.max(window.innerHeight, root.clientHeight)
    const focused = document.activeElement
    const editable =
      focused instanceof HTMLElement &&
      (focused.matches('input:not([readonly]):not([disabled]), textarea:not([readonly])') ||
        focused.isContentEditable)
    root.style.setProperty('--app-height', `${height}px`)
    root.style.setProperty('--app-top', `${top}px`)
    root.dataset.keyboardOpen = String(editable && layoutHeight - height > 120)
  }
  const schedule = () => {
    if (!frame) frame = window.requestAnimationFrame(update)
  }
  viewport?.addEventListener('resize', schedule)
  viewport?.addEventListener('scroll', schedule)
  window.addEventListener('resize', schedule)
  document.addEventListener('focusin', schedule)
  document.addEventListener('focusout', schedule)
  mobile.addEventListener('change', schedule)
  update()
  return () => {
    window.cancelAnimationFrame(frame)
    viewport?.removeEventListener('resize', schedule)
    viewport?.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', schedule)
    document.removeEventListener('focusin', schedule)
    document.removeEventListener('focusout', schedule)
    mobile.removeEventListener('change', schedule)
    reset()
  }
}

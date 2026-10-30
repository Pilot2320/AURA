import { useEffect, useState, useSyncExternalStore } from 'react'

export function usePageVisible() {
  return useSyncExternalStore(
    (change) => {
      document.addEventListener('visibilitychange', change)
      return () => document.removeEventListener('visibilitychange', change)
    },
    () => !document.hidden,
    () => false,
  )
}

/** Hide for keyboard, native/custom dialogs and background tabs, including timers/audio cleanup. */
export function usePetEnvironment() {
  const [active, setActive] = useState(false)
  useEffect(() => {
    const check = () =>
      setActive(
        !document.hidden &&
          !document.documentElement.hasAttribute('data-overlay') &&
          document.documentElement.dataset.keyboardOpen !== 'true' &&
          !document.querySelector('dialog[open],[role="menu"],[role="listbox"],.noterec'),
      )
    const observer = new MutationObserver(check)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-overlay', 'data-keyboard-open'],
    })
    const dialogs = new MutationObserver(check)
    dialogs.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['open'],
    })
    document.addEventListener('visibilitychange', check)
    check()
    return () => {
      observer.disconnect()
      dialogs.disconnect()
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  return active
}

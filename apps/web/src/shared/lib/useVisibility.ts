import { type RefObject, useEffect, useState, useSyncExternalStore } from 'react'

const pageListeners = new Set<() => void>()
const notifyPageVisibility = () => {
  for (const listener of pageListeners) listener()
}
function subscribePageVisibility(listener: () => void) {
  if (pageListeners.size === 0) document.addEventListener('visibilitychange', notifyPageVisibility)
  pageListeners.add(listener)
  return () => {
    pageListeners.delete(listener)
    if (pageListeners.size === 0) document.removeEventListener('visibilitychange', notifyPageVisibility)
  }
}
const pageVisible = () => !document.hidden
const serverVisible = () => false

export function usePageVisible() {
  return useSyncExternalStore(subscribePageVisibility, pageVisible, serverVisible)
}

type VisibilityListener = (visible: boolean) => void
const elements = new Map<Element, Set<VisibilityListener>>()
let observer: IntersectionObserver | null = null

/** One observer for every animated portrait, with no scroll handler or frame loop. */
export function observeElementVisibility(element: Element, listener: VisibilityListener) {
  if (typeof IntersectionObserver === 'undefined') {
    listener(true)
    return () => {}
  }
  if (!observer) {
    const current = new IntersectionObserver((entries) => {
      if (observer !== current) return
      for (const entry of entries) {
        for (const notify of elements.get(entry.target) ?? []) notify(entry.isIntersecting)
      }
    })
    observer = current
  }
  let listeners = elements.get(element)
  if (!listeners) {
    listeners = new Set()
    elements.set(element, listeners)
    observer.observe(element)
  }
  listeners.add(listener)
  let closed = false
  return () => {
    if (closed) return
    closed = true
    listeners.delete(listener)
    if (listeners.size === 0) {
      observer?.unobserve(element)
      elements.delete(element)
    }
    if (elements.size === 0) {
      observer?.disconnect()
      observer = null
    }
  }
}

export function useElementVisible(ref: RefObject<Element | null>, enabled = true) {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    setVisible(false)
    if (!enabled || !ref.current) return
    return observeElementVisibility(ref.current, setVisible)
  }, [ref, enabled])
  return enabled && visible
}

import { type RefObject, useLayoutEffect, useState } from 'react'

type Anchor = { left: number; top: number; bottom: number; width: number }
type Viewport = { left: number; top: number; width: number; height: number; layoutHeight: number }

/** Fixed portal coordinates in the visible viewport, including the space above a phone keyboard. */
export function placePopover(anchor: Anchor, view: Viewport, height: number, preferredWidth = anchor.width) {
  const edge = 8
  const gap = 6
  const width = Math.max(0, Math.min(preferredWidth, view.width - edge * 2))
  const left = Math.max(view.left + edge, Math.min(anchor.left, view.left + view.width - edge - width))
  const start = view.top + edge
  const end = view.top + view.height - edge
  const below = Math.max(0, end - Math.max(start, anchor.bottom + gap))
  const above = Math.max(0, Math.min(end, anchor.top - gap) - start)
  const up = below < height && above > below
  return {
    left,
    width,
    maxHeight: Math.min(height, up ? above : below),
    ...(up
      ? { bottom: view.layoutHeight - Math.min(end, anchor.top - gap) }
      : { top: Math.max(start, anchor.bottom + gap) }),
  }
}

export function usePopoverPosition(
  open: boolean,
  anchor: RefObject<HTMLElement | null>,
  height: number,
  width?: number,
) {
  const [place, setPlace] = useState<ReturnType<typeof placePopover>>()
  useLayoutEffect(() => {
    if (!open || !anchor.current) return
    let frame = 0
    const update = () => {
      frame = 0
      if (!anchor.current) return
      const viewport = window.visualViewport
      setPlace(
        placePopover(
          anchor.current.getBoundingClientRect(),
          {
            left: viewport?.offsetLeft ?? 0,
            top: viewport?.offsetTop ?? 0,
            width: viewport?.width ?? window.innerWidth,
            height: viewport?.height ?? window.innerHeight,
            layoutHeight: window.innerHeight,
          },
          height,
          width,
        ),
      )
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    const observer = new ResizeObserver(schedule)
    observer.observe(anchor.current)
    window.addEventListener('resize', schedule)
    window.addEventListener('scroll', schedule, true)
    window.visualViewport?.addEventListener('resize', schedule)
    window.visualViewport?.addEventListener('scroll', schedule)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', schedule)
      window.removeEventListener('scroll', schedule, true)
      window.visualViewport?.removeEventListener('resize', schedule)
      window.visualViewport?.removeEventListener('scroll', schedule)
    }
  }, [open, anchor, height, width])
  return place
}

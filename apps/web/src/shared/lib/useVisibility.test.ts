import { afterEach, describe, expect, it, vi } from 'vitest'
import { observeElementVisibility } from './useVisibility'

afterEach(() => vi.unstubAllGlobals())

describe('shared animation visibility', () => {
  it('shares one observer, pauses offscreen elements and releases the final observer', () => {
    const instances: FakeObserver[] = []
    class FakeObserver {
      observe = vi.fn()
      unobserve = vi.fn()
      disconnect = vi.fn()
      constructor(readonly notify: IntersectionObserverCallback) {
        instances.push(this)
      }
      emit(target: Element, visible: boolean) {
        this.notify(
          [{ target, isIntersecting: visible } as IntersectionObserverEntry],
          this as unknown as IntersectionObserver,
        )
      }
    }
    vi.stubGlobal('IntersectionObserver', FakeObserver)
    const first = {} as Element,
      second = {} as Element
    const firstChanged = vi.fn(),
      secondChanged = vi.fn()
    const stopFirst = observeElementVisibility(first, firstChanged)
    const stopSecond = observeElementVisibility(second, secondChanged)
    expect(instances).toHaveLength(1)
    const observer = instances[0]
    if (!observer) throw new Error('Missing observer')
    observer.emit(first, true)
    observer.emit(first, false)
    observer.emit(second, true)
    expect(firstChanged.mock.calls).toEqual([[true], [false]])
    expect(secondChanged.mock.calls).toEqual([[true]])
    stopFirst()
    expect(observer.disconnect).not.toHaveBeenCalled()
    stopSecond()
    expect(observer.disconnect).toHaveBeenCalledOnce()
    const changedAgain = vi.fn()
    const stopAgain = observeElementVisibility(first, changedAgain)
    expect(instances).toHaveLength(2)
    stopFirst()
    observer.emit(first, true)
    expect(changedAgain).not.toHaveBeenCalled()
    instances[1]?.emit(first, true)
    expect(changedAgain).toHaveBeenCalledWith(true)
    stopAgain()
  })
  it('keeps artwork usable when IntersectionObserver is unavailable', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    const changed = vi.fn()
    const stop = observeElementVisibility({} as Element, changed)
    expect(changed).toHaveBeenCalledWith(true)
    expect(() => {
      stop()
      stop()
    }).not.toThrow()
  })
})

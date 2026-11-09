import { afterEach, describe, expect, it, vi } from 'vitest'
import { legalVersion } from '@/shared/lib/legal/config'
import { cookieNoticeKey, isCookieNoticeAcknowledged, useCookieNotice } from './cookieNotice'

afterEach(() => {
  vi.unstubAllGlobals()
  useCookieNotice.setState({ open: true })
})

describe('cookie information acknowledgement', () => {
  it('only recognizes the current information version', () => {
    const getItem = vi.fn().mockReturnValue('old-version')
    vi.stubGlobal('localStorage', { getItem })
    expect(isCookieNoticeAcknowledged()).toBe(false)
    getItem.mockReturnValue(legalVersion)
    expect(isCookieNoticeAcknowledged()).toBe(true)
    expect(getItem).toHaveBeenCalledWith(cookieNoticeKey)
  })

  it('stores the notice version and supports reopening without changing the receipt', () => {
    const setItem = vi.fn()
    vi.stubGlobal('localStorage', { setItem })
    useCookieNotice.getState().acknowledge()
    expect(setItem).toHaveBeenCalledExactlyOnceWith(cookieNoticeKey, legalVersion)
    expect(useCookieNotice.getState().open).toBe(false)
    useCookieNotice.getState().show()
    expect(useCookieNotice.getState().open).toBe(true)
    expect(setItem).toHaveBeenCalledTimes(1)
  })

  it('allows dismissing in memory when browser storage is blocked', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('Storage blocked')
      },
      setItem: () => {
        throw new Error('Storage blocked')
      },
    })
    expect(isCookieNoticeAcknowledged()).toBe(false)
    expect(() => useCookieNotice.getState().acknowledge()).not.toThrow()
    expect(useCookieNotice.getState().open).toBe(false)
  })
})

import { afterEach, describe, expect, it, vi } from 'vitest'
import { configureAuth, http } from './http'

afterEach(() => {
  vi.unstubAllGlobals()
  configureAuth({ getAccessToken: () => null, refreshAccessToken: async () => false })
})
describe('authenticated requests', () => {
  it('does not send another request before Retry-After expires', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        Response.json(
          { error: { code: 'rate_limited', message: 'Wait' } },
          { status: 429, headers: { 'Retry-After': '60' } },
        ),
      )
    vi.stubGlobal('fetch', fetch)
    await expect(http('/economy/history')).rejects.toMatchObject({ status: 429 })
    await expect(http('/economy/history')).rejects.toMatchObject({ status: 429, code: 'rate_limited' })
    expect(fetch).toHaveBeenCalledTimes(1)
  })
  it('preserves the original intent when retrying after refresh', async () => {
    let token = 'old'
    configureAuth({
      getAccessToken: () => token,
      getAccountId: () => 'A',
      refreshAccessToken: async () => {
        token = 'new'
        return true
      },
    })
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('{}', { status: 401 }))
      .mockResolvedValueOnce(Response.json({ balance: 10 }))
    vi.stubGlobal('fetch', fetch)
    const init = {
      method: 'POST',
      headers: { 'Idempotency-Key': 'original-intent-key' },
      body: '{"amount":15}',
    }
    await http('/economy/gifts', init)
    expect(fetch).toHaveBeenCalledTimes(2)
    for (const [, options] of fetch.mock.calls) {
      expect(options.body).toBe(init.body)
      expect(options.headers['Idempotency-Key']).toBe('original-intent-key')
    }
    expect(fetch.mock.calls[1]?.[1].headers.Authorization).toBe('Bearer new')
  })
  it('does not replay A’s payment under B after the account changes', async () => {
    let uid = 'A'
    const refresh = vi.fn(async () => {
      uid = 'B'
      return true
    })
    configureAuth({ getAccessToken: () => 'token', getAccountId: () => uid, refreshAccessToken: refresh })
    const fetch = vi.fn().mockResolvedValue(new Response('{}', { status: 401 }))
    vi.stubGlobal('fetch', fetch)
    await expect(http('/economy/gifts', { method: 'POST' })).rejects.toMatchObject({
      code: 'account_changed',
    })
    expect(fetch).toHaveBeenCalledTimes(1)
  })
  it('rejects a late response belonging to a previous account', async () => {
    let uid = 'A'
    configureAuth({
      getAccessToken: () => 'token',
      getAccountId: () => uid,
      refreshAccessToken: async () => false,
    })
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        uid = 'B'
        return Response.json({ balance: 123 })
      }),
    )
    await expect(http('/economy/wallet')).rejects.toMatchObject({ code: 'account_changed' })
  })
  it('exposes Retry-After for a user-controlled retry', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json(
            { error: { code: 'rate_limited', message: 'Позже' } },
            { status: 429, headers: { 'Retry-After': '3' } },
          ),
        ),
    )
    await expect(http('/economy/wallet')).rejects.toMatchObject({ retryAfterMs: 3000 })
  })
})

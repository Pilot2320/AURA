import type { Wallet } from '@aura/contracts'
import { describe, expect, it } from 'vitest'
import { ApiError } from '@/shared/api'
import { definitiveRejection, validWallet } from './economyQueries'

const wallet: Wallet = {
  balance: 0,
  currency: 'AURON',
  verified: true,
  dailyLogin: 25,
  nicknamePrice: 350,
  day: '2026-10-30',
  resetsAt: '2026-10-30T21:00:00Z',
  tasks: Array.from({ length: 5 }, (_, i) => ({
    id: String(i),
    name: 'Задание',
    action: 'message',
    target: 3,
    progress: 0,
    reward: 20,
    claimed: false,
  })),
}
describe('economy response boundaries', () => {
  it('allows a real zero balance, but rejects malformed amounts and missing tasks', () => {
    expect(validWallet(wallet).balance).toBe(0)
    expect(() => validWallet({ ...wallet, balance: -1 })).toThrow()
    expect(() => validWallet({ ...wallet, balance: Number.NaN })).toThrow()
    expect(() => validWallet({ ...wallet, tasks: [] })).toThrow()
    expect(() => validWallet({ ...wallet, resetsAt: 'bad' })).toThrow()
  })
  it('keeps the original intention for network, proxy, login and key-conflict errors', () => {
    expect(definitiveRejection(new TypeError('network'))).toBe(false)
    expect(definitiveRejection(new ApiError(503, 'Unavailable', 'service_unavailable'))).toBe(false)
    expect(definitiveRejection(new ApiError(401, 'Login', 'unauthorized'))).toBe(false)
    expect(definitiveRejection(new ApiError(429, 'Wait', 'rate_limited'))).toBe(false)
    expect(definitiveRejection(new ApiError(409, 'Mismatch', 'idempotency_conflict'))).toBe(false)
  })
  it('allows a new confirmation after an explicit business rejection', () => {
    expect(definitiveRejection(new ApiError(409, 'Not enough', 'insufficient_aurons'))).toBe(true)
    expect(definitiveRejection(new ApiError(422, 'Nickname', 'validation_failed'))).toBe(true)
    expect(definitiveRejection(new ApiError(404, 'Unknown proxy'))).toBe(false)
  })
})

import type { Tournament, User } from './domain'
import type { AdminCaseInput, AdminItemInput, CaseOdds, EquippedItem, ShopCategory, ShopItem } from './shop'

export interface DailyTask {
  id: string
  action: string
  name: string
  target: number
  progress: number
  reward: number
  claimed: boolean
}
export interface Wallet {
  balance: number
  verified: boolean
  currency: 'AURON'
  dailyLogin: number
  nicknamePrice: number
  day: string
  resetsAt: string
  tasks: DailyTask[]
}
export interface LedgerEntry {
  id: string
  delta: number
  balance: number
  reason: string
  reference: string | null
  created_at: string
}
export interface Referrals {
  code: string
  path: string
  reward: number
  counts: { status: 'pending' | 'qualified' | 'paid'; count: number }[]
}
export type EconomyAction =
  | { kind: 'gift'; recipientId: string; amount: number }
  | { kind: 'claim'; taskId: string; day: string }
  | { kind: 'nickname'; nickname: string }
  | { kind: 'purchase'; itemId: string; revision: number }
  | { kind: 'case'; caseId: string; revision: number }
  | { kind: 'equip'; category: ShopCategory; inventoryId: string | null }
  | { kind: 'preferences'; petsEnabled: boolean }
  | {
      kind: 'tournament'
      guildId: string
      title: string
      startsAt: string
      teamsMax: number
      prize: string
      auronPrize: number
      prizeSponsored: boolean
    }
  | { kind: 'admin-item'; id: string; input: AdminItemInput }
  | { kind: 'admin-case'; id: string; input: AdminCaseInput }
  | {
      kind: 'admin-batch'
      items: { id: string; expectedRevision: number }[]
      action: 'update' | 'delete'
      changes?: { price?: number; enabled?: boolean }
    }
  | { kind: 'admin-grant'; id: string; nickname: string }
  | { kind: 'pet-project'; id: string; expectedRevision: number; project: unknown }
  | {
      kind: 'pet-publish'
      id: string
      expectedProjectRevision: number
      expectedRevision: number
      itemId: string
      enabled: boolean
      addToInventory?: boolean
    }
export interface EconomyIntent {
  accountId: string
  key: string
  createdAt: number
  label: string
  action: EconomyAction
}
export interface EconomyResult {
  management?: boolean
  petProject?: { id: string; revision: number; project: unknown }
  petPublication?: { publicationId: string; projectRevision: number; item: ShopItem }
  tournament?: Tournament
  catalogEntry?: { id: string; revision: number }
  balance?: number
  user?: User
  recipientId?: string
  amount?: number
  taskId?: string
  day?: string
  inventoryId?: string
  item?: ShopItem
  caseId?: string
  caseRevision?: number
  odds?: CaseOdds
  duplicate?: boolean
  refund?: number
  equipped?: EquippedItem[]
  petsEnabled?: boolean
}

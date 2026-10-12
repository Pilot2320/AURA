import { create } from 'zustand'

export interface IncomingCall {
  /** Переписка, в которой звонят */
  channelId: string
  callerId: string
}

interface IncomingCallState {
  call: IncomingCall | null
  ring: (call: IncomingCall) => void
  /** Звонок закончился, ответили или отклонили */
  clear: (channelId?: string) => void
}

/** Входящий звонок в личке (call:ringing / call:ended из личного топика user:<id>) */
export const useIncomingCall = create<IncomingCallState>((set) => ({
  call: null,
  ring: (call) => set({ call }),
  clear: (channelId) => set((s) => (!channelId || s.call?.channelId === channelId ? { call: null } : s)),
}))

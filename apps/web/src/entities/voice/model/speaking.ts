import type { EventPayload, VoiceSession } from '@aura/contracts'

/** Применяет событие voice:speaking к сессии. События чужих каналов и не участников игнорируются. */
export function applySpeaking(
  session: VoiceSession,
  { channelId, userId, speaking }: EventPayload<'voice:speaking'>,
): VoiceSession {
  if (channelId !== session.channelId || !session.participantIds.includes(userId)) return session
  const isSpeaking = session.speakingIds.includes(userId)
  if (speaking === isSpeaking) return session
  return {
    ...session,
    speakingIds: speaking
      ? [...session.speakingIds, userId]
      : session.speakingIds.filter((id) => id !== userId),
  }
}

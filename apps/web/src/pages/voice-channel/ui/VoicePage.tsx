import { useParams } from '@tanstack/react-router'
import { VoiceStage } from '@/widgets/voice-stage'

export function VoicePage() {
  const { guildId, channelId } = useParams({ from: '/_app/g/$guildId/v/$channelId' })
  return <VoiceStage guildId={guildId} channelId={channelId} />
}

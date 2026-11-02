import { useNavigate, useParams } from '@tanstack/react-router'
import { CreateTournamentForm } from '@/features/create-tournament'
import { GlassPanel } from '@/shared/ui'
import './NewTournamentPage.css'

/** Новый турнир клана: после создания — обратно в клан, плитка с отсчётом уже у всех */
export function NewTournamentPage() {
  const { guildId } = useParams({ from: '/_app/g/$guildId/t/new' })
  const navigate = useNavigate()
  return (
    <GlassPanel as="main" variant="dense" className="tour-new-panel">
      <div className="tour-new">
        <header className="tour-new__intro">
          <span className="caps">Событие клана</span>
          <h1>Новый турнир</h1>
          <p>Участники клана увидят плитку с отсчётом до старта и смогут записаться.</p>
        </header>
        <CreateTournamentForm
          guildId={guildId}
          onCreated={() => void navigate({ to: '/g/$guildId', params: { guildId } })}
        />
      </div>
    </GlassPanel>
  )
}

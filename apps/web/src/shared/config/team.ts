/** Чем занимается разработчик в команде AURA — подписи на английском, как принято в командах */
export type TeamRole = 'lead' | 'frontend' | 'ui' | 'qa' | 'backend' | 'architect' | 'devops' | 'design'

export const teamRoleLabel: Record<TeamRole, string> = {
  lead: 'Team Lead',
  frontend: 'Frontend',
  ui: 'UI',
  qa: 'QA',
  backend: 'Backend',
  architect: 'Architect',
  devops: 'DevOps',
  design: 'Design',
}

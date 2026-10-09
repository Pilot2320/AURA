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

/**
 * Разработчики AURA: ник → роли. У них рядом с ником шеврон и «DEV», в карточке — «DEV · роли».
 * Сравнение строгое, с учётом регистра: отметку получает только ник символ в символ. Сменил ник — поправьте здесь.
 */
export const team: Readonly<Record<string, readonly TeamRole[]>> = {
  Alexander: ['frontend', 'ui', 'qa'],
  Lease: ['backend'],
  PILOT2310: ['architect', 'devops'],
  // Тимлид — добавить ник: 'Ник': ['lead'],
}

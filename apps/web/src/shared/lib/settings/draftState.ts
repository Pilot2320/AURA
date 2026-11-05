export interface SettingsDraftState {
  label: string
  dirty: boolean
  busy: boolean
}

export function updateSettingsDraft(
  drafts: ReadonlyMap<string, SettingsDraftState>,
  id: string,
  next?: SettingsDraftState,
) {
  const previous = drafts.get(id)
  const value = next && (next.dirty || next.busy) ? next : undefined
  if (previous?.label === value?.label && previous?.dirty === value?.dirty && previous?.busy === value?.busy)
    return drafts
  const updated = new Map(drafts)
  if (value) updated.set(id, value)
  else updated.delete(id)
  return updated
}

type Location = { pathname: string; search: object }

export function settingsScope(location: Location) {
  if ('settings' in location.search && typeof location.search.settings === 'string')
    return `user:${location.search.settings}`
  const guildId = /^\/g\/([^/]+)/.exec(location.pathname)?.[1]
  return guildId && 'clan' in location.search && typeof location.search.clan === 'string'
    ? `guild:${guildId}:${location.search.clan}`
    : ''
}

export function leavingSettings(scope: string, current: Location, next: Location) {
  return !!scope && settingsScope(current) === scope && settingsScope(next) !== scope
}

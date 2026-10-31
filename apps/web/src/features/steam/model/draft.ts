export interface SteamDraft {
  input: string
  shared: boolean | null
}
export function steamDraft(profile: { steamId: string; shared: boolean } | null | undefined): SteamDraft {
  return { input: profile?.steamId ?? '', shared: profile ? profile.shared : profile === null ? false : null }
}

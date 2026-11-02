const KEY = 'aura-registration-referral'
const VALID = /^[a-zA-Z0-9_-]{6,64}$/

/** This is a registration draft, never an authority for referral rewards. */
export function registrationReferral() {
  const fromUrl = new URLSearchParams(window.location.search).get('ref')
  try {
    if (fromUrl && VALID.test(fromUrl)) sessionStorage.setItem(KEY, fromUrl)
    const value = fromUrl && VALID.test(fromUrl) ? fromUrl : sessionStorage.getItem(KEY)
    return value && VALID.test(value) ? value : undefined
  } catch {
    return fromUrl && VALID.test(fromUrl) ? fromUrl : undefined
  }
}
export function clearRegistrationReferral() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    /* No reward or session is stored here. */
  }
}

import { useEffect } from 'react'
import { trackViewport } from '@/shared/lib/viewport'

export function ViewportSync() {
  useEffect(trackViewport, [])
  return null
}

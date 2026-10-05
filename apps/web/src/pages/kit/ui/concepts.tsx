import type { ReactNode } from 'react'
import { spawnBurst } from '@/shared/lib/motion'

type Tone = 'primary' | 'secondary' | 'danger'

interface ConceptProps {
  tone?: Tone
  disabled?: boolean
  loading?: boolean
  children: ReactNode
}

const Spinner = () => <span className="btn__spinner" aria-hidden="true" />

/** A. «Клинок»: наклонная плашка, стальной блик при наведении, выезжающий шеврон */
export function BladeButton({ tone = 'primary', disabled, loading, children }: ConceptProps) {
  return (
    <button
      type="button"
      className={`cb cb--${tone}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      onPointerDown={spawnBurst}
    >
      <span className="cb__gleam" aria-hidden="true" />
      <span className="cb__label">
        {loading ? (
          <Spinner />
        ) : (
          <svg className="cb__chev" viewBox="0 0 10 14" aria-hidden="true">
            <path d="M1 1 L8 7 L1 13" />
          </svg>
        )}
        {children}
      </span>
    </button>
  )
}

/** B. «HUD-прицел»: уголки дотягиваются до рамки, заливка раскрывается ромбом из центра */
export function HudButton({ tone = 'primary', disabled, loading, children }: ConceptProps) {
  return (
    <button
      type="button"
      className={`ch ch--${tone}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      onPointerDown={spawnBurst}
    >
      <span className="ch__fill" aria-hidden="true" />
      <span className="ch__frame" aria-hidden="true" />
      <span className="ch__label">
        {loading && <Spinner />}
        {children}
      </span>
    </button>
  )
}

/** C. «Грань»: две грани как у воронов, линия грани проезжает, ромб проворачивается */
export function FacetButton({ tone = 'primary', disabled, loading, children }: ConceptProps) {
  return (
    <button
      type="button"
      className={`cf cf--${tone}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      onPointerDown={spawnBurst}
    >
      <span className="cf__label">
        {loading ? <Spinner /> : <i className="cf__gem" aria-hidden="true" />}
        {children}
      </span>
    </button>
  )
}

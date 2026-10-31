import { useId } from 'react'
import './CaseArt.css'

/** Original local illustrations. New server cases receive a real collection chest, never remote executable art. */
export function CaseArt({ id, name, compact = false }: { id: string; name: string; compact?: boolean }) {
  const uid = useId()
  const kind = id === 'premium' ? 'premium' : id === 'pets' ? 'pets' : 'basic'
  const colors = {
    basic: ['#9ab8ff', '#5c65ba', '#29263e'],
    premium: ['#ffe6a1', '#c29446', '#4c3043'],
    pets: ['#a7e1c4', '#559585', '#293d40'],
  }[kind]
  return (
    <div
      className="case-art"
      data-case-art={id}
      data-kind={kind}
      data-compact={compact || undefined}
      role="img"
      aria-label={`Кейс: ${name}`}
    >
      <svg viewBox="0 0 220 160" aria-hidden="true">
        <defs>
          <linearGradient id={`${uid}-metal`} x2=".7" y2="1">
            <stop stopColor={colors[0]} />
            <stop offset="1" stopColor={colors[1]} />
          </linearGradient>
          <linearGradient id={`${uid}-shell`} x2="0" y2="1">
            <stop stopColor={colors[2]} />
            <stop offset="1" stopColor="#171824" />
          </linearGradient>
        </defs>
        <path d="m27 130 75 16 92-20-75-15z" fill="#000" opacity=".22" />
        <path d="M33 67 66 35h111l22 30-28 25H39z" fill={colors[2]} stroke={colors[1]} strokeWidth="2" />
        <path d="m39 71 27-27h107l18 23-24 19z" fill={`url(#${uid}-metal)`} />
        <path d="m46 73 23-22h100l11 15-18 13z" fill={colors[2]} />
        <path
          d="m35 72 140 10 23-17-8 58-26 21-126-16z"
          fill={`url(#${uid}-shell)`}
          stroke={colors[1]}
          strokeWidth="2"
        />
        <path d="m175 82 23-17-8 58-26 21z" fill={colors[1]} opacity=".38" />
        <path d="m41 83 126 10-3 44-121-15z" fill="none" stroke={colors[0]} strokeWidth="1" opacity=".5" />
        <path d="m57 81 9 1 2 46-9-1zm85 7 9 1-3 48-9-1z" fill={`url(#${uid}-metal)`} />
        <path d="m35 72 140 10-1 9L36 81z" fill={colors[0]} />
        <path d="m93 81 25 2-1 28-25-3z" fill={colors[1]} stroke="#171824" strokeWidth="2" />
        {kind === 'pets' ? (
          <g fill={colors[0]}>
            <path d="m99 96 4-5 5 1 4 7-3 4-9-2z" />
            <circle cx="98" cy="90" r="2.5" />
            <circle cx="104" cy="87" r="2.5" />
            <circle cx="111" cy="89" r="2.5" />
          </g>
        ) : kind === 'premium' ? (
          <path d="m97 92 4 3 4-6 4 6 5-2-3 9-12-1z" fill={colors[0]} />
        ) : (
          <path d="m104 88 7 9-7 8-6-10z" fill={colors[0]} />
        )}
        <path d="m45 91 8 1m99 8 8 1M47 115l8 1m96 8 8 1" stroke={colors[0]} strokeWidth="3" />
        {kind === 'pets' && (
          <>
            <path d="m67 42 3-18 17 17m54 0 16-17 4 20" fill={colors[1]} stroke={colors[0]} strokeWidth="2" />
            <path d="m73 38 1-7 7 8m66 0 8-8 1 8" fill="#e9b4b7" />
          </>
        )}
        {kind === 'premium' && <path d="m108 16 5 9 10 2-8 7 1 10-9-5-9 4 2-10-7-8 10-1z" fill={colors[0]} />}
        <path d="m53 60 12-12m111 33 13-10" stroke="#fff" opacity=".65" strokeWidth="2" />
      </svg>
    </div>
  )
}

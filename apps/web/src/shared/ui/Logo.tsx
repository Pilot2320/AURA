/** Эмблема AURA «Клинок»: два ворона и клинок. Упрощённая версия для малых размеров. */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" role="img" aria-label="AURA">
      <path d="M18.1 20.0 L21.9 20.0 L20.0 31.3 Z" fill="#FFFFFF" />
      <path d="M17.0 8.7 L20.0 11.7 L23.0 8.7 L23.0 10.6 L20.0 13.6 L17.0 10.6 Z" fill="#8B5CFF" />
      {[
        'translate(25.27 15.11) rotate(22) scale(0.1882) translate(-40 -50)',
        'translate(14.73 15.11) scale(-1 1) rotate(22) scale(0.1882) translate(-40 -50)',
      ].map((t) => (
        <g key={t} transform={t}>
          <path
            d="M12 48 L22 30 L48 27.5 L60 33.5 L98 46.5 L106 54 L96 52.5 L66 56 L54 63 L40 96 L30 66 Z"
            fill="#FFFFFF"
            stroke="#0B0A12"
            strokeWidth={4}
          />
          <path d="M33 38.5 L53 42.5 L36 46.5 Z" fill="#8B5CFF" />
        </g>
      ))}
    </svg>
  )
}

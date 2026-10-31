import type { SVGProps } from 'react'

/** Иконки — набор путей в одном месте. Новая иконка = новая строка в `paths`. */
const paths = {
  gamepad:
    '<path d="M7 7h10c2 0 3 2 3.5 4l1 6c.4 2-1.5 3-3 1l-2-2h-9l-2 2c-1.5 2-3.4 1-3-1l1-6C4 9 5 7 7 7zM6 11h4M8 9v4M16 10h.01M18 12h.01"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  bell: '<path d="M18 8a6 6 0 00-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chat: '<path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v1a7 7 0 0014 0v-1M12 18v4"/>',
  headphones:
    '<path d="M3 18v-6a9 9 0 0118 0v6"/><path d="M21 19a2 2 0 01-2 2h-1v-6h3v4zM3 19a2 2 0 002 2h1v-6H3v4z"/>',
  screen: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  camera: '<rect x="2" y="6" width="13" height="12" rx="2"/><path d="M15 10.5l6-3.5v10l-6-3.5z"/>',
  cameraOff:
    '<path d="M15 10.5l6-3.5v10l-6-3.5M10 6h3a2 2 0 012 2v3M15 15v1a2 2 0 01-2 2H4a2 2 0 01-2-2V8a2 2 0 012-2M2 2l20 20"/>',
  leave: '<path d="M10 17l5-5-5-5M15 12H3M21 3v18"/>',
  play: '<path d="M7 4v16l13-8z" fill="currentColor" stroke="none"/>',
  flame:
    '<path d="M12 3c1 3 6 5.5 6 11a6 6 0 01-12 0c0-2.5 1.2-4.2 2.5-5.3 0 2.2 1 3.6 2.4 3.6C11 9.5 10 6.5 12 3z"/>',
  thumb:
    '<path d="M7 10v12M15 5.9L14 10h5.8a2 2 0 012 2.3l-1.4 8A2 2 0 0118.4 22H7V10l4-8a3.1 3.1 0 013 3.9z"/>',
  gif: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M10 10H8v4h2v-2M13 10v4M16 14v-4h2M16 12h1.5"/>',
  send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff:
    '<path d="M3 3l18 18M10.6 5.1A10 10 0 0112 5c6.5 0 10 7 10 7a17 17 0 01-3.2 4.2M6.6 6.6A17 17 0 002 12s3.5 7 10 7a9.8 9.8 0 005.4-1.6M9.9 9.9a3 3 0 004.2 4.2"/>',
  close: '<path d="M18 6L6 18M6 6l12 12"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  micOff:
    '<path d="M3 3l18 18M9 9v3a3 3 0 005.1 2.1M15 9.3V5a3 3 0 00-5.7-1.3M19 11a7 7 0 01-1.1 3.8M5 11a7 7 0 0011.3 5.5M12 18v4"/>',
  headphonesOff:
    '<path d="M3 3l18 18M3 18v-6a9 9 0 0114.5-7.1M21 12v6"/><path d="M21 19a2 2 0 01-2 2h-1v-6h3v4zM3 19a2 2 0 002 2h1v-6H3v4z"/>',
  volume: '<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 010 7M19 5a10 10 0 010 14"/>',
  expand: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
  flip: '<path d="M4 12a8 8 0 0113.7-5.7L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 01-13.7 5.7L4 15.5M4 20v-4.5h4.5"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="3"/>',
  crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
  gem: '<path d="M12 3l8 9-8 9-8-9z"/>',
  // Шевроны звания (вверх, как нашивки) — не путать со стрелкой «раскрыть» (chevronDown)
  chevron:
    '<path d="M3 12l9-6 9 6v4l-9-6-9 6z" fill="currentColor" stroke="none"/><path d="M3 19l9-6 9 6v-3l-9-6-9 6z" fill="currentColor" stroke="none" opacity=".6"/>',
  blade: '<path d="M12 2l3 4-3 15-3-15z" fill="currentColor" stroke="none"/><path d="M8 18h8"/>',
  pin: '<path d="M12 22s7-6.5 7-12a7 7 0 00-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  collapse: '<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>',
  userPlus: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0114 0M19 8v6M16 11h6"/>',
  users: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0114 0M16 4a4 4 0 010 8M22 21a6 6 0 00-4-5.7"/>',
  phone:
    '<path d="M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1 19.5 19.5 0 01-6-6A19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h3a2 2 0 012 1.7c.1.9.4 1.8.7 2.7a2 2 0 01-.5 2.1L8 9.8a16 16 0 006 6l1.3-1.3a2 2 0 012.1-.4c.9.3 1.8.6 2.7.7a2 2 0 011.7 2z"/>',
  /* Настройки: шестерня гранями, без скруглений — в стиль эмблемы */
  settings:
    '<path d="M12 2l2 3 3.5-.7.7 3.5 3 2-2 3 .7 3.5-3.5.7-.7 3.5L12 19l-3 2-.7-3.5-3.5-.7.7-3.5-2-3 3-2 .7-3.5L10 5z" stroke-linejoin="miter"/><path d="M12 9l3 3-3 3-3-3z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>',
  palette: '<path d="M12 2l10 10-10 10L2 12z"/><path d="M12 2v20M2 12h10"/>',
  hash: '<path d="M4 9h16M4 15h16M10 3L8 21M16 3l-2 18"/>',
  link: '<path d="M10 13a5 5 0 007.5.5l3-3a5 5 0 00-7-7l-1.7 1.7M14 11a5 5 0 00-7.5-.5l-3 3a5 5 0 007 7l1.7-1.7"/>',
  shield: '<path d="M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5z"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><path d="M14 4v4M8 10v4M16 16v4"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 012-2h10"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15"/>',
  /* Сердце острыми гранями — в стиле эмблемы, без скруглений */
  heart: '<path d="M12 21L3 11.5 7 5l5 4 5-4 4 6.5z"/>',
  reply: '<path d="M10 5L4 11l6 6"/><path d="M4 11h9a7 7 0 017 7v1"/>',
  pencil: '<path d="M4 20l1-5L16 4l4 4L9 19z"/><path d="M13 7l4 4"/>',
  download: '<path d="M12 3v12M7 11l5 5 5-5"/><path d="M4 21h16"/>',
  chevronDown: '<path d="M6 9l6 6 6-6"/>',
} as const

export type IconName = keyof typeof paths

export function Icon({
  name,
  size = 16,
  ...rest
}: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: статичные пути иконок из этого файла
      dangerouslySetInnerHTML={{ __html: paths[name] }}
      {...rest}
    />
  )
}
